import fs from 'node:fs';
const [repo, out] = process.argv.slice(2);
const inv = JSON.parse(fs.readFileSync(`${repo}/docs/pregunta-a-tu-ia/inventario-base-2026-11-30.json`, 'utf8'));
const {publicRoutes} = await import(`${repo}/scripts/public-routes.js`);
const B = 'http://127.0.0.1:3300', M = 'http://127.0.0.1:3301';
const count = h => (h.match(/data-rv-ai-question=""/g) || []).length;
const stripBlock = h => h.replace(/<section class="rv-ai-question"[\s\S]*?<\/section>/, '');
const norm = h => h.replace(/\/assets\/[A-Za-z0-9_.-]+/g, '/assets/X').replace(/:R[0-9a-z]+:|«r[0-9a-z]+»|_r_[0-9a-z]+_/g, 'ID')
  .replace(/"generatedAt":"[^"]+"/g, '').replace(/id="rauvia-initial-content"[^>]*>[^<]*</, 'INIT<');
const head = h => (h.match(/<head>([\s\S]*?)<\/head>/i) || [])[1] || '';
const res = {captured_at_utc: new Date().toISOString(), environment: 'servidor de producción (dist/server.cjs) en 127.0.0.1:3300, WordPress vivo en solo lectura', posts: [], others: [], summary: {}};
// 1. Inventario: exactamente una vez, canonical correcta, sin cambios frente a main fuera del bloque.
for (const p of inv.posts) {
  const path = `/recursos/${p.slug}/`;
  const [a, b] = await Promise.all([B, M].map(o => fetch(o + path).then(async r => ({s: r.status, h: await r.text()}))));
  // La pregunta viaja en el enlace de ChatGPT (?q=).
  const href = ((a.h.match(/<a [^>]*data-assistant="chatgpt"[^>]*>/) || [''])[0].match(/href="([^"]+)"/) || [])[1] || '';
  const prompt = href ? new URL(href.replace(/&amp;/g, '&')).searchParams.get('q') || '' : '';
  const row = {id: p.id, slug: p.slug, http: a.s, blocks: count(a.h), prompt_has_canonical: prompt.includes(`Lee esta entrada de RAUVIA: ${p.canonical}`),
    head_identical_to_main: norm(head(a.h)) === norm(head(b.h)), body_identical_to_main_without_block: norm(stripBlock(a.h)) === norm(b.h), main_blocks: count(b.h)};
  if (!row.body_identical_to_main_without_block) {
    const x = norm(stripBlock(a.h)), y = norm(b.h); let i = 0; while (i < x.length && x[i] === y[i]) i++;
    row.first_diff = {branch: x.slice(i - 80, i + 120), main: y.slice(i - 80, i + 120)};
  }
  res.posts.push(row);
}
// 2. Fuera de la lista: rutas públicas, todo el sitemap y rutas de control.
const sitemap = await (await fetch(B + '/sitemap.xml')).text();
const locs = [...sitemap.matchAll(/<loc>https:\/\/rauvia\.com\.mx([^<]*)<\/loc>/g)].map(m => m[1]);
const invPaths = new Set(inv.posts.map(p => `/recursos/${p.slug}/`));
const paths = [...new Set([...publicRoutes.map(r => r === '/' ? '/' : r + '/'), ...locs, '/recursos/', '/recursos/seo-para-ia/', '/recursos/slug-inexistente-qa/', '/blog/', '/ruta-inexistente-qa/'])].filter(p => !invPaths.has(p));
for (const path of paths) { const r = await fetch(B + path, {redirect: 'manual'}); res.others.push({path, http: r.status, blocks: count(await r.text())}); }
const sitemapPosts = locs.filter(p => /^\/recursos\/[^/]+\/$/.test(p) && p !== '/recursos/seo-para-ia/');
res.summary = {
  inventory: inv.count, rendered_once: res.posts.filter(r => r.http === 200 && r.blocks === 1).length,
  prompt_canonical_ok: res.posts.filter(r => r.prompt_has_canonical).length,
  head_identical: res.posts.filter(r => r.head_identical_to_main).length,
  body_identical_without_block: res.posts.filter(r => r.body_identical_to_main_without_block).length,
  main_has_no_block: res.posts.every(r => r.main_blocks === 0),
  other_paths_checked: res.others.length, other_paths_with_block: res.others.filter(r => r.blocks > 0).map(r => r.path),
  sitemap_urls: locs.length, sitemap_post_urls: sitemapPosts.length,
  sitemap_posts_not_in_inventory: sitemapPosts.filter(p => !invPaths.has(p)),
  inventory_not_in_sitemap: [...invPaths].filter(p => !locs.includes(p)),
};
fs.writeFileSync(out, JSON.stringify(res, null, 2) + '\n');
console.log(JSON.stringify(res.summary, null, 2));
for (const r of res.posts.filter(r => r.first_diff)) console.log(r.id, JSON.stringify(r.first_diff).slice(0, 600));
