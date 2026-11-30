// QA de navegador del bloque «Pregunta a tu IA» (Chromium headless con Puppeteer).
// Uso: node docs/pregunta-a-tu-ia/qa/browser-qa.mjs <repo> <salida.json>   (servidor en 127.0.0.1:3300)
import fs from 'node:fs';
import {createRequire} from 'node:module';
const [repo, out] = process.argv.slice(2);
const puppeteer = createRequire(`${repo}/package.json`)('puppeteer');
const B = 'http://127.0.0.1:3300';
const POST = '/recursos/cotizacion-cliente-no-avanza-que-revisar/';
const CANON = 'https://rauvia.com.mx' + POST;
const ANALYTICS = /googletagmanager\.com|google-analytics\.com|clarity\.ms|doubleclick\.net|analytics\.google\.com/;
const sel = '[data-rv-ai-question]';
const R = {captured_at_utc: new Date().toISOString(), browser: null, checks: {}, assistants: [], requests: {total: 0, blocked_analytics: []}, console_errors: []};
const browser = await puppeteer.launch({headless: true});
R.browser = await browser.version();
await browser.defaultBrowserContext().overridePermissions(B, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);

async function newPage(vp = {width: 1280, height: 900}, init) {
  const p = await browser.newPage(); await p.setViewport(vp);
  if (init) await p.evaluateOnNewDocument(init);
  await p.setRequestInterception(true);
  p.on('request', r => { R.requests.total++; if (ANALYTICS.test(r.url())) { R.requests.blocked_analytics.push(new URL(r.url()).host); return r.abort(); } r.continue(); });
  p.on('console', m => { if (m.type() === 'error') R.console_errors.push(m.text().slice(0, 200)); });
  await p.goto(B + POST, {waitUntil: 'networkidle0'}); await p.waitForSelector(sel);
  // Centra el bloque para que el encabezado fijo no tape los botones.
  await p.$eval('.rv-ai-question__actions', e => e.scrollIntoView({block: 'center'}));
  return p;
}
async function clickAndCatchTab(page, id) {
  const target = browser.waitForTarget(t => t.opener() === page.target(), {timeout: 15000});
  await page.click(`a[data-assistant="${id}"]`);
  const t = await target; const url = t.url(); const tab = await t.page();
  const openerIsNull = await tab.evaluate(() => window.opener === null).catch(() => 'n/a');
  await tab.close();
  await page.waitForFunction(() => document.querySelector('.rv-ai-question__status').dataset.status !== 'idle');
  return {url, openerIsNull};
}
const status = p => p.$eval('.rv-ai-question__status', e => e.textContent);

// Clic en cada asistente: destino, pregunta en la URL, portapapeles y aviso.
let page = await newPage();
R.checks.single_block = await page.$$eval(sel, n => n.length);
R.checks.no_free_text_controls = await page.$$eval(`${sel} input, ${sel} textarea, ${sel} details`, n => n.length) === 0;
const expected = await page.evaluate(canon => [
  `Lee esta entrada de RAUVIA: ${canon}`, '', 'Mi situación o pregunta es:', '[escribe aquí tu situación o pregunta]', '',
  'Ayúdame a analizarla: 1) resume qué problema o decisión estoy tratando de resolver; 2) señala qué ideas de la entrada aplican y qué información falta; 3) plantea opciones, incluida esperar/no hacer nada por ahora y consultar otras fuentes o proveedores; 4) sugiere preguntas que debería resolver antes de decidir. Distingue lo que afirma explícitamente la entrada de tus inferencias. No supongas que debo contratar a RAUVIA ni inventes datos. Si no puedes leer la página, dilo.',
].join('\n'), CANON);
for (const id of ['chatgpt', 'claude', 'gemini']) {
  await page.evaluate(() => navigator.clipboard.writeText('vacío'));
  const tab = await clickAndCatchTab(page, id);
  const u = new URL(tab.url);
  R.assistants.push({id, opened: u.origin + u.pathname, q_equals_prompt: u.searchParams.get('q') === expected, has_q: u.searchParams.has('q'),
    openerIsNull: tab.openerIsNull, clipboard_equals_prompt: (await page.evaluate(() => navigator.clipboard.readText())) === expected,
    status: await status(page), status_visible: await page.$eval('.rv-ai-question__status', e => !e.classList.contains('rv-ai-question__sr')), manual_textarea_shown: !!(await page.$('.rv-ai-question__prompt'))});
}
// Accesibilidad y teclado.
const ax = await page.accessibility.snapshot({root: await page.$(sel), interestingOnly: true});
const flat = []; (function walk(n) { if (!n) return; flat.push({role: n.role, name: n.name}); (n.children || []).forEach(walk); })(ax);
R.checks.accessibility_tree = flat.filter(n => ['link', 'heading', 'status', 'region', 'textbox'].includes(n.role));
await page.focus('a[data-assistant="chatgpt"]'); const order = [];
for (let i = 0; i < 3; i++) { order.push(await page.evaluate(() => document.activeElement.dataset.assistant || document.activeElement.tagName)); await page.keyboard.press('Tab'); }
R.checks.tab_order = order;
R.checks.focus_visible_outline = await page.evaluate(() => { const a = document.querySelector('a[data-assistant="claude"]'); a.focus(); const s = getComputedStyle(a); return s.outlineStyle + ' ' + s.outlineWidth; });
R.checks.contrast = await page.evaluate(() => {
  const rgb = s => s.match(/[\d.]+/g).slice(0, 3).map(Number);
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return +((x + .05) / (y + .05)).toFixed(2); };
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; const a = c.match(/[\d.]+/g); if (a && (a.length < 4 || +a[3] > 0)) return rgb(c); } return [255, 255, 255]; };
  const t = document.querySelector('.rv-ai-question__title'), s = document.querySelector('.rv-ai-question__status'), a = document.querySelector('.rv-ai-question__action');
  return {title: ratio(rgb(getComputedStyle(t).color), bgOf(t)), status: ratio(rgb(getComputedStyle(s).color), bgOf(s)), action: ratio(rgb(getComputedStyle(a).color), bgOf(a)), error: ratio([154, 52, 18], bgOf(s))};
});
R.checks.block_after_hero_before_cta = await page.evaluate(() => {
  const c = document.querySelector('.rauvia-post-cover'), b = document.querySelector('[data-rv-ai-question]'), cta = [...document.querySelectorAll('a')].find(a => a.textContent.includes('Conocer AETHRYON'));
  return !!(c.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) && !!(b.compareDocumentPosition(cta) & Node.DOCUMENT_POSITION_FOLLOWING);
});
R.checks.storage = await page.evaluate(() => Object.keys(localStorage));
await page.close();

