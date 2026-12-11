# Guía de Implementación para Antigravity: Ficha Compartible, Open Graph y Copia en 1 Clic (LinkIt)

## Objetivo
Preparar **LinkIt** (*Global hot potato game. Pass the link before it dies!*) antes de difundirlo para que:
1. Cada enlace compartido genere una **vista previa enriquecida (Open Graph)** clara y confiable en **WhatsApp, Discord y X (Twitter)**.
2. El jugador cuente con una **ficha compartible** y un **botón de copia en un clic** sin fricción.

> **Regla de implementación para el agente:** No inventes rutas, variables ni métricas que no existan en el código actual. Antes de editar archivos, inspecciona el repositorio para confirmar el stack, el sistema de rutas y los datos reales disponibles por partida o cadena.

---

## Paso 1: Auditoría previa del repositorio (ejecutar primero)

Antes de escribir código, revisa el proyecto para responder estas tres preguntas:

1. **Stack y renderizado:** ¿El proyecto usa SSR/Edge (Next.js, Astro, Remix, backend propio en Node/Python/etc.) o es una SPA estática (Vite, React, HTML/JS puro)?
2. **Estructura de URLs:** ¿Existe una ruta por partida/cadena (por ejemplo `/play/:id` o `?chain=...`) o actualmente hay una sola URL global?
3. **Datos reales disponibles:** ¿Qué campos reales devuelve el estado/backend del juego? (Por ejemplo: tiempo restante o timestamp de expiración, cantidad de saltos/jugadores, récord actual, país o nombre de la cadena). Usa **solo** los campos que existan en el proyecto.

---

## Paso 2: Especificación técnica de Open Graph (WhatsApp, Discord y X)

Los bots de WhatsApp, Discord y X **no ejecutan JavaScript del lado del cliente**. Si las etiquetas `<meta>` se inyectan únicamente con React/JS en el navegador, la vista previa saldrá vacía o genérica.

### Cómo resolverlo según el stack detectado

| Tipo de proyecto detectado | Estrategia recomendada |
| :--- | :--- |
| **SSR / Meta-framework** (Next.js App Router, Remix, Astro, etc.) | Generar los `<meta>` en el servidor (`generateMetadata` en Next.js o equivalente) leyendo el ID de la URL. |
| **Backend propio** (Express, Fastify, Flask, Go, etc.) | Inyectar las etiquetas `<meta property="og:...">` directamente en el HTML servido antes de enviarlo al cliente. |
| **SPA estática** (Vite / React / HTML puro en Vercel, Netlify, Cloudflare) | Agregar un **Edge Middleware / Worker** que intercepte peticiones de crawlers (`WhatsApp`, `Discordbot`, `Twitterbot`, `facebookexternalhit`) y devuelva un HTML liviano con los `<meta>` dinámicos en `<head>`. |
| **URL única global (sin IDs por cadena)** | Definir etiquetas Open Graph estáticas bien optimizadas en el `index.html` principal. |

### Etiquetas `<head>` obligatorias

Incluye estas etiquetas usando siempre **URLs absolutas con `https://`** (nunca rutas relativas como `/og.png`):

```html
<!-- Open Graph básico (WhatsApp, Discord, Facebook, LinkedIn) -->
<meta property="og:type" content="website" />
<meta property="og:site_name" content="LinkIt" />
<meta property="og:url" content="https://[DOMINIO_REAL]/[RUTA_CANONICA]" />
<meta property="og:title" content="[TÍTULO_CON_GANCHO — máx. 60–70 caracteres]" />
<meta property="og:description" content="[DESCRIPCIÓN_DINÁMICA — máx. 155 caracteres]" />
<meta property="og:image" content="https://[DOMINIO_REAL]/og-image.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="[DESCRIPCIÓN_ACCESIBLE_DE_LA_IMAGEN]" />

<!-- X (Twitter) — lee los og:* como fallback si summary_large_image está presente -->
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="[TÍTULO_CON_GANCHO — máx. 70 caracteres]" />
<meta name="twitter:description" content="[DESCRIPCIÓN_DINÁMICA — máx. 155 caracteres]" />
<meta name="twitter:image" content="https://[DOMINIO_REAL]/og-image.jpg" />
```

### Reglas críticas de la imagen (`og:image`) y textos

