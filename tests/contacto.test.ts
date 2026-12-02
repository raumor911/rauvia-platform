import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createContactApi, configuredSinks, LIMIT_PER_IP, LIMIT_GLOBAL, type Sink} from '../server/contact/handler';

const valid = {nombre: 'Ana Prueba', email: 'ana@example.com', mensaje: 'Quiero información del servicio.', acepta_privacidad: true};
async function serve(options: Parameters<typeof createContactApi>[0]) {
  const app = express(); app.use(express.json());
  const api = createContactApi(options); app.get('/api/contacto', api.status); app.post('/api/contacto', api.submit);
  const server = app.listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r));
  const url = `http://127.0.0.1:${(server.address() as any).port}/api/contacto`;
  return {url, close: () => server.close(), post: (body: unknown, headers: Record<string, string> = {}) =>
    fetch(url, {method: 'POST', headers: {'content-type': 'application/json', ...headers}, body: JSON.stringify(body)})};
}
const memory = (name: Sink['name'] = 'correo', fails = false) => {
  const received: unknown[] = [];
  return {received, sink: {name, deliver: async (r: unknown) => { if (fails) throw new Error('caído'); received.push(r); }} as Sink};
};

test('apagado o sin destinos: no disponible y 503 con vía alterna', async () => {
  for (const options of [{enabled: false, sinks: [memory().sink]}, {enabled: true, sinks: []}]) {
    const s = await serve(options);
    assert.deepEqual(await (await fetch(s.url)).json(), {disponible: false});
    const r = await s.post(valid); assert.equal(r.status, 503); assert.match((await r.json()).error, /wa\.me/);
    s.close();
  }
  assert.equal(configuredSinks({}).length, 0);
});

test('solicitud válida: 201 y entrega saneada', async () => {
  const m = memory(), s = await serve({enabled: true, sinks: [m.sink]});
  const r = await s.post({...valid, nombre: ' Ana\r\nBcc: x@y.com ', extra: 'ignorado'});
  assert.equal(r.status, 201); assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.deepEqual(m.received, [{nombre: 'Ana Bcc: x@y.com', email: valid.email, mensaje: valid.mensaje}]);
  s.close();
});

test('rechaza datos inválidos, sin consentimiento, otro origen y otro tipo de contenido', async () => {
  const m = memory(), s = await serve({enabled: true, sinks: [m.sink]});
  const bad = [{...valid, email: 'a@b'}, {...valid, nombre: 'A'}, {...valid, mensaje: 'x'.repeat(2001)}, {...valid, acepta_privacidad: 'true'}];
  for (const [i, body] of bad.entries()) assert.equal((await s.post(body, {'x-forwarded-for': '10.0.0.' + i})).status, 400);
  assert.equal((await s.post(valid, {origin: 'https://otro.example'})).status, 403);
  assert.equal((await fetch(s.url, {method: 'POST', body: 'nombre=Ana'})).status, 415);
  assert.equal(m.received.length, 0);
  s.close();
});

test('límite por IP y límite global', async () => {
  const s = await serve({enabled: true, sinks: [memory().sink]});
  for (let i = 0; i < LIMIT_PER_IP; i++) assert.equal((await s.post(valid, {'x-forwarded-for': '1.1.1.1'})).status, 201);
  assert.equal((await s.post(valid, {'x-forwarded-for': '1.1.1.1'})).status, 429);
  for (let i = LIMIT_PER_IP; i < LIMIT_GLOBAL; i++) assert.equal((await s.post(valid, {'x-forwarded-for': '2.0.0.' + i})).status, 201);
  assert.equal((await s.post(valid, {'x-forwarded-for': '3.3.3.3'})).status, 429);
  s.close();
});

test('basta un destino que funcione; si fallan todos, 502', async () => {
  const ok = memory('base'), s = await serve({enabled: true, sinks: [memory('correo', true).sink, ok.sink]});
  assert.equal((await s.post(valid)).status, 201); assert.equal(ok.received.length, 1); s.close();
  const t = await serve({enabled: true, sinks: [memory('correo', true).sink]});
  assert.equal((await t.post(valid)).status, 502); t.close();
});
