# Política de Robots.txt

- **Ubicación:** `public/robots.txt`
- **Reglas:**
  - `Allow: /` y `Allow: /blog/` para todos los bots importantes.
  - `Disallow: /blog/wp-admin/` y `/blog/wp-login.php` para ocultar administración.
  - `Allow: /blog/wp-admin/admin-ajax.php` (requerido por funcionalidades AJAX de WP).
- **Bots explícitamente permitidos:**
  - Googlebot
  - Bingbot
  - OAI-SearchBot
  - ChatGPT-User
  - Entrenamiento del corpus (`ai-train=yes`, autorizado por Raúl el 2026-12-02): GPTBot, Google-Extended, ClaudeBot
  - Búsqueda en vivo: Claude-SearchBot, PerplexityBot, Google-CloudVertexBot
  - Solicitudes de una persona usuaria: Claude-User, Perplexity-User, Google-NotebookLM
- **Content-Signal:** `ai-train=no` en todos los grupos, incluido `*`, salvo los tres de entrenamiento.
- Se referencia `https://rauvia.com.mx/sitemap.xml`.
