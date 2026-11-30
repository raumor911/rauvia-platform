# Tabla de contenidos del blog: evidencia de rama y QA

Especificación: `RAUVIA/2026-11-30 — Especificación técnica — tabla de contenidos a la derecha en blog v0.1.md` (bóveda).
Estado: **rama de prueba, sin integrar ni desplegar.** No se editó WordPress ni producción.

- Inicio autorizado por Raúl el 2026-11-30, tras aprobar «Pregunta a tu IA».
- Rama: `feat/tabla-contenidos-blog-20261130`, separada de la de IA.
- Commit base: `40655fa8400233372d2b2f5baa8d7265453179cb`, la rama aprobada de «Pregunta a tu IA», que aún no está integrada en `main`. El PR debe apuntar a `feat/pregunta-a-tu-ia-blog-20261130` hasta que esa rama se integre; después se reorienta a `main`.

## 1. Superficie verificada

| Punto (§3) | Evidencia |
|---|---|
| Repositorio y componente | El mismo frontend verificado en la fase anterior (Express en Hostinger, este repo). `/recursos/{slug}/` → `renderArticleHtml` → `PostArticle` → `RauviaEditorial`. |
| Contenido | El HTML de WordPress pasa por `normalizeEditorialHtml` (`src/lib/editorial.ts`): sanitiza, conserva los `id` con prefijo `rauvia-content-` y reescribe los `#…` internos con ese prefijo. Es pura y se ejecuta igual en SSR y en el navegador. No existe `.rv-article`; el contenedor real es `.rauvia-editorial-v2`. |
| Header fijo | `nav.fixed`, `h-16` (64 px) y `md:h-20` (80 px). Medido: borde inferior a 66 px en móvil y 82 px en escritorio. |
| Breakpoints | CSS editorial: 1000 y 600 px. Tailwind `xl` (1280 px) ya existente; se usa para la columna lateral. No se añadió ningún breakpoint nuevo. |
| Índices existentes | **Posts 39 y 42** traen en WordPress un índice manual «En esta guía» en su columna lateral (`aside.re-side`, 5 enlaces). **`/recursos/seo-para-ia/`** no es un post de WordPress: es una página estática del repo (`SeoParaIaGuiaPage.tsx`) con su propio `<nav aria-label="En esta guía">` lateral fijo. |
| Columnas laterales propias | 11 posts (1, 11, 15, 18, 22, 25, 28, 31, 34, 39, 42) usan `.re-layout`: el artículo ocupa el ancho completo con su propia columna derecha (240–290 px, «Idea central» + CTA). |
| CSS sin JavaScript | Hallazgo previo: el HTML del servidor para los artículos solo enlaza `index.css`. El CSS del post (editorial, bloque de IA e índice) llega con el JavaScript. Ocurre igual en la rama base. |

## 2. Inventario base

`inventario-base-2026-11-30.json`, corte `2026-11-30T19:16:24Z`: **32 posts** (`X-WP-Total: 32`), todos `publish`/`post`. WordPress expone 0 páginas públicas.

| Resultado | Posts | IDs |
|---|---|---|
| Índice a la derecha (≥1280 px), plegable arriba en pantallas angostas | 21 | 107, 104, 101, 98, 95, 92, 89, 86, 83, 80, 77, 74, 110, 71, 68, 64, 61, 55, 52, 49, 45 |
| Índice plegable arriba en todos los anchos (el post ya tiene columna lateral propia) | 8 | 34, 31, 28, 25, 22, 18, 15, 11 |
| Sin índice nuevo: se reutiliza el manual «En esta guía» | 2 | 42, 39 |
| Sin índice: menos de dos H2 elegibles | 1 | 1 (abre con tres H3 y sus H2 están en la columna lateral/CTA) |

En total: 29 índices, 344 enlaces y 95 H3 en el corpus.

## 3. Decisiones de implementación

