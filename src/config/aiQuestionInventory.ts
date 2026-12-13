// Allowlist de la prueba «Pregunta a tu IA» en el blog.
// Inventario base: todos los posts públicos de WordPress al crear la rama (2026-11-30T18:18:37.093Z, 32 posts).
// Fuente y conciliación con producción: docs/pregunta-a-tu-ia/inventario-base-2026-11-30.json.
// La elegibilidad es por ID de WordPress: los posts publicados después quedan fuera hasta nueva autorización.
// Para revertir la prueba, vaciar esta lista o retirar el componente de PostArticle.
export const AI_QUESTION_INVENTORY_CAPTURED_AT = "2026-11-30T18:18:37.093Z";

export const AI_QUESTION_INVENTORY: ReadonlyArray<{id: number; slug: string}> = [
  {id: 107, slug: "consultorio-medicos-especialidades-ubicaciones"},
  {id: 104, slug: "sitio-web-seo-local-medicos"},
  {id: 101, slug: "informacion-pagina-medico-centralizar"},
  {id: 98, slug: "contacto-medico-agenda-whatsapp"},
  {id: 95, slug: "web-consultor-experiencia-confianza"},
  {id: 92, slug: "arquitectura-operativa-pyme"},
  {id: 89, slug: "web-especialista-informacion-confianza"},
  {id: 86, slug: "sitio-b2b-comunicar-capacidad"},
  {id: 83, slug: "prioridades-pyme-que-resolver-primero"},
  {id: 80, slug: "medicos-directorios-redes-presencia-propia"},
  {id: 77, slug: "explicar-capacidad-tecnica-clientes"},
  {id: 74, slug: "dependencia-dueno-orden-operativo"},
  {id: 110, slug: "que-es-aethryon-sistema-analisis"},
  {id: 71, slug: "empresa-tecnica-b2b-evidencia-proveedor-corporativo"},
  {id: 68, slug: "tapacidad-tecnica-que-necesita-entender-comprador-b2b"},
  {id: 64, slug: "experiencia-firma-evidencia-comercial"},
  {id: 61, slug: "nueva-web-o-claridad-ofe"},
  {id: 55, slug: "procesos-o-automatizacion-que-resolver-primero"},
  {id: 52, slug: "la-empresa-tiene-procesos-pero-sigue-dependiendo-del-dueno"},
  {id: 49, slug: "cotizacion-cliente-no-avanza-que-revisar"},
  {id: 45, slug: "que-revisar-antes-implementar-crm"},
  {id: 42, slug: "prospectos-no-avanzan-demanda-seguimiento-decision-2"},
  {id: 34, slug: "que-es-frente-comercial-no-es-pagina-web"},
  {id: 31, slug: "cuando-experiencia-se-comunica-como-catalogo"},
  {id: 28, slug: "brecha-capacidad-real-percepcion-mercado"},
  {id: 39, slug: "prospectos-no-avanzan-demanda-seguimiento-decision"},
  {id: 25, slug: "cuando-whatsapp-carga-con-todo-el-proceso-comercial"},
  {id: 22, slug: "por-que-pyme-pierde-oportunidades-clientes-interesados"},
  {id: 18, slug: "la-ilusion-del-crecimiento-sin-capacidad"},
  {id: 15, slug: "la-diferencia-entre-informacion-y-comprension"},
  {id: 11, slug: "que-debe-existir-antes-de-un-crm"},
  {id: 1, slug: "cuando-una-empresa-deja-de-avanzar"},
];

// Entradas posteriores al inventario base, autorizadas por Raúl el 2026-12-13.
export const AI_QUESTION_ADDITIONS: ReadonlyArray<{id: number; slug: string}> = [
  {id: 133, slug: "referencia-comercial-para-compartir-internamente"},
  {id: 139, slug: "presentar-dos-servicios-en-un-sitio-sin-confundir"},
  {id: 141, slug: "horarios-temporales-consultorio-vacaciones"},
  {id: 143, slug: "elegir-primer-servicio-para-publicar-en-tu-sitio"},
  {id: 145, slug: "linea-base-antes-de-cambiar-sitio-comercial"},
];
