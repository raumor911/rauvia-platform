# Prueba «Pregunta a tu IA» en el blog — evidencia de rama y QA

Especificación: `RAUVIA/2026-11-30 — Especificación técnica — prueba Pregunta a tu IA en blog v0.1.md` (bóveda).
Estado: **rama de prueba, sin integrar ni desplegar.** No se editó WordPress ni producción.

- Rama: `feat/pregunta-a-tu-ia-blog-20261130`
- Commit base: `c9a045d4e44069beb6670c7ecc490529de848637` (`main` al crear la rama)
- QA ejecutada: 2026-11-30, 18:18–18:30 UTC; repetida tras el cambio de diseño (bloque compacto debajo del hero) el mismo día.

## 1. Gate previo: superficie verificada

| Pregunta (§3) | Evidencia | Resultado |
|---|---|---|
| ¿Qué sirve las URLs del blog? | `rauvia.com.mx` responde `x-powered-by: Express`, `platform: hostinger`; `/recursos/{slug}/` lo resuelve `server.ts` con `renderArticleHtml` → `src/components/PostArticle.tsx`. El HTML de producción carga `GTM-N6PVQJQ3` y la misma estructura `rauvia-post-page`. | Frontend público = este repositorio (`raumor911/rauvia-platform`), rama `main`. |
| Flujo de despliegue | `DESPLIEGUE-HOSTINGER-V77.md`: ZIP a Hostinger, `npm install` → `postinstall` → build completo, entrada `dist/server.cjs`. | Manual vía Hostinger; no se tocó. |
| Versión en producción | Producción no carga Microsoft Clarity (`zkeotom9d1`), que sí está en `main` (`c9a045d`). | Producción corre un commit anterior a `main`. |
| Fuente de datos | `https://blog.rauvia.com.mx/wp-json/wp/v2` (WordPress headless). Solo `status=publish`. | Inventario tomado de ahí. |
| Scripts en `content` | El renderizador sanitiza el HTML de WordPress (`RauviaEditorial`, `sanitize-html`); la prueba existente `seo-html.test.mjs` confirma que `<script>` se elimina. Ningún post actual contiene `<script>`. | No se usa el contenido de WordPress para el bloque. |
| Analítica y consentimiento | GTM y Clarity cargan sin consentimiento previo. El `trackEvent` propio envía `visitor_id`/`session_id` persistentes (localStorage) a `/api/events` (MySQL). | **Sin medición en esta fase** (§7): medir con la instrumentación existente añadiría identificadores individuales. |
| Staging | `docs/llmo-phase-2-foundation-validation.md`: «Staging domains: No detectados». No existe un staging alojado. | Se usó un entorno protegido local (ver §3). |

## 2. Inventario base

`inventario-base-2026-11-30.json` — corte `2026-11-30T18:18:37Z`, **32 posts** (`X-WP-Total: 32`), todos `publish`/`post`; WordPress expone 0 páginas públicas. Cada URL canónica `https://rauvia.com.mx/recursos/{slug}/` respondió `200` en producción con canonical propia. La allowlist por ID está en `src/config/aiQuestionInventory.ts`.

Contexto suficiente: todos los posts tienen entre ~440 y ~1,860 palabras; no se propone excluir ninguno. Observación para decisión editorial: existen dos posts con slugs casi iguales (`prospectos-no-avanzan-demanda-seguimiento-decision`, ID 39, y `…-2`, ID 42); ambos son públicos y llevan el bloque.

## 3. Implementación

- **Diseño (pedido por Raúl el 2026-11-30, a partir de una imagen de referencia):** título «Resume esta publicación de blog con:» y tres botones con contorno y logo (ChatGPT, Claude, Gemini), colocados **debajo de la imagen hero**. Debajo, un desplegable «Ver o editar la pregunta que se copiará» contiene la explicación, el aviso de privacidad, el campo opcional (`maxlength=1000`) y el prompt completo en un área de solo lectura que se actualiza al escribir. Estado de copia con `role="status" aria-live="polite"`.
- `src/components/AskYourAI.tsx` + `AskYourAI.css` (prefijo `rv-ai-question`) y `src/components/AssistantIcons.tsx` (logos en SVG incrustados, sin dependencias).
- `src/lib/aiQuestion.ts`: construcción del prompt (texto de §6, URL canónica sin parámetros, marcador si el campo está vacío), destinos oficiales y elegibilidad por ID.
- `src/components/PostArticle.tsx`: el bloque se inserta entre la imagen hero y el contenido editorial, solo si el ID está en la allowlist (los 32 posts tienen imagen hero). No cambia el title, H1, canonical, meta, JSON-LD, contenido ni CTA.