- **Construcción** (`src/lib/editorialToc.ts`, pura): recorre el HTML normalizado. Incluye H2 visibles y H3 que pertenecen a un H2 incluido. Excluye encabezados dentro de `aside`, `header`, `footer`, `nav`, `details`, `figure`, `table` y de las clases `re-side`, `re-card`, `re-cta` y `re-intro`. Excluye también los antiguos H1 (`data-original-heading="h1"`, que repiten el título, como en los posts 22 y 52) y los encabezados vacíos. El texto del enlace es el texto visible del encabezado.
- **Anclas:** se conserva el `id` existente si es único. Si falta, o si está repetido y ese encabezado no es su primer portador, se genera `rauvia-content-<slug>` con sufijos deterministas `-2`, `-3`… sin colisionar con ningún `id` del documento. Se calculan en SSR, así que existen en el HTML inicial.
- **Un solo índice por página:** si el contenido trae un índice manual (encabezado «En esta guía/entrada», «Índice»… o una lista con 3 o más enlaces internos), no se añade otro. La guía `/recursos/seo-para-ia/` queda intacta: no pasa por `PostArticle` y conserva su único índice.
- **Layout:**
  - **21 posts sin columna propia:** desde 1280 px, rejilla `artículo | índice (232 px)`. El ancho de lectura se mantiene en 860 px, igual que en la base.
  - **8 posts con columna propia:** índice plegable arriba en todos los anchos. Una tercera columna aplastaría el texto (§3, supuesto de diseño).
  - **Orden de lectura:** hero → «Pregunta a tu IA» → índice → artículo → CTA. El bloque de IA solo cambió de contenedor; su contenido y comportamiento siguen iguales.
- **Interacción** (`ArticleToc.tsx`):
  - **Estructura:** un `<nav aria-label="Contenido del artículo">` con `<details>`/`<summary>` nativos y enlaces reales `href="#id"`.
  - **Columna lateral:** siempre abierta, fija a 104 px, con altura máxima de pantalla y desplazamiento propio. El título «En esta entrada» sale del orden de tabulación.
  - **Modo plegable:** al elegir una sección se cierra antes de saltar, para que el destino no se desplace.
  - **Sección activa:** `aria-current="location"`, con borde dorado, color y negrita. Se calcula con `IntersectionObserver` y un listener pasivo de scroll, sin mover el foco ni crear entradas de historial al desplazarse.
  - **Desplazamiento suave:** solo con `prefers-reduced-motion: no-preference`.
- **Margen bajo el header:** `scroll-margin-top` de 80 px en móvil y 96 px desde 768 px, en `src/index.css` (global), para que también aplique sin JavaScript.
- Sin dependencias, llamadas externas ni analítica. No cambia el contenido de WordPress, el title, el H1, la canonical, las metas, el JSON-LD, el sitemap, el CTA ni el bloque «Pregunta a tu IA».

## 4. Entorno de prueba

Igual que en la fase anterior: servidor de producción compilado de la rama (`dist/server.cjs`) escuchando solo en `127.0.0.1:3300`, con `DB_HOST=db.invalid`, contra el WordPress vivo en solo lectura. En paralelo, la rama base (`40655fa`) en `127.0.0.1:3301` para comparar. No existe un staging alojado.

## 5. Resultados

### Automática: `tests/article-toc.test.mjs`, 42/42
Casos límite de la función pura:
- anclas estables y únicas, contenido intacto salvo `id` y resultado determinista;
- IDs repetidos y colisiones;
- exclusiones de barra lateral, CTA, tarjetas, intro, cabecera, plegables, vacíos, H1 original y H3 huérfanos;
- menos de dos H2, índice manual y columna lateral propia.

Render del servidor contra un WordPress simulado:
- un solo índice y enlaces a encabezados únicos;
- convivencia y orden con el bloque de IA;
- modo plegable arriba, reutilización del índice manual y post sin índice;
- `/recursos/seo-para-ia/` con un solo índice;
- 0 índices en todas las rutas públicas, `/recursos/` y 404.

### HTTP contra WordPress vivo: `resultado-http-qa.json`
| Comprobación | Resultado |
|---|---|
| Índice renderizado como se esperaba (modo, cantidad, enlaces en orden) | 32/32 |
| Enlaces con destino existente, único, dentro del artículo y antes del CTA | 32/32 posts, 344 enlaces |
| Páginas con IDs repetidos | 0 |
| Bloque «Pregunta a tu IA» exactamente una vez | 32/32 |
| `<head>` idéntico a la rama base | 32/32 |
| Texto editorial idéntico a la rama base | 32/32 |
| HTML idéntico a la base al quitar el índice, sus envoltorios y los `id` | 32/32 |
| Rutas fuera de los posts con índice (rutas públicas + sitemap + control) | 0 de 34 |
| `/recursos/seo-para-ia/` | 0 índices nuevos, 1 manual |

### Navegador: `resultado-navegador-qa.json`, capturas en `capturas/`
Chromium 156 headless:
- **Escritorio 1440 y 1280:**
  - Columna derecha y ancho de párrafo de 860 px, igual que en la base. Sin desbordamiento.
  - Al hacer clic, el encabezado queda a 96 px (header en 82 px), se actualizan `#ancla` e historial y el botón Atrás vuelve al fragmento anterior.
  - Al desplazarse a mano se marca exactamente una sección activa. La columna queda fija a 104 px y, al final, no invade el CTA ni el footer; se marca la última sección.
