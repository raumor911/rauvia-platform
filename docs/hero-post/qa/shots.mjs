// Capturas del hero de los posts. Uso: node docs/hero-post/qa/shots.mjs <repo> <puerto> <prefijo> <carpeta>
import {createRequire} from 'node:module';
const [repo, port, prefix, dir] = process.argv.slice(2);
const puppeteer = createRequire(`${repo}/package.json`)('puppeteer');
const B = `http://127.0.0.1:${port}`;
const CASES = [
  ['16x9', '/recursos/cotizacion-cliente-no-avanza-que-revisar/'],
  ['3x2', '/recursos/la-diferencia-entre-informacion-y-comprension/'],
  ['1.87', '/recursos/la-ilusion-del-crecimiento-sin-capacidad/'],
];
const VIEWPORTS = [['1920', {width: 1920, height: 1000}], ['1280', {width: 1280, height: 800}], ['1024', {width: 1024, height: 768}], ['375', {width: 375, height: 812, isMobile: true, hasTouch: true, deviceScaleFactor: 2}]];
const browser = await puppeteer.launch({headless: true});
const out = [];
for (const [vname, vp] of VIEWPORTS) for (const [cname, path] of CASES) {
  if (vname !== '1920' && cname === '1.87') continue;
  const p = await browser.newPage(); await p.setViewport(vp);
  await p.setRequestInterception(true); p.on('request', r => /googletagmanager|clarity\.ms/.test(r.url()) ? r.abort() : r.continue());
  await p.goto(B + path, {waitUntil: 'networkidle0'});
  await p.waitForSelector('.rauvia-post-cover img');
  await p.evaluate(() => scrollTo(0, document.querySelector('.rauvia-post-cover').getBoundingClientRect().top + scrollY - 130));
  await p.mouse.move(2, vp.height - 2); await new Promise(r => setTimeout(r, 600));
  const m = await p.evaluate(() => { const c = document.querySelector('.rauvia-post-cover'), i = c.querySelector('img'), r = e => e.getBoundingClientRect();
    return {card: [Math.round(r(c).width), Math.round(r(c).height)], img: [Math.round(r(i).width), Math.round(r(i).height)], natural: [i.naturalWidth, i.naturalHeight],
      sideGap: Math.round(r(i).left - r(c).left), topGap: Math.round(r(i).top - r(c).top), scrollWidth: document.documentElement.scrollWidth, innerWidth}; });
  out.push({viewport: vname, post: cname, ...m});
  await p.screenshot({path: `${dir}/${prefix}-${vname}-${cname}.png`});
  await p.close();
}
await browser.close();
console.log(JSON.stringify(out));