- **Dimensiones universales:** `1200 × 630 px` (relación `1.91:1`). Funciona de forma consistente en WhatsApp, Discord y X (`summary_large_image`).
- **Peso máximo recomendado:** **menor a 300 KB** (WhatsApp en móvil omite imágenes pesadas por encima de ~300 KB). Usa **JPG** o **PNG** (evitar SVG, AVIF o GIF animado en `og:image`).
- **Zona segura de diseño:** Mantener texto, logos y elementos clave dentro del **80 % central** (`1080 × 600 px`) y usar tipografía grande (`>= 32 px`) para que siga siendo legible cuando Discord o WhatsApp reduzcan la tarjeta en móvil.
- **Límites de texto:**
  - `og:title`: **60–70 caracteres** máximo (evita cortes en X y móvil).
  - `og:description`: **155 caracteres** máximo para el mensaje principal (urgencia + dato real disponible de la cadena, por ejemplo: tiempo restante o récord).
- **Sin caché obsoleta ni bloqueos:** La imagen debe ser pública (sin auth, sin hotlink protection, sin `robots.txt` bloqueando crawlers). Si generas imágenes dinámicas por cadena, incluye un parámetro de versión o hash del estado si la imagen cambia con frecuencia, teniendo en cuenta que Discord y WhatsApp cachean agresivamente.

---

## Paso 3: Ficha compartible y botón de copia en 1 clic

Implementa un componente de **Ficha Compartible** visible al terminar un turno o al recibir la papa caliente, diseñado para maximizar la tasa de reenvío.

### Requisitos funcionales de la ficha

1. **Resumen visual copiable (estilo Wordle / artefacto social):**
   - Muestra en un bloque compacto los datos **reales** que existan en el juego (sin inventar métricas): por ejemplo, nombre del juego (`LinkIt`), estado/urgencia (tiempo restante si existe) o racha/récord si existe, más la URL lista para abrir.
2. **Botón principal: "Copiar link" en un clic:**
   - Copia al portapapeles mediante `navigator.clipboard.writeText(shareTextOrUrl)` (con fallback a `document.execCommand('copy')` si el contexto no soporta Clipboard API).
   - Feedback inmediato en el mismo botón durante ~2 segundos (cambio de texto/ícono a `"¡Copiado!"` / `"Copied!"` y estado accesible `aria-live="polite"`).
3. **Atajos directos por plataforma (opcional, sin fricción):**
   - **Web Share API en móvil:** Si `navigator.share` está disponible, ofrecer botón nativo para compartir directo a WhatsApp/Telegram/etc.
   - **Enlaces directos de respaldo:**
     - WhatsApp: `https://wa.me/?text=${encodeURIComponent(textoConUrl)}`
     - X: `https://twitter.com/intent/tweet?text=${encodeURIComponent(texto)}&url=${encodeURIComponent(url)}`
4. **Higiene de URLs:**
   - Asegúrate de que `og:url` use la URL canónica limpia (sin parámetros basura de tracking que fragmenten el conteo o rompan la caché).

---

## Paso 4: Checklist de verificación antes de difundir

Antes de dar por terminada la tarea, verifica cada punto:

- [ ] **Inspección sin JavaScript:** Ejecutar `curl -sL -A "WhatsApp/2.23" https://[TU_DOMINIO]/[RUTA]` y `curl -sL -A "Discordbot/2.0" ...` y confirmar que los `<meta property="og:...">` y `twitter:card` aparecen completos en el HTML devuelto por el servidor.
- [ ] **Accesibilidad de `og:image`:** Abrir la URL exacta de `og:image` en modo incógnito y confirmar código HTTP `200`, `Content-Type: image/jpeg` o `image/png`, dimensiones `1200×630` y peso `< 300 KB`.
- [ ] **Prueba en plataformas reales:**
  - Validar la URL en un chat privado de **WhatsApp** (móvil y desktop).
  - Pegar la URL en un canal de prueba de **Discord** (revisar recorte y título).
  - Validar la tarjeta grande en **X** o con herramientas de depuración Open Graph (como Meta Sharing Debugger / OpenGraphDebug).
- [ ] **Prueba del botón de copia:** Probar en desktop y navegador móvil (iOS Safari y Android Chrome) que el clic copia el texto/link completo y muestra confirmación visual clara.
