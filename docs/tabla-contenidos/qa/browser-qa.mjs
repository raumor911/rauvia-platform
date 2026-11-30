// QA de navegador del índice (Chromium headless con Puppeteer). Servidor de la rama en 127.0.0.1:3300 y de la
// rama base en :3301 (para comparar el ancho de lectura). Uso: node docs/tabla-contenidos/qa/browser-qa.mjs <repo> <capturas> <resultado.json>
import fs from 'node:fs';
import {createRequire} from 'node:module';
const [repo, shots, out] = process.argv.slice(2);
const puppeteer = createRequire(`${repo}/package.json`)('puppeteer');
const B = 'http://127.0.0.1:3300', BASE = 'http://127.0.0.1:3301';
const POSTS = {side: '/recursos/cotizacion-cliente-no-avanza-que-revisar/', long: '/recursos/empresa-tecnica-b2b-evidencia-proveedor-corporativo/',
  top: '/recursos/cuando-whatsapp-carga-con-todo-el-proceso-comercial/', manual: '/recursos/prospectos-no-avanzan-demanda-seguimiento-decision/', none: '/recursos/cuando-una-empresa-deja-de-avanzar/'};
const ANALYTICS = /googletagmanager\.com|google-analytics\.com|clarity\.ms|doubleclick\.net/;
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
fs.mkdirSync(shots, {recursive: true});
const R = {captured_at_utc: new Date().toISOString(), browser: null, checks: {}, console_errors: [], console_preexisting: []};
// Ajenos al índice y presentes en la rama base: limitador de /api/events (429) y consulta de GeoContext a ipapi.co.
const PREEXISTING = /status of 429|ipapi\.co/;
const browser = await puppeteer.launch({headless: true});
R.browser = await browser.version();
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function open(path, vp, {origin = B, js = true, mobile = false, reduced = false, hash = ''} = {}) {
  const p = await browser.newPage(); await p.setViewport(vp); await p.setJavaScriptEnabled(js);
  if (mobile) await p.setUserAgent(IPHONE);
  if (reduced) await p.emulateMediaFeatures([{name: 'prefers-reduced-motion', value: 'reduce'}]);
  await p.setRequestInterception(true); p.on('request', r => ANALYTICS.test(r.url()) ? r.abort() : r.continue());
  p.on('console', m => { if (m.type() !== 'error' || /ERR_FAILED|status of 500/.test(m.text())) return; (PREEXISTING.test(m.text()) ? R.console_preexisting : R.console_errors).push(`${origin === B ? 'rama' : 'base'} ${path}: ${m.text().slice(0, 160)}`); });
  p.on('pageerror', e => R.console_errors.push(`${path}: ${String(e).slice(0, 200)}`));
  await p.goto(origin + path + hash, {waitUntil: 'networkidle0'}); await sleep(300);
  return p;
}
const layout = p => p.evaluate(() => {
  const toc = document.querySelector('.rv-toc'), body = document.querySelector('.rauvia-editorial-v2');
  const para = [...document.querySelectorAll('.rauvia-editorial-v2 p')].find(e => e.textContent.length > 120);
  const r = el => el && el.getBoundingClientRect();
  return {mode: toc?.dataset.mode || 'none', open: !!toc?.querySelector('details')?.open, scrollWidth: document.documentElement.scrollWidth, innerWidth,
    tocLeft: Math.round(r(toc)?.left ?? -1), bodyRight: Math.round(r(body)?.right ?? -1), paragraphWidth: Math.round(r(para)?.width ?? 0),
    tocAboveBody: toc ? r(toc).bottom <= r(body).top + 1 : null};
});
// Clic en un enlace del índice y medición del destino tras el desplazamiento.
async function follow(p, index) {
  const before = await p.evaluate(() => history.length);
  const id = await p.$$eval('.rv-toc__link', (as, i) => as[i].getAttribute('href').slice(1), index);
  await p.$$eval('.rv-toc__link', (as, i) => as[i].scrollIntoView({block: 'center'}), index);
  await (await p.$$('.rv-toc__link'))[index].click();
  await sleep(1200);
  return p.evaluate((id, before) => {
    const h = document.getElementById(id), header = document.querySelector('nav.fixed');
    const cur = [...document.querySelectorAll('.rv-toc__link[aria-current="location"]')].map(a => a.getAttribute('href'));
    return {id, hash: location.hash, headingTop: Math.round(h.getBoundingClientRect().top), headerBottom: Math.round(header.getBoundingClientRect().bottom),
      visibleBelowHeader: h.getBoundingClientRect().top >= header.getBoundingClientRect().bottom - 1 && h.getBoundingClientRect().top < innerHeight / 2,
      historyGrew: history.length > before, ariaCurrent: cur, detailsOpen: document.querySelector('.rv-toc details').open};
  }, id, before);
}

