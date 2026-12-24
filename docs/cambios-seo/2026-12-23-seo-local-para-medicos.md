# /seo-local-para-medicos/ — cambio de textos (2026-12-23)

Referencia: RAUVIA/RAUVIAWEB/2026-12-23 — Cambios aprobados SEO local para médicos
Base: `main` en `c9bfdf9` (los textos «antes» coinciden con producción, comprobado el 2026-12-23).
Para regresar: `git revert` del commit de esta rama, o restaurar estos textos donde se indica.

## Cuatro elementos
| Elemento | Dónde vive | Antes | Después |
|---|---|---|---|
| Title | `src/seo/routeSeo.js`, ruta `/seo-local-para-medicos`, `title` | SEO local para médicos \| Revisa tu presencia local \| RAUVIA | SEO local para médicos: haz que te encuentren \| RAUVIA |
| Meta description | mismo bloque, `description` | SEO local para médicos y consultorios. Revisa si tu especialidad, ubicación y contacto coinciden entre tu sitio y tus perfiles públicos. | Revisamos cómo aparece tu consultorio, te recomendamos mejoras y, si las apruebas, las aplicamos en tu sitio y perfil de Google. |
| H1 | `src/pages/SeoLocalMedicosPage.tsx` | SEO local para médicos: `<span>`aclara quién eres, dónde atiendes y cómo contactarte`</span>` | SEO local para médicos: `<span>`ayuda a que tus pacientes te encuentren`</span>` |
| Primer párrafo (`.esp-lead`) | `src/pages/SeoLocalMedicosPage.tsx` | ¿Tu sitio dice una ubicación y tu perfil local muestra otra? ¿Un paciente encuentra tu nombre, pero no entiende qué especialidad atiendes o cómo solicitar una cita? RAUVIA revisa cómo está presentada tu práctica y ayuda a definir qué debe aclararse en tus activos digitales. | Cuando un paciente busca un médico cerca, ¿apareces tú? Y si apareces, ¿entiende qué atiendes y cómo llegar? El SEO local trabaja esas dos cosas. Revisamos cómo se presenta tu sitio y te decimos qué conviene mejorar primero. Si lo apruebas, hacemos los cambios, trabajamos tu perfil de Google y damos seguimiento a tus posiciones, según el alcance que acordemos. |

El `<span>` del H1 conserva el acento dorado que la página ya tenía.

## Textos repetidos, alineados
| Campo | Antes | Después |
|---|---|---|
| `og:title` y `twitter:title` (`ogTitle`) | SEO local para médicos \| RAUVIA | el title nuevo |
| `og:description` y `twitter:description` (`ogDescription`) | la description anterior | la description nueva |
| JSON-LD `WebPage.name` | SEO local para médicos \| Revisa tu presencia local \| RAUVIA | el title nuevo |
| JSON-LD `WebPage.description` | Revisa cómo se relacionan tu especialidad, ubicación, sitio y contacto. SEO local para médicos, especialistas y consultorios, con alcance definido según los activos de tu práctica. | la description nueva |
| JSON-LD `Service.description` | el mismo texto anterior | la description nueva |

Sin cambios: URL, canonical, precios, FAQ, `Service.name`, diseño, enlaces y demás campos.

## Ajustes por contradicción (aprobados después)
| Dónde | Antes | Después |
|---|---|---|
| Componente «Perfiles externos» (`SeoLocalMedicosPage.tsx`) | Maps, directorios y perfiles solo cuando se identifiquen, autoricen y describan en el alcance. La revisión no significa que RAUVIA edite, gestione o sincronice esas plataformas. | Maps, directorios y perfiles, cuando se identifiquen, autoricen y describan en el alcance. Con tu autorización, RAUVIA trabaja tu perfil de Google según lo acordado. |
| FAQ «¿Esto incluye editar Google Maps?», respuesta (página y JSON-LD FAQPage, `routeSeo.js`) | La revisión de un perfil puede incluirse si se identifica y acuerda en el alcance. RAUVIA no debe prometer acceso, edición ni administración del perfil sin autorización y capacidad confirmadas. | Sí, si lo apruebas y acordamos el alcance. Trabajamos tu perfil de Google con tu autorización; no accedemos a él sin ella. |
