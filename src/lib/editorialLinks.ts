// Un enlace contextual por artículo hacia /seo-ai/. El contenido vive en WordPress; aquí solo se añade
// una frase al HTML ya normalizado (igual en SSR y en el navegador). Para retirarlo, quitar la entrada.
type ContextualLink = {beforeHeading: string; lead: string; path: string; label: string};

export const CONTEXTUAL_LINKS: Record<string, ContextualLink> = {
  'explicar-capacidad-tecnica-clientes': {
    beforeHeading: 'Qué hacer con la evidencia',
    lead: 'Para revisar además cómo pueden consultar esa descripción los buscadores y asistentes de IA, está el servicio de',
    path: '/seo-ai/proveedores-tecnicos/', label: 'SEO para IA para proveedores técnicos',
  },
  'empresa-tecnica-b2b-evidencia-proveedor-corporativo': {
    beforeHeading: 'El costo oculto',
    lead: 'La parte pública de esa información también puede revisarse de cara a buscadores y asistentes de IA con el servicio de',
    path: '/seo-ai/proveedores-tecnicos/', label: 'SEO para IA para proveedores técnicos',
  },
  'linea-base-antes-de-cambiar-sitio-comercial': {
    beforeHeading: 'Ejemplo hipotético',
    lead: 'Si tu línea base incluye lo que consultan buscadores y asistentes de IA sobre tu empresa, puedes ver la',
    path: '/seo-ai/auditoria/', label: 'Auditoría GEO: qué se revisa',
  },
};

/** Inserta la frase al final de la sección previa al encabezado; si el encabezado cambió, la deja al final. */
export function addContextualLink(slug: string, html: string) {
  const link = Object.hasOwn(CONTEXTUAL_LINKS, slug) ? CONTEXTUAL_LINKS[slug] : undefined;
  if (!link || html.includes(`href="${link.path}"`)) return html;
  const sentence = `<p>${link.lead} <a href="${link.path}">${link.label}</a>.</p>`;
  const heading = [...html.matchAll(/(?:<p[^>]*>\s*<a [^>]*><\/a>\s*<\/p>\s*)?<h2[^>]*>([^<]*)/g)]
    .find(match => match[1].trim().startsWith(link.beforeHeading));
  const at = heading?.index ?? html.length;
  return html.slice(0, at) + sentence + html.slice(at);
}

// Frase aparte al final de «Siguiente paso». Mismo criterio: el contenido sigue en WordPress y aquí solo se
// añade al HTML ya normalizado. Si el encabezado o su bloque cambian, no se añade nada.
type ClosingLink = {lead: string; path: string; label: string; tail: string};

export const CLOSING_LINKS: Record<string, ClosingLink> = {
  'web-medica-presentacion-o-contacto': {
    lead: 'Si todavía no tienes sitio, conoce el ',
    path: '/pagina-web-para-medicos/', label: 'diseño de una página web para tu consulta', tail: '.',
  },
};

export function addClosingLink(slug: string, html: string) {
  const link = Object.hasOwn(CLOSING_LINKS, slug) ? CLOSING_LINKS[slug] : undefined;
  if (!link || html.includes(`href="${link.path}"`)) return html;
  const heading = [...html.matchAll(/<h2[^>]*>\s*([^<]*)/g)].find(match => match[1].trim() === 'Siguiente paso');
  if (!heading || heading.index === undefined) return html;
  const close = html.indexOf('</div>', heading.index);
  if (close === -1) return html;
  const sentence = `<p>${link.lead}<a href="${link.path}">${link.label}</a>${link.tail}</p>\n`;
  return html.slice(0, close) + sentence + html.slice(close);
}