// 1. Escritorio 1440: columna derecha, ancho de lectura, sticky, activo, clic, Atrás, footer.
{
  const vp = {width: 1440, height: 900};
  const p = await open(POSTS.side, vp), base = await open(POSTS.side, vp, {origin: BASE});
  R.checks.desktop_1440 = {...(await layout(p)), base_paragraph_width: (await layout(base)).paragraphWidth};
  await base.close();
  await p.evaluate(() => scrollTo(0, document.querySelector('.rv-post-layout').getBoundingClientRect().top + scrollY - 120)); await sleep(400);
  await p.screenshot({path: `${shots}/01-escritorio-1440-lateral.png`});
  // Resumen no pliega en la columna lateral.
  await p.evaluate(() => document.querySelector('.rv-toc__summary').click()); R.checks.desktop_1440.summary_does_not_collapse = await p.$eval('.rv-toc details', d => d.open);
  R.checks.desktop_1440.summary_tabindex = await p.$eval('.rv-toc__summary', s => s.getAttribute('tabindex'));
  R.checks.desktop_follow = [await follow(p, 0), await follow(p, 2)];
  await p.goBack(); await sleep(800);
  R.checks.desktop_back_button = await p.evaluate(() => location.hash);
  // Activo al desplazar a mano y sticky a mitad del artículo.
  const mid = await p.evaluate(() => { const hs = [...document.querySelectorAll('.rv-toc__link')].map(a => document.getElementById(a.getAttribute('href').slice(1))); const h = hs[Math.floor(hs.length / 2)]; scrollTo({top: h.getBoundingClientRect().top + scrollY - 100, behavior: 'instant'}); return h.id; });
  await sleep(500);
  R.checks.desktop_active_on_scroll = await p.evaluate(mid => { const c = [...document.querySelectorAll('[aria-current="location"]')]; const inner = document.querySelector('.rv-toc__inner').getBoundingClientRect();
    return {expected: mid, current: c.map(a => a.getAttribute('href').slice(1)), exactlyOne: c.length === 1, stickyTop: Math.round(inner.top), activeStyle: c[0] && getComputedStyle(c[0]).fontWeight + ' ' + getComputedStyle(c[0]).borderLeftColor}; }, mid);
  await p.screenshot({path: `${shots}/02-escritorio-1440-seccion-activa.png`});
  // Al final: el índice no invade el CTA ni el footer.
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await sleep(500);
  R.checks.desktop_end = await p.evaluate(() => { const t = document.querySelector('.rv-toc__inner').getBoundingClientRect(); const cta = [...document.querySelectorAll('a')].find(a => a.textContent.includes('Conocer AETHRYON')).closest('.mt-16').getBoundingClientRect(); const f = document.querySelector('footer:not(.re-signature)')?.getBoundingClientRect();
    const c = [...document.querySelectorAll('[aria-current="location"]')].map(a => a.textContent); return {tocBottom: Math.round(t.bottom), ctaTop: Math.round(cta.top), footerTop: f && Math.round(f.top), noOverlap: t.bottom <= cta.top + 1, lastActive: c}; });
  await p.close();
}
// 2. Límite del breakpoint y post largo con H3.
for (const [name, w] of [['1280', 1280], ['1279', 1279]]) { const p = await open(POSTS.side, {width: w, height: 800}); R.checks[`breakpoint_${name}`] = await layout(p); await p.close(); }
{
  const p = await open(POSTS.long, {width: 1440, height: 900});
  R.checks.long_post = {...(await layout(p)), items: await p.$$eval('.rv-toc__link', a => a.length), h3: await p.$$eval('.rv-toc__item--h3', a => a.length),
    inner_scrollable: await p.$eval('.rv-toc__inner', e => ({scrollHeight: e.scrollHeight, clientHeight: e.clientHeight, maxHeight: getComputedStyle(e).maxHeight}))};
  await p.evaluate(() => scrollTo(0, document.querySelector('.rv-post-layout').getBoundingClientRect().top + scrollY - 120)); await sleep(400);
  await p.screenshot({path: `${shots}/03-escritorio-post-largo-con-h3.png`}); await p.close();
}
// 3. Post con columna lateral propia: índice arriba, plegado.
{
  const p = await open(POSTS.top, {width: 1440, height: 900}), base = await open(POSTS.top, {width: 1440, height: 900}, {origin: BASE});
  R.checks.top_mode_desktop = {...(await layout(p)), base_paragraph_width: (await layout(base)).paragraphWidth}; await base.close();
  await p.evaluate(() => scrollTo(0, document.querySelector('.rv-toc').getBoundingClientRect().top + scrollY - 300)); await sleep(300);
  await p.screenshot({path: `${shots}/04-escritorio-post-con-columna-propia-indice-arriba.png`}); await p.close();
}
// 4. Tableta, móvil, apaisado y zoom 200 %: plegable arriba, sin desbordamiento, ancho de lectura intacto.
for (const [name, vp, mobile] of [['tablet_1024', {width: 1024, height: 768}], ['mobile_375', {width: 375, height: 812, isMobile: true, hasTouch: true, deviceScaleFactor: 2}, true],
  ['mobile_320', {width: 320, height: 640, isMobile: true, hasTouch: true, deviceScaleFactor: 2}, true], ['landscape_812', {width: 812, height: 375, isMobile: true, hasTouch: true, deviceScaleFactor: 2}, true], ['zoom200_640', {width: 640, height: 450, deviceScaleFactor: 2}]]) {
  const p = await open(POSTS.side, vp, {mobile}), base = await open(POSTS.side, vp, {origin: BASE, mobile});
  const l = await layout(p);
  R.checks[name] = {...l, base_paragraph_width: (await layout(base)).paragraphWidth, summary_height: await p.$eval('.rv-toc__summary', s => Math.round(s.getBoundingClientRect().height))};
  await base.close();
  if (name === 'mobile_375' || name === 'tablet_1024') {
    await p.evaluate(() => scrollTo(0, document.querySelector('.rv-toc').getBoundingClientRect().top + scrollY - 200)); await sleep(300);
    await p.screenshot({path: `${shots}/${name === 'tablet_1024' ? '05-tableta-1024' : '07-movil-375'}-plegado.png`});
    await p.click('.rv-toc__summary'); await sleep(300);
    R.checks[name].opens = await p.$eval('.rv-toc details', d => d.open);
    R.checks[name].link_min_height = await p.$$eval('.rv-toc__link', as => Math.round(Math.min(...as.map(a => a.getBoundingClientRect().height))));
    await p.screenshot({path: `${shots}/${name === 'tablet_1024' ? '06-tableta-1024' : '08-movil-375'}-desplegado.png`});
    R.checks[`${name}_follow`] = await follow(p, 1);
  }
  if (name === 'mobile_320') { await p.evaluate(() => scrollTo(0, document.querySelector('.rv-toc').getBoundingClientRect().top + scrollY - 150)); await p.click('.rv-toc__summary'); await sleep(300); await p.screenshot({path: `${shots}/09-movil-320-desplegado.png`}); }
  await p.close();
}
// 5. Teclado en móvil: el resumen abre con Enter y los enlaces siguen en orden.
{
  const p = await open(POSTS.side, {width: 375, height: 812, isMobile: true, hasTouch: true}, {mobile: true});
  await p.focus('.rv-toc__summary'); await p.keyboard.press('Enter'); await sleep(200);
  const opened = await p.$eval('.rv-toc details', d => d.open);
  const order = []; for (let i = 0; i < 3; i++) { await p.keyboard.press('Tab'); order.push(await p.evaluate(() => document.activeElement.className + ' ' + (document.activeElement.getAttribute('href') || ''))); }
  await p.keyboard.press('Enter'); await sleep(1200);
  R.checks.keyboard_mobile = {openedWithEnter: opened, tabOrder: order, afterEnter: await p.evaluate(() => ({hash: location.hash, detailsOpen: document.querySelector('.rv-toc details').open}))};
  await p.close();
}
// 6. Teclado en escritorio: orden tras el bloque de IA, foco visible.
{
  const p = await open(POSTS.side, {width: 1440, height: 900});
  await p.focus('a[data-assistant="gemini"]'); const order = [];
  for (let i = 0; i < 3; i++) { await p.keyboard.press('Tab'); order.push(await p.evaluate(() => (document.activeElement.className || document.activeElement.tagName) + ' ' + (document.activeElement.getAttribute('href') || '').slice(0, 40))); }
  R.checks.keyboard_desktop = {tabOrder: order, focusOutline: await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle + ' ' + s.outlineWidth; })};
  await p.screenshot({path: `${shots}/10-escritorio-foco-teclado.png`}); await p.close();
}
// 7. Árbol de accesibilidad y contraste.
{
  const p = await open(POSTS.side, {width: 1440, height: 900});
  await p.evaluate(() => { const h = document.querySelectorAll('.rv-toc__link')[1]; const t = document.getElementById(h.getAttribute('href').slice(1)); scrollTo(0, t.getBoundingClientRect().top + scrollY - 120); }); await sleep(500);
  const ax = await p.accessibility.snapshot({root: await p.$('.rv-toc'), interestingOnly: true});
  const flat = []; (function walk(n, d = 0) { if (!n) return; flat.push(`${'  '.repeat(d)}${n.role}: ${n.name}${n.expanded !== undefined ? ` [expanded=${n.expanded}]` : ''}`); (n.children || []).forEach(c => walk(c, d + 1)); })(ax);
  R.checks.accessibility_tree = flat.slice(0, 8);
  R.checks.landmarks = await p.$$eval('nav', ns => ns.map(n => n.getAttribute('aria-label') || '(sin nombre)'));
  R.checks.contrast = await p.evaluate(() => {
    const rgb = s => s.match(/[\d.]+/g).slice(0, 3).map(Number);
    const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return +((x + .05) / (y + .05)).toFixed(2); };
    const bgOf = el => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; const a = c.match(/[\d.]+/g); if (a && (a.length < 4 || +a[3] > 0)) return rgb(c); } return [255, 255, 255]; };
    const m = sel => { const el = document.querySelector(sel); return ratio(rgb(getComputedStyle(el).color), bgOf(el)); };
    return {title: m('.rv-toc__title'), link: m('.rv-toc__link:not([aria-current])'), h3: m('.rv-toc__item--h3 .rv-toc__link'), active: m('.rv-toc__link[aria-current]')};
  });
  await p.close();
}
// 8. Movimiento reducido, sin JavaScript, carga con #ancla, post con índice manual y post sin índice.
for (const reduced of [false, true]) { const p = await open(POSTS.side, {width: 1440, height: 900}, {reduced}); R.checks[`scroll_behavior_${reduced ? 'reduced' : 'default'}`] = await p.$eval('html', h => getComputedStyle(h).scrollBehavior); await p.close(); }
{
  const p = await open(POSTS.side, {width: 1440, height: 900}, {js: false});
  const ids = await p.$$eval('.rv-toc__link', as => as.map(a => a.getAttribute('href').slice(1)));
  R.checks.no_js = {tocs: await p.$$eval('[data-rv-toc]', n => n.length), links: ids.length, targetsExist: await p.evaluate(ids => ids.every(id => !!document.getElementById(id)), ids), detailsOpenInitially: await p.$eval('.rv-toc details', d => d.open)};
  await p.click('.rv-toc__summary'); await sleep(200); R.checks.no_js.opensNatively = await p.$eval('.rv-toc details', d => d.open);
  await p.screenshot({path: `${shots}/11-sin-javascript.png`});
  await p.click('.rv-toc__link'); await sleep(800);
  R.checks.no_js.afterClick = await p.evaluate(id => ({hash: location.hash, headingTop: Math.round(document.getElementById(id).getBoundingClientRect().top)}), ids[0]);
  await p.close();
}
{
  const target = 'rauvia-content-' + 'por-que-una-cotizacion-no-avanza';
  const first = await (async () => { const p = await open(POSTS.side, {width: 1440, height: 900}); const id = await p.$$eval('.rv-toc__link', as => as[3].getAttribute('href').slice(1)); await p.close(); return id; })();
  const p = await open(POSTS.side, {width: 1440, height: 900}, {hash: '#' + first});
  R.checks.load_with_hash = await p.evaluate(id => ({id, headingTop: Math.round(document.getElementById(id).getBoundingClientRect().top), active: [...document.querySelectorAll('[aria-current="location"]')].map(a => a.getAttribute('href').slice(1))}), first);
  void target; await p.close();
}
{
  const p = await open(POSTS.manual, {width: 1440, height: 900});
  R.checks.manual_toc_post = await p.evaluate(() => { const links = [...document.querySelectorAll('.re-side a[href^="#"]')].map(a => a.getAttribute('href').slice(1));
    return {autoTocs: document.querySelectorAll('[data-rv-toc]').length, manualLinks: links.length, manualTargetsExist: links.every(id => !!document.getElementById(id))}; });
  await p.evaluate(() => { const a = document.querySelector('.re-side'); scrollTo(0, a.getBoundingClientRect().top + scrollY - 120); }); await sleep(300);
  await p.screenshot({path: `${shots}/12-post-con-indice-manual-reutilizado.png`}); await p.close();
  const q = await open(POSTS.none, {width: 1440, height: 900}); R.checks.post_without_toc = await q.$$eval('[data-rv-toc]', n => n.length); await q.close();
}
await browser.close();
R.console_errors = [...new Set(R.console_errors)]; R.console_preexisting = [...new Set(R.console_preexisting)];
fs.writeFileSync(out, JSON.stringify(R, null, 2) + '\n');
console.log(JSON.stringify(R, null, 1));
