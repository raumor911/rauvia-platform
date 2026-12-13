// Índice del artículo: reglas de construcción (función pura) y render del servidor de producción de dist/
// contra un WordPress simulado. Comprueba un solo índice, anclas únicas y existentes, exclusiones y rutas
// que no deben mostrarlo.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import nodePath from 'node:path';
import {spawn} from 'node:child_process';
import {publicRoutes} from '../scripts/public-routes.js';
import {normalizeEditorialHtml} from '../src/lib/editorial.ts';
import {buildEditorialToc, slugifyHeading} from '../src/lib/editorialToc.ts';

const toc = (html, title = 'Título del post') => buildEditorialToc(normalizeEditorialHtml(html, title));
const stripIds = s => s.replace(/\sid="[^"]*"/g, '');

test('genera anclas estables y únicas sin cambiar el contenido', () => {
  const src = '<h2>Qué revisar</h2><p>a</p><h3>Señales &amp; costos</h3><p>b</p><h2>Qué revisar</h2><p>c</p><h2 id="propio">Con ID</h2>';
  const r = toc(src);
  assert.equal(r.mode, 'side');
  assert.deepEqual(r.items.map(i => [i.id, i.text, i.level]), [
    ['rauvia-content-que-revisar', 'Qué revisar', 2],
    ['rauvia-content-senales-costos', 'Señales & costos', 3],
    ['rauvia-content-que-revisar-2', 'Qué revisar', 2],
    ['rauvia-content-propio', 'Con ID', 2],
  ]);
  assert.equal(stripIds(r.html), stripIds(normalizeEditorialHtml(src, 'Título del post')));
  assert.equal(toc(src).html, r.html, 'determinista');
});

test('IDs repetidos: el primero conserva el suyo y no hay colisiones', () => {
  const r = toc('<p id="x">p</p><h2 id="x">Uno</h2><h2 id="x">Dos</h2><h2 id="dos">Tres</h2>');
  const ids = [...r.html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(r.items.map(i => i.text), ['Uno', 'Dos', 'Tres']);
  assert.ok(r.items.every(i => ids.includes(i.id)));
  assert.ok(r.items[2].id === 'rauvia-content-dos' && r.items[1].id === 'rauvia-content-dos-2');
});

test('excluye barra lateral, CTA, tarjetas, intro, cabecera, plegables, vacíos, H1 original y H3 huérfanos', () => {
  const r = toc(`<h3>H3 antes de cualquier H2</h3><header><h2>Cabecera</h2></header><div class="hero"><h2>Intro</h2></div>
    <h1>Otro titular</h1><h2> </h2><h2>Uno</h2><h3>Sub</h3><details><summary>s</summary><h2>Oculto</h2></details>
    <div class="card cta"><h2>CTA</h2></div><h2>Dos</h2>`);
  assert.deepEqual(r.items.map(i => i.text), ['Uno', 'Sub', 'Dos']);
});

test('índice en línea dentro del texto: se sustituye por el automático', () => {
  const inline = '<p><strong>En esta guía</strong></p><ul><li><a href="#rauvia-content-a">A</a></li><li><a href="#rauvia-content-b">B</a></li><li><a href="#rauvia-content-c">C</a></li></ul>';
  const result = buildEditorialToc(inline + '<h2>A</h2><h2>B</h2>');
  assert.deepEqual([result.mode, result.items.length, result.html.includes('En esta guía')], ['side', 2, false]);
  const sinSecciones = buildEditorialToc(inline + '<h2>A</h2>');
  assert.equal(sinSecciones.html.includes('En esta guía'), true);
});

test('menos de dos H2 elegibles o índice manual: sin índice; columna lateral propia: índice arriba', () => {
  assert.equal(toc('<h2>Único</h2><h3>a</h3><h3>b</h3>').reason, 'few-headings');
  const manual = toc('<div class="grid"><div class="article"><h2 id="a">A</h2><h2 id="b">B</h2><h2 id="c">C</h2></div><aside class="side"><h2>En esta guía</h2><ul><li><a href="#a">A</a></li><li><a href="#b">B</a></li><li><a href="#c">C</a></li></ul></aside></div>');
  assert.deepEqual([manual.mode, manual.reason, manual.items.length], ['none', 'manual-toc', 0]);
  const top = toc('<div class="grid"><div class="article"><h2>A</h2><h2>B</h2></div><aside class="side"><h2>Idea central</h2></aside></div>');
  assert.deepEqual([top.mode, top.items.map(i => i.text)], ['top', ['A', 'B']]);
  assert.equal(slugifyHeading('¿Qué pedir a una consultora?'), 'que-pedir-a-una-consultora');
  assert.equal(slugifyHeading('—'), 'seccion');
});

// ---- Render del servidor de producción ----
const template = JSON.parse(fs.readFileSync(new URL('./fixtures/wp-post.json', import.meta.url), 'utf8'))[0];
const bodies = {
  // 107 está en el inventario de «Pregunta a tu IA»: comprueba la convivencia con ese bloque.
  'toc-lateral': {id: 107, html: '<p>Intro.</p><h2>Primera sección</h2><p>a</p><h3>Detalle</h3><p>b</p><h2>Segunda sección</h2><p>c</p><h2>Tercera</h2><p>d</p>'},
  'toc-arriba': {id: 990001, html: '<div class="grid"><div class="article"><h2>Uno</h2><p>a</p><h2>Dos</h2><p>b</p></div><aside class="side"><h2>Idea central</h2><p>x</p><div class="card cta"><h2>¿Hablamos?</h2></div></aside></div>'},
  'toc-manual': {id: 990002, html: '<div class="grid"><div class="article"><h2 id="a">A</h2><h2 id="b">B</h2><h2 id="c">C</h2></div><aside class="side"><h2>En esta guía</h2><ul><li><a href="#a">A</a></li><li><a href="#b">B</a></li><li><a href="#c">C</a></li></ul></aside></div>'},
  'toc-corto': {id: 990003, html: '<h2>Única sección</h2><p>a</p>'},
};
const posts = Object.entries(bodies).map(([slug, b], i) => ({...template, id: b.id, slug, link: `https://blog.rauvia.com.mx/${slug}/`,
  date: `2026-11-0${i + 1}T10:00:00`, title: {rendered: `Entrada ${slug}`}, content: {rendered: b.html, protected: false}}));
const fixture = http.createServer((req, res) => {
  const slug = new URL(req.url, 'http://fixture').searchParams.get('slug');
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(slug ? posts.filter(p => p.slug === slug) : posts));
});
await new Promise(r => fixture.listen(0, '127.0.0.1', r));
const port = 3128, base = `http://127.0.0.1:${port}`;
const tmp = fs.mkdtempSync(nodePath.join(os.tmpdir(), 'rauvia-toc-'));
const sitemapCache = nodePath.join(tmp, 'sitemap-cache.xml'); fs.copyFileSync('data/sitemap-cache.xml', sitemapCache);
const child = spawn(process.execPath, ['dist/server.cjs'], {stdio: 'ignore', env: {...process.env, NODE_ENV: 'production', PORT: String(port), DB_HOST: 'db.invalid',
  VITE_WORDPRESS_API_URL: `http://127.0.0.1:${fixture.address().port}/wp-json/wp/v2`, SITEMAP_REFRESH_ON_START: 'false', SITEMAP_CACHE_PATH: sitemapCache}});