### Desviaciones de la especificación que Raúl debe confirmar
1. **El prompt queda en un desplegable cerrado**, no visible de entrada (§5.1 y §6 piden prompt visible y nota de privacidad antes de las acciones). Está a un clic, funciona sin JavaScript y se abre solo si falla la copia.
2. **El título dice «Resume esta publicación»**, pero el prompt aprobado pide analizar la situación del lector a la luz de la entrada; no pide un resumen. Hay que ajustar uno de los dos (la redacción la revisan Nadia y Santiago).
3. **Gemini sustituye a Grok** respecto a la imagen de referencia, por la decisión de Raúl del 2026-11-28.
4. **Logos de marca:** Claude y Gemini vienen de Simple Icons (CC0). El de OpenAI se tomó de `simple-icons@15.0.0` porque la v16 lo retiró; conviene que Santiago revise el uso de las tres marcas.
- Copia: `navigator.clipboard.writeText()` dentro del clic; el enlace navega sin esperar. Si la API falta o se rechaza: mensaje de error y el prompt queda enfocado y seleccionado para copiarlo a mano.
- Enlaces: `target="_blank" rel="noopener noreferrer"`, sin `window.open()` ni parámetros.
- Privacidad: el texto vive solo en el estado de React; no hay fetch, beacons, cookies ni almacenamiento. El bloque lleva `data-clarity-mask="true"` para que Clarity no grabe el texto si se graba la sesión.
- Sin dependencias nuevas ni scripts de terceros.

## 4. Entorno de prueba

No hay staging alojado y crear uno implicaría desplegar. Por eso se usó el **servidor de producción compilado de esta rama** (`dist/server.cjs`, `NODE_ENV=production`), leyendo el WordPress vivo en solo lectura. El servidor quedó forzado a escuchar solo en `127.0.0.1` (`qa/loopback-only.cjs`). Se comprobó que desde la IP LAN la conexión se rechaza. No está en ningún sitemap público ni accesible desde fuera. En paralelo corrió el servidor de `main` (`c9a045d`) para comparar.

## 5. Resultados

### Automática (CI) — `tests/ai-question-block.test.mjs`, 71/71
Servidor de producción contra un WordPress simulado con los 32 IDs y un post publicado fuera del inventario:
bloque exactamente una vez en los 32 posts, prompt con su canonical, tres enlaces correctos, debajo de la imagen hero y antes del CTA, un solo H1 y canonical; 0 bloques en el post fuera de inventario, en todas las rutas públicas, en `/recursos/`, en `/recursos/seo-para-ia/` y en 404; allowlist = inventario registrado.

### HTTP contra WordPress vivo — `resultado-http-qa.json`
| Comprobación | Resultado |
|---|---|
| Posts del inventario con bloque exactamente 1 vez | 32/32 |
| Prompt con la URL canónica correcta | 32/32 |
| `<head>` idéntico a `main` (title, canonical, meta, JSON-LD) | 32/32 |
| HTML idéntico a `main` al retirar el bloque | 32/32 |
| Otras rutas revisadas (rutas públicas + sitemap + control) con bloque | 0 de 35 |