- **Límite de 1279 px:** índice plegable arriba.
- **Post largo** (17 entradas con 4 H3): la columna se desplaza internamente.
- **Post con columna propia:** índice plegable arriba; ancho de párrafo de 800 px, igual que en la base.
- **Tableta 1024, móvil 375 y 320, apaisado 812 y zoom 200 % (640 px):** plegable arriba y cerrado. El ancho de párrafo es idéntico al de la base y no hay desbordamiento. Resumen de 48 px y enlaces de 44 px. Al elegir una sección el índice se cierra y el destino queda bajo el header (96 px en tableta, 80 px en móvil).
- **Teclado:**
  - En móvil, Enter abre el resumen, los enlaces siguen en orden y Enter navega.
  - En escritorio, tras el bloque de IA se pasa directo a los enlaces. Foco visible de 3 px.
- **Accesibilidad:** el árbol expone `navigation «Contenido del artículo»` › disclosure «En esta entrada» (expandido) › enlaces. Contraste entre 7.24:1 y 14.85:1.
- **Movimiento:** `scroll-behavior` es `smooth` por defecto y `auto` con movimiento reducido.
- **Sin JavaScript:** el índice y sus 14 anclas existen, `<details>` abre de forma nativa y el clic salta al encabezado a 96 px. Sin estilos propios del índice, porque su CSS llega con el JavaScript (ver §1).
- **Carga con `#ancla`:** el encabezado queda a 96 px y aparece marcado como activo.
- **Post 39:** sin índice nuevo; los 5 enlaces del manual tienen destino. **Post 1:** sin índice.
- **Consola:** 0 errores propios. Hay errores que también aparecen en la rama base: 429 del limitador de `/api/events` por cargas repetidas y CORS de la consulta de `GeoContext` a `ipapi.co`.

### Suite completa (`npm test`)
707 pasan, 2 fallan y 1 TODO. Son los mismos 2 fallos que ya existían en `main`, con hashes idénticos (landing excluida y RAU-004 `/recursos`), más el TODO del Hero.

## 6. Límites y decisiones para Raúl

1. **VoiceOver no se probó con un lector real.** Se verificó el árbol de accesibilidad y el teclado en Chromium. Faltan Safari/VoiceOver, Firefox y dispositivos reales.
2. ~~Posts con columna lateral propia (8)~~: **confirmado por Raúl el 2026-11-30.** Los posts 11, 15, 18, 22, 25, 28, 31 y 34 son entradas antiguas (agosto–septiembre de 2026) con la estructura anterior de dos columnas. El índice va arriba, plegado.
3. **Índice manual de 39 y 42:** se reutiliza tal cual. Cubre 5 de sus 10 secciones y, por debajo de 1000 px, aparece al final del artículo, porque su columna se apila. Adaptarlo exigiría reordenar el HTML de WordPress o un tratamiento especial.
4. **Estado inicial en móvil:** plegado (§12, decisión 3). El umbral de dos H2 deja fuera solo al post 1.
5. **Sin JavaScript, el índice no tiene estilos** (hallazgo previo de carga de CSS). Corregirlo implica enlazar el CSS del post en el `<head>` del artículo, un cambio más amplio fuera de alcance.
6. En escritorio, el `<summary>` de la columna lateral sigue expuesto como disclosure «expandido» aunque no se pliega. Es inofensivo, pero se puede pulir.
7. Hallazgo ajeno: la navegación principal del sitio es un `<nav>` sin nombre accesible.

## 7. Reversión

Si no se integra: cerrar el PR y borrar solo `feat/tabla-contenidos-blog-20261130`. Si ya estuviera integrado: revertir el commit. El contenido de WordPress no se toca, así que no hay nada que restaurar allí.

## 8. Reproducir

```bash
npm ci && npm run build
node --import tsx --test tests/article-toc.test.mjs
# Rama en 127.0.0.1:3300 y base (40655fa) en :3301:
DB_HOST=db.invalid NODE_ENV=production PORT=3300 node --require ./docs/pregunta-a-tu-ia/qa/loopback-only.cjs dist/server.cjs
node --import tsx docs/tabla-contenidos/qa/http-qa.mjs "$PWD" /tmp/inventario.json /tmp/http-qa.json
node docs/tabla-contenidos/qa/browser-qa.mjs "$PWD" /tmp/capturas /tmp/browser-qa.json
```