// Copia: si la Clipboard API se rechaza, la copia clásica la rescata; si fallan ambas, aparece la pregunta.
const denyApi = () => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); };
const denyAll = () => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); document.execCommand = () => false; };
for (const [name, init, id] of [['api_denied_gemini', denyApi, 'gemini'], ['all_denied_gemini', denyAll, 'gemini'], ['all_denied_chatgpt', denyAll, 'chatgpt']]) {
  const p = await newPage(undefined, init);
  await p.evaluate(() => navigator.clipboard.readText ? null : null);
  const tab = await clickAndCatchTab(p, id);
  await new Promise(r => setTimeout(r, 200));
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => null));
  R.checks[`copy_${name}`] = {opened: new URL(tab.url).origin + new URL(tab.url).pathname, clipboard_equals_prompt: clip === expected, status_kind: await p.$eval('.rv-ai-question__status', e => e.dataset.status), status: await status(p), ...(await p.evaluate(() => {
    const t = document.querySelector('.rv-ai-question__prompt');
    return t ? {manual_textarea_shown: true, focused: document.activeElement === t, selected_all: t.selectionStart === 0 && t.selectionEnd === t.value.length} : {manual_textarea_shown: false};
  }))};
  await p.close();
}
// Móvil, zoom 200 % y movimiento reducido.
for (const [name, vp] of [['375', {width: 375, height: 812, isMobile: true, hasTouch: true, deviceScaleFactor: 2}], ['320', {width: 320, height: 640, isMobile: true, hasTouch: true, deviceScaleFactor: 2}], ['640_zoom200', {width: 640, height: 500, deviceScaleFactor: 2}]]) {
  const p = await newPage(vp);
  R.checks[`layout_${name}`] = await p.evaluate(() => { const b = document.querySelector('[data-rv-ai-question]').getBoundingClientRect(); const acts = [...document.querySelectorAll('.rv-ai-question__action')].map(a => a.getBoundingClientRect()); return {scrollWidth: document.documentElement.scrollWidth, innerWidth, minHeight: Math.min(...acts.map(a => a.height)), inside: acts.every(a => a.left >= b.left && a.right <= b.right + .5)}; });
  await p.close();
}
{ const p = await newPage(); await p.emulateMediaFeatures([{name: 'prefers-reduced-motion', value: 'reduce'}]); R.checks.reduced_motion = await p.$eval('.rv-ai-question__action', e => getComputedStyle(e).transitionDuration); await p.close(); }
// Sin JavaScript: los enlaces ya llevan la pregunta (ChatGPT y Claude) o abren Gemini.
{
  const p = await browser.newPage(); await p.setJavaScriptEnabled(false);
  await p.goto(B + POST, {waitUntil: 'networkidle0'});
  R.checks.no_js = await p.evaluate(() => ({blocks: document.querySelectorAll('[data-rv-ai-question]').length,
    links: [...document.querySelectorAll('.rv-ai-question__action')].map(a => { const u = new URL(a.href); return {id: a.dataset.assistant, path: u.origin + u.pathname, has_q: u.searchParams.has('q'), target: a.target, rel: a.rel}; })}));
  await p.close();
}
await browser.close();
R.requests.blocked_analytics = [...new Set(R.requests.blocked_analytics)];
R.console_errors = [...new Set(R.console_errors)];
fs.writeFileSync(out, JSON.stringify(R, null, 2) + '\n');
console.log(JSON.stringify(R, null, 1));
