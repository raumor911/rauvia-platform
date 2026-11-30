import fs from 'node:fs';
import {createRequire} from 'node:module';
const [repo, shots, out] = process.argv.slice(2);
const puppeteer = createRequire(`${repo}/package.json`)('puppeteer');
const B = 'http://127.0.0.1:3300';
const POST = '/recursos/cotizacion-cliente-no-avanza-que-revisar/';
const CANON = 'https://rauvia.com.mx' + POST;
const MARK = 'MARCADORPRIVADOQA7319';
const TYPED = `Mi cotización «está» detenida ${MARK} 🚧\nsegunda línea <b>no-html</b>`;
const ANALYTICS = /googletagmanager\.com|google-analytics\.com|clarity\.ms|doubleclick\.net|analytics\.google\.com/;
fs.mkdirSync(shots, {recursive: true});
const R = {captured_at_utc: new Date().toISOString(), browser: null, checks: {}, requests: {total: 0, blocked_analytics: [], containing_marker: []}, console: [], storage_with_marker: [], notes: []};
const browser = await puppeteer.launch({headless: true, args: ['--no-first-run']});
R.browser = await browser.version();
const ctx = browser.defaultBrowserContext();
await ctx.overridePermissions(B, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
const sel = '[data-rv-ai-question]';

async function preparePage(page) {
  await page.setRequestInterception(true);
  page.on('request', req => {
    R.requests.total++;
    const blob = req.url() + ' ' + (req.postData() || '');
    for (const v of [MARK, encodeURIComponent(MARK)]) if (blob.includes(v)) R.requests.containing_marker.push(req.url());
    if (ANALYTICS.test(req.url())) { R.requests.blocked_analytics.push(new URL(req.url()).host); return req.abort(); }
    req.continue();
  });
  page.on('console', m => R.console.push({type: m.type(), text: m.text().slice(0, 300)}));
  page.on('pageerror', e => R.console.push({type: 'pageerror', text: String(e).slice(0, 300)}));
}
// Centra el bloque para que el encabezado fijo no tape los botones al hacer clic.
async function open(page, path = POST) { await page.goto(B + path, {waitUntil: 'networkidle0'}); await page.waitForSelector(sel); await page.$eval('.rv-ai-question__actions', e => e.scrollIntoView({block: 'center'})); }
async function newTabFrom(page, action) {
  const target = browser.waitForTarget(t => t.opener() === page.target(), {timeout: 15000});
  await action();
  const t = await target; const p = await t.page();
  let finalUrl = t.url(), title = '';
  try { await p.waitForNetworkIdle({idleTime: 800, timeout: 12000}); } catch {}
  try { finalUrl = p.url(); title = await p.title(); } catch {}
  const opener = await p.evaluate(() => window.opener === null).catch(() => 'n/a');
  await p.close();
  return {initialUrl: t.url(), finalUrl, title, openerIsNull: opener};
}
const status = page => page.$eval('.rv-ai-question__status', e => e.textContent);
const promptValue = page => page.$eval('.rv-ai-question__prompt', e => e.value);

// ---- Escritorio: escribir, copiar y abrir los tres asistentes ----
const page = await browser.newPage();
await preparePage(page);
await page.setViewport({width: 1280, height: 900});
await open(page);
R.checks.single_block = await page.$$eval(sel, n => n.length);
R.checks.initial_prompt_canonical = (await promptValue(page)).startsWith(`Lee esta entrada de RAUVIA: ${CANON}\n`);
await page.$eval(sel, e => e.scrollIntoView({block: 'start'}));
await page.screenshot({path: `${shots}/escritorio-1280-inicial.png`, clip: await page.$eval(sel, e => { const r = e.getBoundingClientRect(); return {x: 0, y: r.top + scrollY - 16, width: innerWidth, height: r.height + 32}; })});
R.checks.details_closed_by_default = await page.$eval('.rv-ai-question__details', d => !d.open);
await page.click('.rv-ai-question__summary');
await page.focus('.rv-ai-question__field');
await page.keyboard.type(TYPED.split('\n')[0]); await page.keyboard.down('Shift'); await page.keyboard.press('Enter'); await page.keyboard.up('Shift'); await page.keyboard.type(TYPED.split('\n')[1]);
const pv = await promptValue(page);
R.checks.prompt_updates_with_text = pv.includes(TYPED);
R.checks.unicode_and_newline_preserved = pv.includes('«está»') && pv.includes('🚧') && pv.includes(`${MARK} 🚧\nsegunda línea <b>no-html</b>`);
R.checks.html_treated_as_text = (await page.$$eval(`${sel} b`, n => n.length)) === 0;
R.checks.maxlength = await page.$eval('.rv-ai-question__field', e => e.maxLength);
R.assistants = [];
for (const a of [['chatgpt', 'ChatGPT', 'https://chatgpt.com/'], ['gemini', 'Gemini', 'https://gemini.google.com/'], ['claude', 'Claude', 'https://claude.ai/']]) {
  await page.evaluate(() => navigator.clipboard.writeText('vacío'));
  await page.$eval('.rv-ai-question__actions', e => e.scrollIntoView({block: 'center'}));
  const tab = await newTabFrom(page, () => page.click(`a[data-assistant="${a[0]}"]`));
  await page.waitForFunction(() => document.querySelector('.rv-ai-question__status').dataset.status !== 'idle');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  R.assistants.push({id: a[0], expectedHref: a[2], ...tab, initialUrlMatches: tab.initialUrl === a[2], clipboardEqualsPrompt: clip === pv, status: await status(page)});
}
await page.screenshot({path: `${shots}/escritorio-1280-copiado.png`, clip: await page.$eval(sel, e => { const r = e.getBoundingClientRect(); return {x: 0, y: r.top + scrollY - 16, width: innerWidth, height: r.height + 32}; })});
// Almacenamiento: el texto no debe persistir.
const store = await page.evaluate(() => JSON.stringify({ls: {...localStorage}, ss: {...sessionStorage}, cookie: document.cookie}));
if (store.includes('MARCADORPRIVADOQA7319')) R.storage_with_marker.push('local/session/cookie');
R.checks.storage_keys = Object.keys(JSON.parse(store).ls);

// ---- Accesibilidad: nombres, roles y orden de tabulación ----
const ax = await page.accessibility.snapshot({root: await page.$(sel), interestingOnly: true});
const flat = []; (function walk(n) { if (!n) return; flat.push({role: n.role, name: n.name}); (n.children || []).forEach(walk); })(ax);
R.checks.accessibility_tree = flat.filter(n => ['link', 'textbox', 'heading', 'status', 'region'].includes(n.role));
await page.focus('a[data-assistant="chatgpt"]');
const order = [];
for (let i = 0; i < 6; i++) { order.push(await page.evaluate(() => { const e = document.activeElement; return e.dataset.assistant || e.className.replace('rv-ai-question__', ''); })); await page.keyboard.press('Tab'); }
R.checks.tab_order = order;
R.checks.focus_visible_outline = await page.evaluate(() => { const a = document.querySelector('a[data-assistant="gemini"]'); a.focus(); const s = getComputedStyle(a); return s.outlineStyle + ' ' + s.outlineWidth; });
const keyTab = await newTabFrom(page, () => page.keyboard.press('Enter'));
await page.waitForFunction(() => document.querySelector('.rv-ai-question__status').textContent.includes('Gemini'));
R.checks.keyboard_enter_opens = {url: keyTab.initialUrl, status: await status(page)};
await page.screenshot({path: `${shots}/escritorio-foco-teclado.png`, clip: await page.$eval('.rv-ai-question__actions', e => { const r = e.getBoundingClientRect(); return {x: 0, y: r.top + scrollY - 24, width: innerWidth, height: r.height + 90}; })});
// Contraste de los textos del bloque.
R.checks.contrast = await page.evaluate(() => {
  const rgb = s => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return +((x + .05) / (y + .05)).toFixed(2); };
  // Fondo efectivo: el primer ancestro con fondo opaco (el bloque no tiene fondo propio).
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; const a = c.match(/[\d.]+/g); if (a && (a.length < 4 || +a[3] > 0)) return rgb(c); } return [255, 255, 255]; };
  const out = {};
  for (const c of ['title', 'summary', 'intro', 'label', 'privacy', 'hint', 'status']) { const el = document.querySelector('.rv-ai-question__' + c); out[c] = ratio(rgb(getComputedStyle(el).color), bgOf(el)); }
  const bg = bgOf(document.querySelector('.rv-ai-question__status'));
  const a = document.querySelector('.rv-ai-question__action'); out.action = ratio(rgb(getComputedStyle(a).color), rgb(getComputedStyle(a).backgroundColor));
  out.error = ratio([154, 52, 18], bg);
  return out;
});
// CTA editorial sigue después del bloque.
R.checks.block_after_hero = await page.evaluate(() => !!(document.querySelector('.rauvia-post-cover').compareDocumentPosition(document.querySelector('[data-rv-ai-question]')) & Node.DOCUMENT_POSITION_FOLLOWING));
R.checks.block_before_cta = await page.evaluate(() => { const b = document.querySelector('[data-rv-ai-question]'); const c = [...document.querySelectorAll('a')].find(a => a.textContent.includes('Conocer AETHRYON')); return !!(b && c && (b.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)); });
await page.close();

