# /pagina-web-para-medicos/ — cambio de textos (2026-12-23)

Referencia: RAUVIA/RAUVIAWEB/2026-12-23 — Cambios aprobados página web para médicos.md
Base: `main` en `c9bfdf9` (los textos «antes» coinciden con producción, comprobado el 2026-12-23).
Para regresar: `git revert` del commit de esta rama, o restaurar estos cuatro textos donde se indica.

| Elemento | Dónde vive | Antes | Después |
|---|---|---|---|
| Title | `src/seo/routeSeo.js`, ruta `/pagina-web-para-medicos`, `title` | Página web para médicos \| Presenta tu práctica \| RAUVIA | Diseño de páginas web para médicos \| RAUVIA |
| Meta description | `src/seo/routeSeo.js`, mismo bloque, `description` | Crea o actualiza tu página web para médicos. Presenta tu especialidad, trayectoria, ubicación y formas de contacto con claridad. | Diseño de páginas web para médicos: especialidad, consultorio y WhatsApp. Versión gratuita o personalizada desde $7,900 MXN + IVA. |
| H1 | `src/pages/PaginaWebMedicosPage.tsx` | Página web para médicos: `<span>`presenta tu práctica y facilita el contacto`</span>` | Diseño de páginas web para médicos `<span>`y consultorios`</span>` |
| Primer párrafo (`.hub-lead`) | `src/pages/PaginaWebMedicosPage.tsx` | Cuando alguien busca tu nombre o especialidad, necesita entender quién eres, dónde atiendes y cómo ponerse en contacto. RAUVIA crea o actualiza páginas para médicos con información profesional validada y una ruta clara para el siguiente paso. | Antes de pedirte una cita, tus pacientes quieren saber si puedes ayudarlos. Diseñamos tu página para que entiendan qué atiendes, qué servicios ofreces y dónde encontrarte. Puedes empezar gratis, con la versión básica en dominio RAUVIA, o tener una personalizada desde $7,900 MXN + IVA. |

El primer párrafo se actualizó el mismo día (la primera propuesta decía: «Creamos páginas web para médicos en México con tu especialidad, consultorio, horarios y contacto por WhatsApp. Hay una versión gratuita en dominio RAUVIA y páginas personalizadas desde $7,900 MXN + IVA.»).

El `<span>` del H1 conserva el acento dorado que la página ya tenía; el texto visible es exactamente el solicitado.

## Textos repetidos, alineados con los nuevos (aprobado el mismo día)
| Campo | Antes | Después |
|---|---|---|
| `og:title` y `twitter:title` (`ogTitle` en `routeSeo.js`) | Página web para médicos \| RAUVIA | Diseño de páginas web para médicos \| RAUVIA |
| `og:description` y `twitter:description` (`ogDescription`) | Crea o actualiza tu página web para médicos. Presenta tu especialidad, trayectoria, ubicación y formas de contacto con claridad. | el mismo texto de la meta description nueva |
| JSON-LD `WebPage.name` | Página web para médicos \| Presenta tu práctica \| RAUVIA | Diseño de páginas web para médicos \| RAUVIA |
| JSON-LD `WebPage.description` y `Service.description` | Crea o actualiza tu página web para médicos. Presenta tu especialidad, ubicación y contacto, o revisa la ruta para mejorar el posicionamiento de un sitio existente. | el mismo texto de la meta description nueva |

Sin cambios: precios, ofertas, FAQ, `Service.name`, migas de pan y demás campos.
Los archivos de conocimiento para IA se regeneran solos con el title nuevo (9 valores, todos del nodo de esta página).
