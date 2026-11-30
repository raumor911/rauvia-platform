# Hero del post: el marco se ajusta a la imagen

Solicitud de Raúl (2026-11-30): el recuadro del hero se veía descuidado y poco integrado a la página.
Estado: **rama de prueba, sin integrar ni desplegar.** Cambio solo de CSS; no toca WordPress ni producción.

- Rama: `feat/hero-post-integrado-20261130`, creada desde `main` (`c9a045d`), independiente de las ramas de «Pregunta a tu IA» y de la tabla de contenidos.
- Archivo modificado: `src/components/RauviaEditorial.css` (2 reglas).

## Causa

La imagen ocupaba el 100 % del ancho del contenedor (1160 px) con `object-fit: contain` y un tope de 600 px de alto. Como las imágenes no tienen esa proporción, quedaban franjas vacías a los lados dentro del recuadro, y se veían además dos radios de esquina distintos (22 px del marco y 10 px de la imagen).

Proporciones de los 32 posts (API de medios de WordPress): 28 son 16:9, 3 son 3:2 (posts 1, 11 y 15) y 1 es 1.87:1 (post 18). Con 16:9 sobraban unos 47 px por lado; con 3:2, unos 130 px por lado.

## Cambio

```css
.rauvia-post-page .rauvia-post-cover { width:fit-content; max-width:100%; margin:0 auto 44px; }
.rauvia-post-page .rauvia-post-cover img { display:block; width:auto; max-width:100%; height:auto; max-height:600px; object-fit:cover; border-radius:0; }
```

El marco mide lo mismo que la imagen, queda centrado, conserva el tope de 600 px de alto y las esquinas las recorta solo el marco. No se recorta la imagen: la caja tiene la proporción original (`object-fit: cover` solo evita una franja por redondeo).

## Resultados

QA con el servidor de producción compilado de la rama, solo en `127.0.0.1`, contra el WordPress vivo (`qa/check-all.mjs`, `resultado-qa.json`):

- 32 posts × 3 anchos (1920, 1024 y 375 px) = **96 comprobaciones, 0 fallos**: el marco coincide con la imagen, la proporción original se conserva, la altura no pasa de 600 px, queda centrado, sin desbordamiento horizontal y sin radio propio en la imagen.
- Tamaño del marco a 1920 px: 1067×600 (28 posts 16:9), 1124×600 (post 18) y 900×600 (posts 1, 11 y 15).
- A 1024 px el marco de las 16:9 es de 984×554 y a 375 px de 343 px de ancho: ocupa todo el ancho disponible, como antes.
- Capturas antes y después en `capturas/` (`antes-*` y `despues-*`, casos 16:9, 3:2 y 1.87:1 en 1920, 1280, 1024 y 375 px).
- `npm test`: 594 pasan y fallan las mismas 2 pruebas que ya fallaban en `main` (landing excluida y RAU-004 `/recursos`), más el TODO del Hero.
- La rama se fusiona sin conflictos con `feat/pregunta-a-tu-ia-blog-20261130` y `feat/tabla-contenidos-blog-20261130` (ninguna toca estas reglas).

## Límites y decisiones para Raúl

1. **El ancho del hero ya no es igual en todos los posts:** 1067 px en la mayoría, 1124 px en uno y 900 px en los tres de proporción 3:2. Cada hero es coherente consigo mismo. Si prefieres un ancho uniforme, la alternativa es recortar a 16:9, lo que corta cerca del 16 % de alto en esos tres posts. No lo apliqué porque modifica lo que muestra la imagen.
2. Solo se probó en Chromium. Falta Safari y Firefox; `width: fit-content` y `object-fit` son estándar y compatibles.
3. La imagen aún no declara `width` y `height` en el HTML, así que el marco toma su tamaño al cargar. Es igual que antes y la imagen ya se precarga; añadirlos requeriría un cambio en el componente.

## Reversión

Cerrar el PR y borrar solo esta rama, o revertir el commit.

## Reproducir

```bash
npm ci && npm run build
DB_HOST=db.invalid NODE_ENV=production PORT=3300 node dist/server.cjs
node docs/hero-post/qa/check-all.mjs "$PWD" 3300 /tmp/hero-qa.json
node docs/hero-post/qa/shots.mjs "$PWD" 3300 despues /tmp/capturas
```
