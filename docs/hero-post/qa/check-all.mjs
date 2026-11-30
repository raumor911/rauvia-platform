// Comprueba el hero en los posts públicos: el marco coincide con la imagen (sin franjas), la proporción es la
// original (sin recorte) y no hay desbordamiento horizontal. Uso: node docs/hero-post/qa/check-all.mjs <repo> <puerto> <salida.json>
import fs from 'node:fs';
import {createRequire} from 'node:module';
const [repo, port, out] = process.argv.slice(2);
const puppeteer = createRequire(`${repo}/package.json`)('puppeteer');
const B = `http://127.0.0.1:${port}`;
const res = await fetch('https://blog.rauvia.com.mx/wp-json/wp/v2/posts?per_page=100&status=publish&_fields=id,slug');
const total = Number(res.headers.get('x-wp-total')); const posts = await res.json();
const VIEWPORTS = [['1920', {width: 1920, height: 1000}], ['1024', {width: 1024, height: 768}], ['375', {width: 375, height: 812, isMobile: true, hasTouch: true, deviceScaleFactor: 2}]];
const browser = await puppeteer.launch({headless: true});
const rows = [];
for (const [vname, vp] of VIEWPORTS) {
  const p = await browser.newPage(); await p.setViewport(vp);
  await p.setRequestInterception(true); p.on('request', r => /googletagmanager|clarity\.ms/.test(r.url()) ? r.abort() : r.continue());
  for (const post of posts) {
    await p.goto(`${B}/recursos/${post.slug}/`, {waitUntil: 'networkidle0'});
    await p.waitForSelector('.rauvia-post-cover img');
    await p.evaluate(() => document.querySelector('.rauvia-post-cover img').decode().catch(() => {}));
    const m = await p.evaluate(() => { const c = document.querySelector('.rauvia-post-cover'), i = c.querySelector('img'), r = e => e.getBoundingClientRect(), shell = document.querySelector('.rauvia-post-shell');
      const box = r(i), frame = r(c), cs = getComputedStyle(c);
      return {frame: [frame.width, frame.height], img: [box.width, box.height], natural: [i.naturalWidth, i.naturalHeight], radius: cs.borderTopLeftRadius, imgRadius: getComputedStyle(i).borderTopLeftRadius,
        centered: Math.abs((frame.left + frame.width / 2) - (r(shell).left + r(shell).width / 2)) <= 1, scrollWidth: document.documentElement.scrollWidth, innerWidth}; });
    const boxRatio = m.img[0] / m.img[1], natRatio = m.natural[0] / m.natural[1];
    rows.push({viewport: vname, id: post.id, frame: m.frame.map(Math.round), img: m.img.map(Math.round), natural: m.natural,
      frame_equals_img: Math.abs(m.frame[0] - m.img[0]) <= 1 && Math.abs(m.frame[1] - m.img[1]) <= 1,
      ratio_preserved: Math.abs(boxRatio / natRatio - 1) < 0.006, height_capped: m.img[1] <= 600.5, centered: m.centered,
      no_horizontal_overflow: m.scrollWidth <= m.innerWidth, frame_radius: m.radius, img_radius: m.imgRadius});
  }
  await p.close();
}
await browser.close();
const bad = rows.filter(r => !(r.frame_equals_img && r.ratio_preserved && r.height_capped && r.centered && r.no_horizontal_overflow && r.img_radius === '0px'));
const sizes = {};
for (const r of rows.filter(r => r.viewport === '1920')) (sizes[r.frame.join('x')] ??= []).push(r.id);
const summary = {captured_at_utc: new Date().toISOString(), wp_total: total, posts: posts.length, viewports: VIEWPORTS.map(v => v[0]), checks: rows.length, failures: bad, frame_sizes_at_1920: sizes};
fs.writeFileSync(out, JSON.stringify({summary, rows}, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 1));