const tocCount = html => (html.match(/data-rv-toc=""/g) || []).length;
const get = async path => { const r = await fetch(base + path, {redirect: 'manual'}); return {status: r.status, html: await r.text()}; };
try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) { try { await fetch(base + '/'); ready = true; } catch { await new Promise(r => setTimeout(r, 100)); } }
  assert.ok(ready, 'servidor de producción iniciado');

  await test('post con índice lateral: uno solo, enlaces a anclas existentes y únicas, convive con el bloque de IA', async () => {
    const {status, html} = await get('/recursos/toc-lateral/');
    assert.equal(status, 200);
    assert.equal(tocCount(html), 1);
    assert.match(html, /<nav class="rv-toc rv-toc--side" aria-label="Contenido del artículo"[^>]*data-mode="side"/);
    const nav = html.slice(html.indexOf('data-rv-toc'), html.indexOf('</nav>', html.indexOf('data-rv-toc')));
    const links = [...nav.matchAll(/href="#([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(links, ['rauvia-content-primera-seccion', 'rauvia-content-detalle', 'rauvia-content-segunda-seccion', 'rauvia-content-tercera']);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length, 'sin IDs repetidos en la página');
    for (const id of links) assert.match(html, new RegExp(`<h[23] id="${id}"`));
    assert.equal((html.match(/data-rv-ai-question=""/g) || []).length, 1);
    assert.doesNotMatch(nav, /Analiza tu situación|Conocer AETHRYON/);
    const ai = html.indexOf('data-rv-ai-question'), t = html.indexOf('data-rv-toc'), body = html.indexOf('rauvia-editorial-v2'), cta = html.indexOf('Conocer AETHRYON');
    assert.ok(html.indexOf('rauvia-post-cover') < ai && ai < t && t < body && body < cta, 'hero → IA → índice → artículo → CTA');
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
  });
  await test('post con columna lateral propia: índice arriba y sin encabezados de la barra lateral', async () => {
    const {html} = await get('/recursos/toc-arriba/');
    assert.equal(tocCount(html), 1);
    assert.match(html, /data-mode="top"/);
    const nav = html.slice(html.indexOf('data-rv-toc'), html.indexOf('</nav>', html.indexOf('data-rv-toc')));
    assert.deepEqual([...nav.matchAll(/class="rv-toc__link"[^>]*>([^<]+)</g)].map(m => m[1]), ['Uno', 'Dos']);
  });
  await test('post con índice manual: se reutiliza el manual y no se añade otro', async () => {
    const {html} = await get('/recursos/toc-manual/');
    assert.equal(tocCount(html), 0);
    assert.match(html, /En esta guía/);
  });
  await test('post con menos de dos H2: sin índice', async () => assert.equal(tocCount((await get('/recursos/toc-corto/')).html), 0));
  await test('guía estática /recursos/seo-para-ia/: conserva su índice manual y no recibe otro', async () => {
    const {html} = await get('/recursos/seo-para-ia/');
    assert.equal(tocCount(html), 0);
    assert.equal((html.match(/aria-label="En esta guía"/g) || []).length, 1);
  });
  const others = [...new Set([...publicRoutes.map(r => r === '/' ? '/' : r + '/'), '/recursos/', '/recursos/no-existe-toc/', '/ruta-inexistente-toc/'])].filter(p => p !== '/recursos/seo-para-ia/');
  for (const path of others) await test(`sin índice fuera de los posts: ${path}`, async () => assert.equal(tocCount((await get(path)).html), 0));
} finally {
  child.kill(); fixture.close();
}
