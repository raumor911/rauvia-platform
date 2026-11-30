// QA HTTP del índice contra WordPress vivo. Servidor de la rama en 127.0.0.1:3300 y de la rama base
// («Pregunta a tu IA», 40655fa) en :3301. Uso: node --import tsx docs/tabla-contenidos/qa/http-qa.mjs <repo> <inventario.json> <resultado.json>
import fs from 'node:fs';
const [repo, invOut, out] = process.argv.slice(2);
const {normalizeEditorialHtml} = await import(`${repo}/src/lib/editorial.ts`);
const {buildEditorialToc} = await import(`${repo}/src/lib/editorialToc.ts`);
const {publicRoutes} = await import(`${repo}/scripts/public-routes.js`);
const B = 'http://127.0.0.1:3300', BASE = 'http://127.0.0.1:3301';
const cut = new Date().toISOString();
const api = 'https://blog.rauvia.com.mx/wp-json/wp/v2/posts?per_page=100&status=publish&_fields=id,slug,status,type,date,modified,title,content';
const res = await fetch(api); const total = Number(res.headers.get('x-wp-total')); const posts = await res.json();
const pages = Number((await fetch('https://blog.rauvia.com.mx/wp-json/wp/v2/pages?per_page=1')).headers.get('x-wp-total'));
const tocCount = h => (h.match(/data-rv-toc=""/g) || []).length;
const head = h => (h.match(/<head>([\s\S]*?)<\/head>/i) || [])[1] || '';
const norm = h => h.replace(/\/assets\/[A-Za-z0-9_.-]+/g, '/assets/X').replace(/«r[0-9a-z]+»|_[rR]_[0-9a-zA-Z]+_|:r[0-9a-z]+:/g, 'ID').replace(/id="rauvia-initial-content"[^>]*>[^<]*</, 'INIT<');
// Quita lo que añade esta rama: el <nav> del índice, los envoltorios del layout y los id de encabezados.
const stripToc = h => h.replace(/<nav class="rv-toc[\s\S]*?<\/nav>/, '')
  .replace(/<div class="rv-post-layout[^"]*"><div class="rv-post-layout__lead">/, '').replace('</div><div class="rv-post-layout__body">', '')
  .replace('</div></div></div></div><div delay="0.3">', '</div></div><div delay="0.3">').replace(/(<h[23])\sid="rauvia-content-[^"]*"/g, '$1');
const stripIds = h => h.replace(/(<h[23])\sid="rauvia-content-[^"]*"/g, '$1');
// Texto editorial: desde el contenedor editorial hasta el CTA final, sin etiquetas.
const editorialText = h => { const i = h.indexOf('rauvia-editorial-v2'), j = h.indexOf('<div delay="0.3">', i); return i < 0 || j < 0 ? '' : h.slice(i, j).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
const inventory = [], rows = [];
for (const p of posts) {
  const canonical = `https://rauvia.com.mx/recursos/${encodeURIComponent(p.slug)}/`;
  const expected = buildEditorialToc(normalizeEditorialHtml(p.content.rendered, p.title.rendered));
  const [a, b] = await Promise.all([B, BASE].map(o => fetch(o + `/recursos/${p.slug}/`).then(async r => ({s: r.status, h: await r.text()}))));
  const nav = a.h.match(/<nav class="rv-toc[\s\S]*?<\/nav>/)?.[0] || '';
  const links = [...nav.matchAll(/href="#([^"]+)"/g)].map(m => m[1]);
  const ids = [...a.h.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const mainHtml = a.h.slice(a.h.indexOf('<main>'), a.h.indexOf('</main>'));
  inventory.push({id: p.id, slug: p.slug, canonical, status: p.status, type: p.type, date: p.date, modified: p.modified});
  rows.push({id: p.id, slug: p.slug, http: a.s, expected_mode: expected.mode, reason: expected.reason, rendered_tocs: tocCount(a.h),
    rendered_mode: (nav.match(/data-mode="([a-z]+)"/) || [])[1] || 'none', links: links.length, expected_links: expected.items.length,
    links_match_expected: JSON.stringify(links) === JSON.stringify(expected.items.map(i => i.id)),
    all_targets_exist_once: links.every(id => ids.filter(x => x === id).length === 1), targets_are_headings: links.every(id => new RegExp(`<h[23] id="${id}"`).test(mainHtml)),
    duplicate_ids_on_page: [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))],
    links_inside_editorial: links.every(id => { const i = a.h.indexOf(`id="${id}"`); return i > a.h.indexOf('rauvia-editorial-v2') && i < a.h.indexOf('Conocer AETHRYON'); }),
    ai_blocks: (a.h.match(/data-rv-ai-question=""/g) || []).length, head_identical_to_base: norm(head(a.h)) === norm(head(b.h)),
    editorial_text_identical_to_base: editorialText(a.h) === editorialText(b.h) && editorialText(a.h).length > 200,
    html_identical_to_base_without_toc: norm(stripToc(a.h)) === norm(stripIds(b.h)), base_tocs: tocCount(b.h)});
}
const sitemap = await (await fetch(B + '/sitemap.xml')).text();
const locs = [...sitemap.matchAll(/<loc>https:\/\/rauvia\.com\.mx([^<]*)<\/loc>/g)].map(m => m[1]);
const postPaths = new Set(posts.map(p => `/recursos/${p.slug}/`));
const others = [...new Set([...publicRoutes.map(r => r === '/' ? '/' : r + '/'), ...locs, '/recursos/', '/recursos/no-existe-toc/', '/ruta-inexistente-toc/'])].filter(p => !postPaths.has(p));
const otherRows = [];
for (const path of others) { const r = await fetch(B + path, {redirect: 'manual'}); const h = await r.text(); otherRows.push({path, http: r.status, tocs: tocCount(h), manual_toc_en_esta_guia: (h.match(/aria-label="En esta guía"/g) || []).length}); }
fs.writeFileSync(invOut, JSON.stringify({captured_at_utc: cut, source: api.replace(',title,content', ''), wp_total_header: total, wp_public_pages_total: pages, count: inventory.length,
  base_commit: '40655fa8400233372d2b2f5baa8d7265453179cb', posts: inventory}, null, 2) + '\n');
const by = m => rows.filter(r => r.expected_mode === m).map(r => r.id);
const summary = {captured_at_utc: cut, inventory: rows.length, side: by('side'), top: by('top'), none: rows.filter(r => r.expected_mode === 'none').map(r => `${r.id}:${r.reason}`),
  rendered_as_expected: rows.filter(r => r.rendered_tocs === (r.expected_mode === 'none' ? 0 : 1) && r.rendered_mode === r.expected_mode && r.links_match_expected).length,
  targets_ok: rows.filter(r => r.all_targets_exist_once && r.targets_are_headings && r.links_inside_editorial).length,
  pages_with_duplicate_ids: rows.filter(r => r.duplicate_ids_on_page.length).map(r => [r.id, r.duplicate_ids_on_page]),
  ai_block_once: rows.filter(r => r.ai_blocks === 1).length, head_identical: rows.filter(r => r.head_identical_to_base).length,
  editorial_text_identical: rows.filter(r => r.editorial_text_identical_to_base).length, html_identical_without_toc: rows.filter(r => r.html_identical_to_base_without_toc).length,
  links_total: rows.reduce((a, r) => a + r.links, 0), other_paths: otherRows.length, other_paths_with_toc: otherRows.filter(r => r.tocs).map(r => r.path),
  seo_para_ia_manual_toc: otherRows.find(r => r.path === '/recursos/seo-para-ia/')};
fs.writeFileSync(out, JSON.stringify({summary, posts: rows, others: otherRows}, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 1));
