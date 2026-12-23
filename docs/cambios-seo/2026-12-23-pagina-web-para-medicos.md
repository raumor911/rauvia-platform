# /pagina-web-para-medicos/ — cambio de textos (2026-12-23)

Referencia: RAUVIA/RAUVIAWEB/2026-12-23 — Cambios aprobados página web para médicos.md
Base: `main` en `c9bfdf9` (los textos «antes» coinciden con producción, comprobado el 2026-12-23).
Para regresar: `git revert` del commit de esta rama, o restaurar estos cuatro textos donde se indica.

| Elemento | Dónde vive | Antes | Después |
|---|---|---|---|
| Title | `src/seo/routeSeo.js`, ruta `/pagina-web-para-medicos`, `title` | Página web para médicos \| Presenta tu práctica \| RAUVIA | Diseño de páginas web para médicos \| RAUVIA |
| Meta description | `src/seo/routeSeo.js`, mismo bloque, `description` | Crea o actualiza tu página web para médicos. Presenta tu especialidad, trayectoria, ubicación y formas de contacto con claridad. | Diseño de páginas web para médicos: especialidad, consultorio y WhatsApp. Versión gratuita o personalizada desde $7,900 MXN + IVA. |
| H1 | `src/pages/PaginaWebMedicosPage.tsx` | Página web para médicos: `<span>`presenta tu práctica y facilita el contacto`</span>` | Diseño de páginas web para médicos `<span>`y consultorios`</span>` |
| Primer párrafo (`.hub-lead`) | `src/pages/PaginaWebMedicosPage.tsx` | Cuando alguien busca tu nombre o especialidad, necesita entender quién eres, dónde atiendes y cómo ponerse en contacto. RAUVIA crea o actualiza páginas para médicos con información profesional validada y una ruta clara para el siguiente paso. | Creamos páginas web para médicos en México con tu especialidad, consultorio, horarios y contacto por WhatsApp. Hay una versión gratuita en dominio RAUVIA y páginas personalizadas desde $7,900 MXN + IVA. |

El `<span>` del H1 conserva el acento dorado que la página ya tenía; el texto visible es exactamente el solicitado.

## Sin cambiar, a propósito (pendiente de decisión)
- `ogDescription` (y por tanto `twitter:description`) repite la description anterior.
- `ogTitle` / `twitter:title`: «Página web para médicos | RAUVIA».
- JSON-LD `WebPage.name`: repite el title anterior; `WebPage.description` y `Service.description` llevan otra descripción anterior.
