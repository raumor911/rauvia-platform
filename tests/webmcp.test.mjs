import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {ENTITIES} from '../src/config/entity.ts';

const html = fs.readFileSync('index.html', 'utf8');
const script = html.match(/<script data-webmcp>([\s\S]*?)<\/script>/)[1];
const run = (where, fetch = () => Promise.reject(new Error('sin red')), confirm = () => true) => {
  const tools = [], api = {registerTool: tool => tools.push(tool)};
  const context = {document: {}, navigator: {}, window: {location: {origin: 'https://rauvia.com.mx'}, confirm}, URL, fetch};
  if (where) context[where].modelContext = api;
  vm.runInNewContext(script, context);
  return tools;
};
const settle = () => new Promise(resolve => setImmediate(resolve));
const read = async tool => JSON.parse((await tool.execute()).content[0].text);

test('WebMCP en línea registra tres herramientas de solo lectura en document o navigator, y nada sin la API', () => {
  for (const where of ['document', 'navigator']) {
    const tools = run(where);
    assert.deepEqual(tools.map(t => t.name), ['get_organization', 'get_contact', 'list_pages'], where);
    assert.ok(tools.every(t => t.annotations.readOnlyHint && t.inputSchema.additionalProperties === false));
  }
  assert.equal(run(null).length, 0);
  assert.match(script, /document\.modelContext\.registerTool\(/);
});

test('WebMCP en línea entrega los mismos datos que src/config/entity.ts', async () => {
  const [organization, contact, pages] = run('document'), o = ENTITIES.organization;
  assert.deepEqual(await read(organization), {name: o.name, legalName: o.legalName, url: o.url, description: o.description, telephone: o.telephone, sameAs: o.sameAs, founder: ENTITIES.founder.name});
  assert.deepEqual(await read(contact), {whatsapp: o.contactPoint[0].url, telephone: o.telephone, privacyEmail: o.contactPoint[1].email});
  assert.equal((await read(pages)).length, 10);
});

test('el HTML construido incluye el registro WebMCP en línea', {skip: !fs.existsSync('dist/index.html')}, () => {
  for (const file of ['dist/index.html', 'dist/shell.html', 'dist/contacto-rauvia/index.html'])
    assert.equal(fs.readFileSync(file, 'utf8').split('<script data-webmcp>').length - 1, 1, file);
});

test('solicitar_contacto solo se registra si el servidor está disponible y no envía sin confirmación', async () => {
  const server = disponible => { const calls = []; return {calls, fetch: async (url, options) => { calls.push(options?.method || 'GET'); return {ok: true, json: async () => options ? {status: 'recibida'} : {disponible}}; }}; };
  const off = server(false), offTools = run('document', off.fetch); await settle();
  assert.equal(offTools.length, 3);
  for (const accepted of [false, true]) {
    const on = server(true), tools = run('document', on.fetch, () => accepted); await settle();
    assert.equal(tools[3].name, 'solicitar_contacto');
    const result = await tools[3].execute({nombre: 'Ana', email: 'ana@example.com', mensaje: 'Quiero información', acepta_privacidad: true});
    assert.equal(result.isError, !accepted);
    assert.deepEqual(on.calls, accepted ? ['GET', 'POST'] : ['GET']);
  }
});