### Navegador — `resultado-navegador-qa.json`, capturas en `capturas/`
Chromium 156 headless (Puppeteer):
- Copia exitosa en los tres asistentes: portapapeles = prompt visible completo, mensaje correcto por asistente.
- Destinos: `https://chatgpt.com/`, `https://gemini.google.com/` (redirige a `/app`), `https://claude.ai/`; `window.opener === null` en las tres pestañas. ChatGPT y Claude mostraron la verificación anti-bot «Un momento…» en headless.
- Copia rechazada y API ausente: el enlace igual abre la pestaña, aparece el mensaje de alternativa manual, el desplegable se abre y el prompt queda enfocado y seleccionado.
- El desplegable empieza cerrado; el bloque queda después de la imagen hero y antes del CTA.
- Acentos, «comillas», emoji, saltos de línea y `<b>` se conservan como texto.
- Privacidad: 183 peticiones inspeccionadas (URL y cuerpo), **0 contienen el texto escrito**; consola y localStorage/sessionStorage/cookies tampoco. GTM y Clarity se bloquearon durante la QA para no contaminar la analítica de producción.
- Teclado: orden ChatGPT → Claude → Gemini → desplegable → campo → prompt; foco visible de 3 px; Enter abre y copia.
- Árbol de accesibilidad: región y encabezado con nombre, enlaces «Copiar la pregunta y abrir X, en una pestaña nueva» (contienen el texto visible), región `status`, campos etiquetados.
- Contraste medido sobre el fondo efectivo: entre 6.98:1 y 14.85:1 en todos los textos (AA).
- 375 px, 320 px y 640 px (equivale a zoom 200 % sobre 1280 px): sin desbordamiento horizontal; botones de 48 px de alto, apilados en móvil.
- `prefers-reduced-motion`: transición 0s.
- Sin JavaScript: el bloque se ve, el desplegable abre de forma nativa con el prompt base, los enlaces funcionan y el artículo está completo.

### Suite completa (`npm test`)
664 pasan, 3 fallan, 1 TODO. En `main` sin este cambio fallan los mismos 2 con hashes idénticos («Excluded landing… `/sitio-web-comercial-para-pymes/`» y «RAU-004 … `/recursos`»), más el mismo TODO «Hero: aprobación visual». El tercero (`resources-performance-app`, umbral de 250 ms) falló bajo carga y pasó 3/3 en aislado.

## 6. Límites y pendientes

- **No hay staging alojado.** La prueba se hizo en un entorno local protegido. Si Raúl requiere una URL de staging, hay que crearla (por ejemplo, un subdominio en Hostinger con acceso protegido), y eso es un despliegue que necesita su autorización.
- **Cobertura de navegadores:** solo Chromium headless. Faltan Safari iOS/macOS, Chrome Android, Firefox y VoiceOver real; requieren dispositivos o una sesión manual.
- **No se verificó qué hace cada asistente con el prompt** (si lee la URL, qué responde). Necesita sesiones con cuenta y está fuera de lo que puede observar el sitio.
- **Sin analítica** por la razón del §1. Medir requiere decidir un esquema agregado sin `visitor_id` y con consentimiento.
- Revisión de copy por Nadia y de claims por Santiago: pendiente.

## 7. Hallazgos previos ajenos a este cambio (no se modificaron)

1. `server/db.ts` usa por defecto el host MySQL de producción (`srv1999.hstgr.io`), incluso con `DB_HOST=localhost`. Cualquier servidor local intenta escribir `page_view` en esa base. En esta QA fue rechazado (sin credenciales) y después se usó `DB_HOST=db.invalid`.
2. El sitemap de producción no incluye los posts 104 (`sitio-web-seo-local-medicos`) y 107 (`consultorio-medicos-especialidades-ubicaciones`).

## 8. Reversión

Si no se integra: cerrar el PR y borrar solo la rama `feat/pregunta-a-tu-ia-blog-20261130`. Si ya estuviera integrado: revertir el commit, o vaciar `AI_QUESTION_INVENTORY` para retirar el bloque de todos los posts sin tocar su contenido. No hay reglas de medición que retirar.

## 9. Reproducir

```bash
npm ci && npm run build
node --import tsx --test tests/ai-question-block.test.mjs
# QA con WordPress vivo (servidor de la rama en 127.0.0.1:3300 y de main en :3301):
DB_HOST=db.invalid NODE_ENV=production PORT=3300 node --require ./docs/pregunta-a-tu-ia/qa/loopback-only.cjs dist/server.cjs
node --import tsx docs/pregunta-a-tu-ia/qa/http-qa.mjs "$PWD" /tmp/http-qa.json
node docs/pregunta-a-tu-ia/qa/browser-qa.mjs "$PWD" /tmp/capturas /tmp/browser-qa.json
```
