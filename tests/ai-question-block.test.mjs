// Prueba «Pregunta a tu IA»: el bloque aparece exactamente una vez en cada post del inventario base
// y en ninguna otra ruta. Usa el servidor de producción de dist/ contra un WordPress simulado, para no
// depender de la red ni del contenido vivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import nodePath from 'node:path';
import {spawn} from 'node:child_process';
import {publicRoutes} from '../scripts/public-routes.js';
import {AI_QUESTION_INVENTORY} from '../src/config/aiQuestionInventory.ts';
import {AI_ASSISTANTS, AI_QUESTION_MAX_LENGTH, AI_QUESTION_SITUATION_PLACEHOLDER, buildAiQuestionPrompt, isAiQuestionEligible} from '../src/lib/aiQuestion.ts';

const inventory = JSON.parse(fs.readFileSync(new URL('../docs/pregunta-a-tu-ia/inventario-base-2026-11-30.json', import.meta.url), 'utf8'));
const template = JSON.parse(fs.readFileSync(new URL('./fixtures/wp-post.json', import.meta.url), 'utf8'))[0];
const canonical = slug => `https://rauvia.com.mx/recursos/${encodeURIComponent(slug)}/`;
const blockCount = html => (html.match(/data-rv-ai-question=""/g) || []).length;
const decode = s => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

test('la allowlist coincide con el inventario base registrado', () => {
  assert.equal(inventory.count, 32);
  assert.equal(AI_QUESTION_INVENTORY.length, inventory.count);
  assert.deepEqual(AI_QUESTION_INVENTORY.map(p => [p.id, p.slug]), inventory.posts.map(p => [p.id, p.slug]));
  assert.equal(new Set(AI_QUESTION_INVENTORY.map(p => p.id)).size, inventory.count);
  for (const p of inventory.posts) {
    assert.equal(p.canonical, canonical(p.slug));
    assert.equal(p.status, 'publish'); assert.equal(p.type, 'post'); assert.equal(p.production_http, 200);
  }
});

test('elegibilidad solo por ID numérico del inventario', () => {
  for (const p of AI_QUESTION_INVENTORY) assert.ok(isAiQuestionEligible({id: p.id}));
  assert.equal(isAiQuestionEligible({id: 999001}), false);
  assert.equal(isAiQuestionEligible({id: String(AI_QUESTION_INVENTORY[0].id)}), false);
  assert.equal(isAiQuestionEligible({}), false);
});

test('prompt: URL canónica, marcador, texto plano, Unicode y límite', () => {
  const url = canonical('cuando-una-empresa-deja-de-avanzar');
  const empty = buildAiQuestionPrompt(url, '   ');
  assert.ok(empty.startsWith(`Lee esta entrada de RAUVIA: ${url}\n`));
  assert.ok(empty.includes(AI_QUESTION_SITUATION_PLACEHOLDER));
  assert.match(empty, /No supongas que debo contratar a RAUVIA ni inventes datos\. Si no puedes leer la página, dilo\.$/);
  const text = 'Mi cotización «está» detenida 🚧\nsegunda línea <b>no es HTML</b>';
  const filled = buildAiQuestionPrompt(url, `  ${text}  `);
  assert.ok(filled.includes(`\n${text}\n`));
  assert.ok(!filled.includes(AI_QUESTION_SITUATION_PLACEHOLDER));
  const long = buildAiQuestionPrompt(url, 'x'.repeat(AI_QUESTION_MAX_LENGTH + 50));
  assert.ok(long.includes('x'.repeat(AI_QUESTION_MAX_LENGTH)) && !long.includes('x'.repeat(AI_QUESTION_MAX_LENGTH + 1)));
  assert.doesNotMatch(empty, /[?&](utm_|q=|prompt=)/);
});

const outsider = {id: 999001, slug: 'post-futuro-fuera-de-inventario'};
const posts = [...AI_QUESTION_INVENTORY, outsider].map((p, i) => ({...template, id: p.id, slug: p.slug,
  link: `https://blog.rauvia.com.mx/${p.slug}/`, date: `2026-11-${String(1 + (i % 28)).padStart(2, '0')}T10:00:00`,
  title: {rendered: `Entrada ${p.id}`}}));
