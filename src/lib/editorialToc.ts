// Tabla de contenidos del artículo, construida desde los encabezados reales del HTML editorial ya
// normalizado (normalizeEditorialHtml). Función pura: mismo resultado en SSR y en el navegador, para que
// las anclas existan en el HTML inicial y funcionen sin JavaScript. No modifica WordPress: solo añade o
// corrige atributos `id` en los encabezados elegibles del HTML que se renderiza.

export type TocItem = {id: string; text: string; level: 2 | 3};
export type TocMode = 'side' | 'top' | 'none';
export type TocReason = 'ok' | 'few-headings' | 'manual-toc';
export type EditorialToc = {html: string; items: TocItem[]; mode: TocMode; reason: TocReason};

const ID_PREFIX = 'rauvia-content-';
const VOID_TAGS = new Set(['br', 'hr', 'img']);
// Contenedores cuyos encabezados no forman parte del cuerpo de lectura: barra lateral, CTA, tarjetas,
// cabecera o intro del post (repiten el título), navegación y contenido plegado.
const EXCLUDED_TAGS = new Set(['aside', 'header', 'footer', 'nav', 'details', 'figure', 'table']);
const EXCLUDED_CLASSES = /\bre-(?:side|card|cta|intro)\b/;
const MANUAL_TOC_HEADING = /^(?:en esta (?:gu[ií]a|entrada)|[íi]ndice|contenidos?(?: del art[íi]culo)?)$/i;
const NAMED_ENTITIES: Record<string, string> = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '};

function decodeEntities(value: string) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

const textOf = (innerHtml: string) => decodeEntities(innerHtml.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
const attr = (attrs: string, name: string) => (attrs.match(new RegExp(`\\s${name}="([^"]*)"`)) || [])[1];

export function slugifyHeading(text: string) {
  const slug = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  return slug || 'seccion';
}

type Frame = {tag: string; cls: string; links?: number};
type Heading = {tag: 'h2' | 'h3'; openStart: number; openEnd: number; attrs: string; id?: string; text: string; excluded: boolean; formerH1: boolean};

// Índice escrito a mano dentro del texto: un rótulo en negritas seguido de una lista de anclas.
const INLINE_TOC = /<p[^>]*>\s*<strong>\s*(?:tabla de contenidos?|en esta (?:gu[ií]a|entrada)|[íi]ndice|contenidos?)\s*:?\s*<\/strong>\s*<\/p>\s*<ul[^>]*>(?:\s*<li[^>]*>\s*<a [^>]*href="#[^"]*"[^>]*>[^<]*<\/a>\s*<\/li>)+\s*<\/ul>/i;

// El índice en línea se sustituye por el automático (lateral), para no mostrar dos. Si no se puede generar
// el automático, el HTML queda como estaba. Las columnas laterales propias del post no se tocan.
export function buildEditorialToc(html: string): EditorialToc {
  if (INLINE_TOC.test(html)) {
    const replaced = analyzeEditorial(html.replace(INLINE_TOC, ''));
    if (replaced.mode !== 'none') return replaced;
  }
  return analyzeEditorial(html);
}

function analyzeEditorial(html: string): EditorialToc {
  const stack: Frame[] = [];
  const headings: Heading[] = [];
  const idCount = new Map<string, number>();
  const firstIdAt = new Map<string, number>();
  let open: Omit<Heading, 'text'> | null = null;
  let manualToc = false;

  const tagPattern = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g;
  let match: RegExpExecArray | null;
  while ((match = tagPattern.exec(html))) {
    const [whole, closing, rawTag, attrs] = match;
    const tag = rawTag.toLowerCase();
    if (closing) {
      if (open && open.tag === tag) {
        const text = textOf(html.slice(open.openEnd, match.index));
        headings.push({...open, text});
        if (MANUAL_TOC_HEADING.test(text)) manualToc = true;
        open = null;
      }
      while (stack.length) {
        const frame = stack.pop()!;
        if ((frame.tag === 'ul' || frame.tag === 'ol') && (frame.links || 0) >= 3) manualToc = true;
        if (frame.tag === tag) break;
      }
      continue;
    }
    const id = attr(attrs, 'id');
    if (id) { idCount.set(id, (idCount.get(id) || 0) + 1); if (!firstIdAt.has(id)) firstIdAt.set(id, match.index); }
    if (tag === 'a' && attr(attrs, 'href')?.startsWith('#' + ID_PREFIX)) {
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i].tag === 'ul' || stack[i].tag === 'ol') { stack[i].links = (stack[i].links || 0) + 1; break; }
    }
    if (VOID_TAGS.has(tag) || attrs.trim().endsWith('/')) continue;
    if (tag === 'h2' || tag === 'h3') {
      open = {tag, openStart: match.index, openEnd: match.index + whole.length, attrs, id,
        excluded: stack.some(f => EXCLUDED_TAGS.has(f.tag) || EXCLUDED_CLASSES.test(f.cls)),
        formerH1: attr(attrs, 'data-original-heading') === 'h1'};
    }
    stack.push({tag, cls: attr(attrs, 'class') || ''});
  }

  // H2 visibles del cuerpo; H3 solo cuando pertenecen a un H2 incluido.
  const eligible: Heading[] = [];
  let haveH2 = false;
  for (const heading of headings) {
    if (heading.excluded || heading.formerH1 || !heading.text) continue;
    if (heading.tag === 'h2') { haveH2 = true; eligible.push(heading); }
    else if (haveH2) eligible.push(heading);
  }
  const h2Count = eligible.filter(h => h.tag === 'h2').length;
  const hasSideLayout = /\sclass="[^"]*\bre-layout\b/.test(html);
  const reason: TocReason = manualToc ? 'manual-toc' : h2Count < 2 ? 'few-headings' : 'ok';
  if (reason !== 'ok') return {html, items: [], mode: 'none', reason};

  // IDs: se conserva el existente si es único; si falta o está repetido se genera uno estable y único.
  const used = new Set(idCount.keys());
  const items: TocItem[] = [];
  let output = '';
  let cursor = 0;
  for (const heading of eligible) {
    let id = heading.id;
    // Con un ID repetido, lo conserva el primer elemento del documento (al que ya apuntan los enlaces).
    const replaceDuplicate = id !== undefined && (idCount.get(id) || 0) > 1 && firstIdAt.get(id) !== heading.openStart;
    if (!id || replaceDuplicate) {
      const base = ID_PREFIX + slugifyHeading(heading.text);
      let candidate = base;
      for (let n = 2; used.has(candidate); n++) candidate = `${base}-${n}`;
      used.add(candidate);
      const newAttrs = id ? heading.attrs.replace(` id="${id}"`, ` id="${candidate}"`) : ` id="${candidate}"${heading.attrs}`;
      output += html.slice(cursor, heading.openStart) + `<${heading.tag}${newAttrs}>`;
      cursor = heading.openEnd;
      id = candidate;
    }
    items.push({id: id!, text: heading.text, level: heading.tag === 'h2' ? 2 : 3});
  }
  output += html.slice(cursor);
  return {html: output, items, mode: hasSideLayout ? 'top' : 'side', reason};
}
