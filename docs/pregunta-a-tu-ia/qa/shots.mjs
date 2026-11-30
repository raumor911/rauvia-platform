// Capturas de evidencia del bloque «Pregunta a tu IA».
// Uso: node docs/pregunta-a-tu-ia/qa/shots.mjs <repo> <carpeta-salida>   (servidor en 127.0.0.1:3300)
import {createRequire} from 'node:module';
const [repo, dir] = process.argv.slice(2);
const puppeteer = createRequire(`${repo}/package.json`)('puppeteer');
const B = 'http://127.0.0.1:3300', POST = '/recursos/cotizacion-cliente-no-avanza-que-revisar/';
const ANALYTICS = /googletagmanager\.com|google-analytics\.com|clarity\.ms|doubleclick\.net/;
const browser = await puppeteer.launch({headless: true});
await browser.defaultBrowserContext().overridePermissions(B, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
// Las pestañas de los asistentes se cierran: aquí solo interesan las capturas del bloque.
browser.on('targetcreated', async t => { if (t.type() === 'page' && t.opener()) { const p = await t.page(); await p?.close().catch(() => {}); } });
async function page(vp, {js = true, mobile = false, init} = {}) {
  const p = await browser.newPage(); await p.setViewport(vp); await p.setJavaScriptEnabled(js);
  if (mobile) await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  if (init) await p.evaluateOnNewDocument(init);
  await p.setRequestInterception(true); p.on('request', r => ANALYTICS.test(r.url()) ? r.abort() : r.continue());
  await p.goto(B + POST, {waitUntil: 'networkidle0'}); await p.waitForSelector('[data-rv-ai-question]'); return p;
}
// Muestra el final de la imagen hero y el bloque debajo, con el viewport real.
async function shot(p, name, above = 260) {
  await p.evaluate(o => { const c = document.querySelector('.rauvia-post-cover'); scrollTo(0, c.getBoundingClientRect().bottom + scrollY - o); }, above);
  await p.mouse.move(2, p.viewport().height - 2); await new Promise(r => setTimeout(r, 500));
  await p.screenshot({path: `${dir}/${name}.png`});
}
async function clickAndWait(p, id, kind) {
  await p.$eval('.rv-ai-question__actions', e => e.scrollIntoView({block: 'center'}));
  await p.click(`a[data-assistant="${id}"]`);
  await p.waitForFunction(k => document.querySelector('.rv-ai-question__status').dataset.status === k, {}, kind);
}
const desk = {width: 1280, height: 800};
let p = await page(desk); await shot(p, '01-escritorio-debajo-del-hero');
await clickAndWait(p, 'chatgpt', 'ok'); await shot(p, '02-escritorio-chatgpt-abre-con-la-pregunta');
await clickAndWait(p, 'gemini', 'ok'); await shot(p, '03-escritorio-gemini-copiada-sin-nota'); await p.close();
p = await page(desk, {init: () => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); document.execCommand = () => false; }});
await clickAndWait(p, 'gemini', 'error'); await shot(p, '04-escritorio-gemini-copia-fallida-manual', 200); await p.close();
p = await page({width: 375, height: 812, deviceScaleFactor: 2, isMobile: true, hasTouch: true}, {mobile: true}); await shot(p, '05-movil-375', 200); await p.close();
p = await page({width: 320, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true}, {mobile: true}); await shot(p, '06-movil-320', 120); await p.close();
p = await page({width: 640, height: 500, deviceScaleFactor: 2}); await shot(p, '07-zoom-200-equivalente-640', 120); await p.close();
p = await page(desk, {js: false}); await shot(p, '08-sin-javascript'); await p.close();
await browser.close(); console.log('ok');