const fixture = http.createServer((req, res) => {
  const slug = new URL(req.url, 'http://fixture').searchParams.get('slug');
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(slug ? posts.filter(p => p.slug === slug) : posts));
});
await new Promise(r => fixture.listen(0, '127.0.0.1', r));
const port = 3127, base = `http://127.0.0.1:${port}`;
const tmp = fs.mkdtempSync(nodePath.join(os.tmpdir(), 'rauvia-ai-question-'));
const sitemapCache = nodePath.join(tmp, 'sitemap-cache.xml'); fs.copyFileSync('data/sitemap-cache.xml', sitemapCache);
const child = spawn(process.execPath, ['dist/server.cjs'], {stdio: 'ignore', env: {...process.env, NODE_ENV: 'production', PORT: String(port),
  VITE_WORDPRESS_API_URL: `http://127.0.0.1:${fixture.address().port}/wp-json/wp/v2`, SITEMAP_REFRESH_ON_START: 'false', SITEMAP_CACHE_PATH: sitemapCache}});
try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) { try { await fetch(base + '/'); ready = true; } catch { await new Promise(r => setTimeout(r, 100)); } }
  assert.ok(ready, 'servidor de producción iniciado');

  let rendered = 0;
  for (const p of AI_QUESTION_INVENTORY) {
    await test(`bloque una vez en post ${p.id} (${p.slug})`, async () => {
      const res = await fetch(`${base}/recursos/${p.slug}/`);
      const html = await res.text();
      assert.equal(res.status, 200);
      assert.equal(blockCount(html), 1);
      const block = html.slice(html.indexOf('data-rv-ai-question'), html.indexOf('</section>', html.indexOf('data-rv-ai-question')));
      const prompt = decode(block.match(/class="rv-ai-question__prompt"[^>]*>([\s\S]*?)<\/textarea>/)[1]);
      assert.equal(prompt, buildAiQuestionPrompt(canonical(p.slug)));
      const links = [...block.matchAll(/<a [^>]*class="rv-ai-question__action"[^>]*>/g)].map(m => m[0]);
      assert.equal(links.length, AI_ASSISTANTS.length);
      AI_ASSISTANTS.forEach((a, i) => {
        assert.ok(links[i].includes(`href="${a.href}"`), a.name);
        assert.ok(links[i].includes('target="_blank"') && links[i].includes('rel="noopener noreferrer"'), a.name);
      });
      assert.match(block, /role="status" aria-live="polite"/);
      assert.match(block, /data-clarity-mask="true"/);
      const cover = html.indexOf('class="rauvia-post-cover"');
      assert.ok(cover > -1 && cover < html.indexOf('data-rv-ai-question'), 'debajo de la imagen hero');
      assert.ok(html.indexOf('data-rv-ai-question') < html.indexOf('Conocer AETHRYON'), 'antes del CTA editorial');
      const head = html.match(/<head>([\s\S]*?)<\/head>/i)[1];
      assert.equal((head.match(/rel="canonical"/g) || []).length, 1);
      assert.ok(head.includes(`href="${canonical(p.slug)}"`));
      assert.equal((html.match(/<h1\b/g) || []).length, 1);
      rendered++;
    });
  }
  await test('total de renderizados = total del inventario', () => assert.equal(rendered, inventory.count));

  await test('post publicado fuera del inventario: sin bloque', async () => {
    const res = await fetch(`${base}/recursos/${outsider.slug}/`);
    assert.equal(res.status, 200);
    assert.equal(blockCount(await res.text()), 0);
  });

  const others = [...publicRoutes.map(r => r === '/' ? '/' : r + '/'), '/recursos/', '/recursos/seo-para-ia/', '/recursos/no-existe-ai-question/', '/ruta-inexistente-ai-question/'];
  for (const path of [...new Set(others)]) {
    await test(`sin bloque fuera de la lista: ${path}`, async () => {
      const res = await fetch(base + path, {redirect: 'manual'});
      assert.equal(blockCount(await res.text()), 0);
    });
  }
} finally {
  child.kill(); fixture.close();
}