// ---- Copia rechazada y API ausente: alternativa manual sin romper el enlace ----
for (const [name, script] of [['denied', () => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); }],
                             ['api_absent', () => { Object.defineProperty(Navigator.prototype, 'clipboard', {get: () => undefined}); }]]) {
  const p = await browser.newPage(); await preparePage(p); await p.setViewport({width: 1280, height: 900});
  await p.evaluateOnNewDocument(script);
  await open(p);
  const tab = await newTabFrom(p, () => p.click('a[data-assistant="claude"]'));
  await p.waitForFunction(() => document.querySelector('.rv-ai-question__status').dataset.status === 'error');
  R.checks['copy_' + name] = {opened: tab.initialUrl, status: await status(p), ...(await p.evaluate(() => { const t = document.querySelector('.rv-ai-question__prompt'); return {detailsOpened: document.querySelector('.rv-ai-question__details').open, promptFocused: document.activeElement === t, selectedAll: t.selectionStart === 0 && t.selectionEnd === t.value.length}; }))};
  if (name === 'denied') await p.screenshot({path: `${shots}/escritorio-copia-fallida.png`, clip: await p.$eval(sel, e => { const r = e.getBoundingClientRect(); return {x: 0, y: r.top + scrollY - 16, width: innerWidth, height: r.height + 32}; })});
  await p.close();
}

