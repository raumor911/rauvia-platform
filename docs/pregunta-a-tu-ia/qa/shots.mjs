import {createRequire} from 'node:module';
const [repo, dir] = process.argv.slice(2);
const puppeteer = createRequire(`${repo}/package.json`)('puppeteer');
const B = 'http://127.0.0.1:3300', POST = '/recursos/cotizacion-cliente-no-avanza-que-revisar/';
const ANALYTICS = /googletagmanager\.com|google-analytics\.com|clarity\.ms|doubleclick\.net/;
const browser = await puppeteer.launch({headless: true});
await browser.defaultBrowserContext().overridePermissions(B, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
// Las pestañas externas se cierran: aquí solo interesan las capturas del bloque.
browser.on('targetcreated', async t => { if (t.type() === 'page' && t.opener()) { const p = await t.page(); await p?.close().catch(() => {}); } });
async function page(vp, {js = true, mobile = false, init} = {}) {
  const p = await browser.newPage(); await p.setViewport(vp); await p.setJavaScriptEnabled(js);
  if (mobile) await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  if (init) await p.evaluateOnNewDocument(init);
  await p.setRequestInterception(true); p.on('request', r => ANALYTICS.test(r.url()) ? r.abort() : r.continue());
  await p.goto(B + POST, {waitUntil: 'networkidle0'}); await p.waitForSelector('[data-rv-ai-question]'); return p;
}
// Coloca el elemento debajo del encabezado fijo y captura el viewport real (sin recortes artificiales).
async function shot(p, selector, name, offset = 130) {
  await p.evaluate((s, o) => { const e = document.querySelector(s); scrollTo(0, e.getBoundingClientRect().top + scrollY - o); }, selector, offset);
  await p.mouse.move(2, p.viewport().height - 2); await new Promise(r => setTimeout(r, 400));
  await p.screenshot({path: `${dir}/${name}.png`});
}
const desk = {width: 1280, height: 1000};
let p = await page(desk); await shot(p, '[data-rv-ai-question]', '01-escritorio-debajo-del-hero', 330);
await p.click('.rv-ai-question__summary');
await p.type('.rv-ai-question__field', 'Tenemos cotizaciones enviadas que no avanzan después de la primera llamada.');
await p.$eval('.rv-ai-question__actions', e => e.scrollIntoView({block: 'center'})); await p.click('a[data-assistant="chatgpt"]'); await p.waitForFunction(() => document.querySelector('.rv-ai-question__status').dataset.status === 'ok');
await shot(p, '[data-rv-ai-question]', '02-escritorio-texto-y-copia-exitosa');
await p.focus('a[data-assistant="chatgpt"]'); await p.keyboard.press('Tab');
await shot(p, '[data-rv-ai-question]', '03-escritorio-foco-teclado-claude'); await p.close();
p = await page(desk, {init: () => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); }});
await p.$eval('.rv-ai-question__actions', e => e.scrollIntoView({block: 'center'})); await p.click('a[data-assistant="claude"]'); await p.waitForFunction(() => document.querySelector('.rv-ai-question__status').dataset.status === 'error');
await shot(p, '[data-rv-ai-question]', '04-escritorio-copia-fallida-alternativa-manual'); await p.close();
const mob = {width: 375, height: 812, deviceScaleFactor: 2, isMobile: true, hasTouch: true};
p = await page(mob, {mobile: true}); await shot(p, '[data-rv-ai-question]', '05-movil-375-debajo-del-hero', 330); await p.click('.rv-ai-question__summary'); await shot(p, '.rv-ai-question__panel', '06-movil-375-pregunta-desplegada', 140); await p.close();
p = await page({width: 320, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true}, {mobile: true}); await shot(p, '[data-rv-ai-question]', '07-movil-320', 200); await p.close();
p = await page({width: 640, height: 500, deviceScaleFactor: 2}); await shot(p, '[data-rv-ai-question]', '08-zoom-200-equivalente-640', 110); await p.close();
p = await page(desk, {js: false}); await p.click('.rv-ai-question__summary'); await shot(p, '[data-rv-ai-question]', '09-sin-javascript-desplegado'); await p.close();
await browser.close(); console.log('ok');
