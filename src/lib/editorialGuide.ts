// Aplica a las entradas los componentes de la guía /recursos/seo-para-ia/ (clases .seoai-*).
// Solo añade clases y atributos al HTML ya normalizado: no cambia texto, enlaces, ids ni el orden.
// Función pura, igual en SSR y en el navegador; vale para entradas actuales y futuras.

const addClass = (tag: string, name: string) => /\sclass="/.test(tag)
  ? tag.replace(/(\sclass=")([^"]*)"/, (_m, start, value) => `${start}${value ? value + ' ' : ''}${name}"`)
  : tag.replace(/>$/, ` class="${name}">`);

const hasClass = (tag: string, name: string) => new RegExp(`\\sclass="(?:[^"]* )?${name}(?: [^"]*)?"`).test(tag);
const plain = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().replace(/"/g, '&quot;');

// Tablas con encabezado en <thead> y sin celdas combinadas: se ven como la guía y, en celular, cada fila es una ficha.
// El resto conserva el desplazamiento horizontal.
function guideTable(table: string) {
  if (/\s(?:col|row)span="(?!1")/.test(table)) return table;
  const head = table.match(/<thead\b[\s\S]*?<\/thead>/)?.[0];
  if (!head) return table;
  const labels = [...head.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map(m => plain(m[1]));
  if (labels.length < 2) return table;
  const body = table.slice(table.indexOf('</thead>') + 8).replace(/<tr\b[^>]*>[\s\S]*?<\/tr>/g, row => {
    let column = 0;
    return row.replace(/<(td|th)\b[^>]*>/g, (cell, tag) => {
      const label = labels[column++] || '';
      const named = cell.replace(/^<(td|th)/, `<$1 data-label="${label}"`);
      return tag === 'th' ? addClass(named, 'seoai-rowhead') : named;
    });
  });
  return addClass(table.slice(0, table.indexOf('>') + 1), 'seoai-table') + table.slice(table.indexOf('>') + 1, table.indexOf('</thead>') + 8) + body;
}

export function applyGuideStyle(html: string) {
  return html
    .replace(/<table\b[\s\S]*?<\/table>/g, guideTable)
    .replace(/<(h2|details|ol|div)\b[^>]*>/g, (tag, name) => {
      if (name === 'h2') return addClass(tag, 'seoai-h2');
      if (name === 'details') return addClass(tag, 'seoai-details');
      if (name === 'ol') return hasClass(tag, 're-steps') || hasClass(tag, 're-translation') ? addClass(tag, 'seoai-steps') : tag;
      if (hasClass(tag, 're-node')) return addClass(tag, 'seoai-card');
      if (hasClass(tag, 're-cta')) return addClass(tag, 'seoai-cta');
      return tag;
    });
}