// ---- Móvil, zoom 200% y movimiento reducido ----
for (const [name, vp] of [['movil-375', {width: 375, height: 812, deviceScaleFactor: 2, isMobile: true, hasTouch: true}], ['movil-320', {width: 320, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true}], ['zoom-200-640', {width: 640, height: 450, deviceScaleFactor: 2}]]) {
  const p = await browser.newPage(); await preparePage(p); await p.setViewport(vp);
  if (vp.isMobile) await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  await open(p);
  R.checks['layout_' + name] = await p.evaluate(() => { const b = document.querySelector('[data-rv-ai-question]').getBoundingClientRect(); const acts = [...document.querySelectorAll('.rv-ai-question__action')].map(a => a.getBoundingClientRect()); return {scrollWidth: document.documentElement.scrollWidth, innerWidth, blockLeft: Math.round(b.left), blockRight: Math.round(b.right), actionMinHeight: Math.min(...acts.map(a => a.height)), actionsWithinBlock: acts.every(a => a.left >= b.left && a.right <= b.right + .5)}; });
  await p.$eval(sel, e => e.scrollIntoView({block: 'start'}));
  await p.screenshot({path: `${shots}/${name}.png`, fullPage: false, captureBeyondViewport: false, clip: await p.$eval(sel, e => { const r = e.getBoundingClientRect(); return {x: 0, y: r.top + scrollY - 12, width: innerWidth, height: Math.min(r.height + 24, 1400)}; })});
  await p.close();
}
{
  const p = await browser.newPage(); await preparePage(p); await p.emulateMediaFeatures([{name: 'prefers-reduced-motion', value: 'reduce'}]); await open(p);
  R.checks.reduced_motion_transition = await p.$eval('.rv-ai-question__action', e => getComputedStyle(e).transitionDuration);
  await p.close();
}

// ---- Sin JavaScript ----
{
  const p = await browser.newPage(); await p.setJavaScriptEnabled(false); await p.setViewport({width: 1280, height: 900});
  await p.setRequestInterception(true); p.on('request', r => ANALYTICS.test(r.url()) ? r.abort() : r.continue());
  await p.goto(B + POST, {waitUntil: 'networkidle0'});
  R.checks.no_js = await p.evaluate(() => ({blocks: document.querySelectorAll('[data-rv-ai-question]').length, h1: document.querySelectorAll('h1').length, editorialParagraphs: document.querySelectorAll('main article p').length,
    promptStartsWithBase: document.querySelector('.rv-ai-question__prompt').value.startsWith('Lee esta entrada de RAUVIA: https://rauvia.com.mx/recursos/'),
    links: [...document.querySelectorAll('.rv-ai-question__action')].map(a => ({href: a.getAttribute('href'), target: a.target, rel: a.rel}))}));
  await p.$eval(sel, e => e.scrollIntoView({block: 'start'}));
  await p.screenshot({path: `${shots}/sin-javascript.png`, clip: await p.$eval(sel, e => { const r = e.getBoundingClientRect(); return {x: 0, y: r.top + scrollY - 16, width: innerWidth, height: r.height + 32}; })});
  await p.close();
}
await browser.close();
R.requests.blocked_analytics = [...new Set(R.requests.blocked_analytics)];
R.console_with_marker = R.console.filter(c => c.text.includes(MARK));
R.console_errors = R.console.filter(c => c.type === 'error' || c.type === 'pageerror');
fs.writeFileSync(out, JSON.stringify(R, null, 2) + '\n');
console.log(JSON.stringify({...R, console: undefined}, null, 2));
