import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeEditorialHtml} from '../src/lib/editorial.ts';
import {applyGuideStyle} from '../src/lib/editorialGuide.ts';

const source = '<article class="rv-article"><h2>Uno</h2><div class="table-wrap"><table><thead><tr><th>Dato</th><th>Uso</th></tr></thead><tbody><tr><th>A</th><td><a href="/x/">B</a></td></tr></tbody></table></div><ol class="translation-steps"><li>Paso</li></ol><details><summary>P</summary><p>R</p></details><div class="cta"><a href="/y/">Ir</a></div></article>';

test('estilo de guía: añade componentes sin cambiar texto ni enlaces', () => {
  const base = normalizeEditorialHtml(source), styled = applyGuideStyle(base);
  const text = html => html.replace(/<[^>]*>/g, '');
  assert.equal(text(styled), text(base));
  assert.deepEqual(styled.match(/href="[^"]*"/g), base.match(/href="[^"]*"/g));
  for (const name of ['seoai-h2', 'seoai-table', 'seoai-steps', 'seoai-details', 'seoai-cta']) assert.ok(styled.includes(name), name);
  assert.ok(styled.includes('data-label="Uso"'));
});

test('tablas sin encabezado o con celdas combinadas se quedan como estaban', () => {
  for (const table of ['<table><tbody><tr><td>a</td></tr></tbody></table>', '<table><thead><tr><th colspan="2">a</th></tr></thead><tbody></tbody></table>'])
    assert.equal(applyGuideStyle(table), table);
});
