# LinkIt — ¡Pasá el eslabón antes de que se apague!

**LinkIt** es un juego social global de *papa caliente* en tiempo real: recibís eslabones brillantes con una cuenta regresiva y tenés que pasarlos a amigos o jugadores aleatorios alrededor del mundo antes de que el reloj llegue a cero. Cada salto suma distancia real en kilómetros, países visitados en el mapa mundial y puntos para tu perfil y tus cadenas.

---

## Características principales

- **Modo Dual (Demo local + Supabase en vivo):** funciona al instante sin configuración externa usando un repositorio local persistido en `localStorage` (`src/lib/data/demoRepository.ts`), o en modo multijugador en tiempo real conectando PostgreSQL, Supabase Auth, Realtime y `pg_cron` (`src/lib/data/supabaseRepository.ts`).
- **Bilingüe completo (ES / EN):** diccionarios completos en [`src/i18n/es.ts`](src/i18n/es.ts) y [`src/i18n/en.ts`](src/i18n/en.ts) con selector inmediato desde el perfil.
- **Diseño Táctil Pastel (*Stitch Design System*):** lienzo *Warm Cream* (`#FDF8F5`), acentos en coral (`#FF7E67`), menta (`#68C3A3`) y amarillo manteca (`#FFD166`), alertas de urgencia en terracota (`#E65C4F`) cuando resta menos del 20% de vida, tipografías **Boogaloo**, **Capriola** y **Space Mono**, botones 3D táctiles, efectos de sonido WebAudio (`src/lib/audio.ts`) y vibración háptica (`src/lib/native.ts`).
- **Mapa mundial interactivo:** proyección global con `d3-geo`, `topojson-client` y `world-atlas`, arcos animados con colores equipables y filtros entre todas las cadenas activas y tus cadenas.
- **Mejoras tácticas (Add-ons):**
  - **Extensión de Vida:** suma horas al reloj actual y carga horas extra para el próximo pase.
  - **Escudo Boomerang:** si el receptor deja morir el eslabón, rebota automáticamente de vuelta a tus manos sin romper la cadena.
- **Rankings por alcance y categoría:**
  - Alcances: **Global**, **Mi País** y **Amigos**.
  - Categorías: **Más Largas**, **Trotamundos** (en *Mi País* funciona como **Trotamundos Nacional**, rankeando por ciudades distintas visitadas dentro del país) y **Top Jugadores**.
- **Social, tienda cosmética y compartición viral:** círculo de amigos con rachas diarias y toques (*Nudge*), notificaciones, tienda de *skins* de eslabón e hilos del mapa con monedas virtuales (sin compras con dinero real en el MVP) y tarjetas compartibles Open Graph generadas por SSR.

---

## Estructura del proyecto

| Ruta | Descripción |
| :--- | :--- |
| `src/app/` | Páginas Next.js App Router (`/`, `/friends`, `/leaderboard`, `/profile`, `/chain/[code]`, `/claim/[code]`) y endpoint SSR `/api/og`. |
| `src/components/` | UI táctil pastel, mapa mundial (`PastelWorldMap`), bandeja de eslabones (`LinkTrayModal`), selector de amigos y modal viral (`ShareCardModal`). |
| `src/config/gameConfig.ts` | Fuente centralizada en TypeScript de todas las reglas de balance, pesos, duraciones, costos, recompensas y cosméticos. |
| `src/context/GameContext.tsx` | Estado global, sincronización de reloj, suscripciones de Supabase Realtime y manejo de audio/háptica. |
| `src/lib/data/` | Implementaciones duales: `demoRepository.ts` (Demo local) y `supabaseRepository.ts` (RPCs PostgreSQL). |
| `src/lib/native.ts` | Puente Capacitor para háptica, barra de estado (`#FDF8F5`) y hoja nativa de compartir. |
| `src/lib/og.ts` y `src/lib/serverData.ts` | Helpers SSR para metadatos dinámicos Open Graph y consulta en servidor de cadenas. |
| `supabase/` | Migraciones SQL (`001`–`003`), `seed.sql` y guía técnica del backend (`supabase/README.md`). |
| `capacitor.config.ts` | Configuración de Capacitor 8 (`com.linkit.game`), soporte `CAPACITOR_SERVER_URL` y `StatusBar`. |
| `android/` e `ios/` | Proyectos nativos de Capacitor listos para compilar en Android Studio y Xcode. |

---

## Cómo ejecutar localmente

### Requisitos previos

- **Node.js 22+** y **npm** (o compatible con Next.js 15 / React 19).

### 1. Instalar dependencias y preparar variables

```bash
npm install
cp .env.example .env.local
```

Con `.env.local` vacío (o con `NEXT_PUBLIC_DEMO_MODE=true`), la aplicación arranca automáticamente en **Modo Demo** lista para probar todas las pantallas, pases, mejoras, tienda y rankings.

### 2. Comandos disponibles

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia el servidor de desarrollo en `http://localhost:3000`. |
| `npm run build` | Compila la aplicación Next.js en modo SSR (necesario para `/chain/[code]`, `/claim/[code]` y `/api/og`). |
| `npm run start` | Inicia el servidor de producción SSR a partir de `.next/`. |
| `npm test` | Ejecuta la suite de pruebas unitarias con Vitest (`vitest run`). |
| `npm run lint` | Ejecuta ESLint (`next lint`), excluyendo `.next/`, `out/`, `android/` e `ios/`. |
| `npm run typecheck` | Verifica los tipos de TypeScript (`tsc --noEmit`). |
| `npm run mobile:add:android` | Agrega la plataforma nativa Android (`npx cap add android`). |
| `npm run mobile:add:ios` | Agrega la plataforma nativa iOS (`npx cap add ios`). |
| `npm run mobile:sync` | Sincroniza configuración web y plugins con `android/` e `ios/` (`npx cap sync`). |
| `npm run mobile:android` | Sincroniza y abre el proyecto en Android Studio. |
| `npm run mobile:ios` | Sincroniza y abre el proyecto en Xcode (requiere macOS). |

### Variables de entorno (`.env.local`)

```env
# URL pública HTTPS usada para etiquetas Open Graph, links compartidos y /claim/[code]
NEXT_PUBLIC_APP_URL=https://tu-dominio.com
NEXT_PUBLIC_SITE_URL=https://tu-dominio.com

# Credenciales de Supabase (dejalas vacías para jugar en Modo Demo local)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# Clave opcional de servidor (NUNCA exponer al cliente ni subir a Git)
SUPABASE_SERVICE_ROLE_KEY=

# En "true" fuerza el Modo Demo local incluso si hay claves de Supabase cargadas
NEXT_PUBLIC_DEMO_MODE=false
```

---

## Cómo conectar Supabase

Toda la arquitectura de base de datos es autoritativa en servidor mediante funciones `SECURITY DEFINER`, bloqueo por fila (`FOR UPDATE`), RLS estricto, Realtime y `pg_cron`.

### 1. Ejecutar las migraciones SQL

#### Opción A: Desde el Dashboard de Supabase (SQL Editor)

1. Creá un proyecto nuevo en [Supabase](https://supabase.com/dashboard).
2. Antes de correr la migración `003`, entrá a **Database → Extensions** y habilitá **`pg_cron`** (y **`pgcrypto`** si no estuviera activa).
3. Abrí **SQL Editor** y ejecutá los archivos **en este orden estricto**:
   1. `supabase/migrations/001_initial_schema.sql` — Enums, tabla singleton `public.game_config`, catálogo `cosmetics_catalog`, tablas principales (`users`, `links`, `link_passes`, `friendships`, `chain_cheers`, `link_claims`, `notifications`), índices y `haversine_km()`.
   2. `supabase/migrations/002_rpcs_and_game_logic.sql` — Trigger `handle_new_user`, generador de códigos, selector ponderado de material y todos los RPCs del juego, amigos, tienda y leaderboards.
   3. `supabase/migrations/003_rls_realtime_cron.sql` — Políticas RLS, permisos por columna, permisos de RPCs, publicación de Realtime y tareas `pg_cron`.
   4. *(Opcional)* `supabase/seed.sql` — Inserta 12 jugadores globales y 8 cadenas iniciales (`#LNK-8492`, `#LNK-3041`, `#LNK-9104`, `#LNK-7721`, etc.) para probar el mapa y los rankings con datos poblados.

#### Opción B: Con Supabase CLI

```bash
# Stack local
supabase start
supabase db reset

# O contra un proyecto remoto vinculado
supabase link --project-ref TU_PROJECT_REF
supabase db push
```

### 2. Configurar `.env.local`

Copiá **Project URL** y **anon public key** desde **Project Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://TU_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=TU_ANON_PUBLIC_KEY
NEXT_PUBLIC_DEMO_MODE=false
```

### 3. Proveedores de Autenticación (*Authentication → Providers*)

- **Email (Magic Link / OTP):** habilitado por defecto.
- **Google OAuth:** cargá tu *Client ID* y *Client Secret* en Supabase y agregá `https://TU_DOMINIO/auth/callback` (y `http://localhost:3000/auth/callback` en desarrollo) en **URL Configuration → Redirect URLs**.
- **Invitados (*Anonymous Sign-Ins*, opcional):** activá *Allow anonymous sign-ins* para permitir jugar como invitado con sesión persistente en PostgreSQL.

### 4. Supabase Realtime

La migración `003_rls_realtime_cron.sql` agrega automáticamente a la publicación `supabase_realtime` las tablas:
- `public.links`
- `public.link_passes`
- `public.users`
- `public.friendships`
- `public.notifications`

En el cliente, `src/context/GameContext.tsx` abre un canal `postgres_changes` por usuario para refrescar la bandeja, el mapa, las notificaciones y los puntajes al instante cuando otro jugador te pasa un eslabón o te manda un toque.

### 5. Tareas programadas (`pg_cron`)

Si `pg_cron` está habilitado, la migración `003` registra dos tareas automáticas:
- `linkit-expire-links` (`* * * * *`) → ejecuta `SELECT public.expire_links();` cada minuto (aplica penalidades o rebota eslabones con escudo Boomerang).
- `linkit-spawn-hourly-links` (`0 * * * *`) → ejecuta `SELECT public.spawn_hourly_links();` cada hora (genera nuevos eslabones respetando el tope en mano).

Podés verificar que estén activas desde **SQL Editor**:

```sql
SELECT jobid, jobname, schedule, command, active
FROM cron.job
ORDER BY jobid;

SELECT *
FROM cron.job_run_details
ORDER BY start_time DESC
LIMIT 20;
```

> **Nota:** Si tu entorno o plan no tiene `pg_cron`, los clientes autenticados ejecutan de manera segura los RPCs `expire_links()` y `claim_hourly_spawn()`, ambos protegidos por marcas de tiempo y topes en el servidor.

---

## Cómo ajustar cualquier variable de balance del juego

LinkIt fue diseñado para que puedas ajustar la economía, los tiempos, las probabilidades y los premios **sin reescribir la lógica del juego**. Tenés dos puntos sincronizados según el modo en el que estés corriendo:

1. **Modo Demo, tests y textos de UI (`src/config/gameConfig.ts`):**
   - Contiene el objeto `DEFAULT_GAME_CONFIG`, el helper `getGameConfig(overrides?)` y los catálogos `LINK_SKINS` y `THREAD_COLORS`.
   - También define las etiquetas visibles de costos y horas en los botones y el umbral visual `lowTimeThresholdRatio`.
2. **Modo Supabase en vivo (`public.game_config WHERE id = 1`):**
   - **Todos** los RPCs y cron jobs de PostgreSQL leen los parámetros numéricos en caliente desde la fila singleton `id = 1` de `public.game_config`.
   - Podés editarla directamente en **Supabase Studio → Table Editor → `game_config`** o por SQL y los cambios se aplican en el próximo pase, spawn, expiración, aliento (*cheer*) o toque (*nudge*) sin redeployar SQL.

> **Recomendación:** Cuando cambies un valor en `public.game_config` en producción (especialmente `life_extension_hours`, `life_extension_cost`, `boomerang_cost`, `boomerang_return_hours` o `low_time_threshold_ratio`), actualizá también `src/config/gameConfig.ts` para que los textos de los botones y las alertas visuales del cliente coincidan exactamente con el servidor.

### Referencia completa de parámetros de balance

| Parámetro en `src/config/gameConfig.ts` | Columna en `public.game_config` | Por defecto | Qué controla |
| :--- | :--- | :---: | :--- |
| `initialCoins` | `initial_coins` | `50` | Monedas iniciales de cada jugador nuevo. |
| `points.passContactNew` | `pts_pass_contact_new` | `5` | Puntos por pasar a un amigo nuevo en la cadena (o reclamo por invitación). |
| `points.passRandomNew` | `pts_pass_random_new` | `2` | Puntos por pasar a un jugador aleatorio nuevo en la cadena. |
| `points.passRepeat` | `pts_pass_repeat` | `1` | Puntos por pasar a alguien que ya tuvo esa cadena. |
| `points.expireHolderPenalty` | `pts_expire_holder` | `-5` | Penalidad al portador actual si el eslabón muere en sus manos. |
| `points.expirePreviousHolderPenalty` | `pts_expire_prev_holder` | `-2` | Penalidad por "mal pase" a quien envió el eslabón que expiró. |
| `points.cheerChain` | `pts_cheer` | `1` | Puntos por alentar (*cheer*) una cadena activa (máx. 1/día UTC por cadena). |
| `coins.passContactNew` | `coins_pass_contact_new` | `5` | Monedas ganadas en pase a contacto nuevo / invitación. |
| `coins.passRandomNew` | `coins_pass_random_new` | `3` | Monedas ganadas en pase a jugador random nuevo. |
| `coins.passRepeat` | `coins_pass_repeat` | `1` | Monedas ganadas en pase repetido. |
| `materials.wood.durationHours` / `spawnWeight` | `hours_wood` / `weight_wood` | `1h` / `40` | Duración base y peso de aparición para Madera. |
| `materials.iron.durationHours` / `spawnWeight` | `hours_iron` / `weight_iron` | `4h` / `30` | Duración base y peso de aparición para Hierro. |
| `materials.platinum.durationHours` / `spawnWeight` | `hours_platinum` / `weight_platinum` | `6h` / `15` | Duración base y peso de aparición para Platino. |
| `materials.gold.durationHours` / `spawnWeight` | `hours_gold` / `weight_gold` | `12h` / `10` | Duración base y peso de aparición para Oro. |
| `materials.diamond.durationHours` / `spawnWeight` | `hours_diamond` / `weight_diamond` | `24h` / `5` | Duración base y peso de aparición para Diamante. |
| `spawn.intervalMinutes` | `spawn_interval_minutes` | `60` | Minutos entre spawns automáticos periódicos. |
| `spawn.maxHeldFromSpawn` | `max_held_from_spawn` | `5` | Máximo de eslabones acumulados en mano antes de pausar el spawn. |
| `addons.lifeExtensionHours` | `life_extension_hours` | `2` | Horas extra añadidas al reloj actual y al próximo pase. |
| `addons.lifeExtensionCostCoins` | `life_extension_cost` | `10` | Costo en monedas de **Extensión de Vida**. |
| `addons.boomerangCostCoins` | `boomerang_cost` | `25` | Costo en monedas de **Escudo Boomerang**. |
| `addons.boomerangReturnHours` | `boomerang_return_hours` | `1` | Horas de vida al rebotar el eslabón por Boomerang. |
| `lowTimeThresholdRatio` | `low_time_threshold_ratio` | `0.20` | Fracción (`0.20` = 20%) debajo de la cual se activa el modo urgente. |
| `nudgeCooldownHours` | `nudge_cooldown_hours` | `4` | Horas mínimas entre toques (*Nudge*) al mismo amigo. |
| `realMoneyPurchasesEnabled` | *(solo frontend)* | `false` | Interruptor para futuras compras con dinero real (desactivado en MVP). |

### Ejemplo: editar balance en `src/config/gameConfig.ts`

```ts
// En DEFAULT_GAME_CONFIG dentro de src/config/gameConfig.ts
materials: {
  wood: { durationHours: 2, spawnWeight: 35 }, // Madera ahora dura 2h
  iron: { durationHours: 4, spawnWeight: 30 },
  platinum: { durationHours: 6, spawnWeight: 15 },
  gold: { durationHours: 12, spawnWeight: 12 },
  diamond: { durationHours: 24, spawnWeight: 8 },
},
spawn: {
  intervalMinutes: 45,
  maxHeldFromSpawn: 6,
},
```

### Ejemplo: editar balance en vivo en Supabase Studio (SQL)

```sql
UPDATE public.game_config
SET hours_wood = 2,
    weight_wood = 35,
    weight_gold = 12,
    weight_diamond = 8,
    spawn_interval_minutes = 45,
    max_held_from_spawn = 6,
    boomerang_cost = 20
WHERE id = 1;
```

Para cambiar precios o agregar skins e hilos cosméticos:
- En Demo/UI: editá `LINK_SKINS` y `THREAD_COLORS` en `src/config/gameConfig.ts`.
- En Supabase: editá la tabla `public.cosmetics_catalog` en **Table Editor**.

---

## Open Graph SSR y Tarjeta Compartible en 1 Clic

LinkIt mantiene habilitado el servidor SSR de Next.js por defecto (`next.config.ts` solo activa `output: "export"` si `CAPACITOR_STATIC=true`) para que cada enlace compartido genere previsualizaciones ricas al instante:

- **`/chain/[code]`** (`src/app/chain/[code]/page.tsx`): página SSR pública de una cadena con su ruta, saltos recientes, botón de aliento (*Cheer*) y `generateMetadata()` dinámica.
- **`/claim/[code]`** (`src/app/claim/[code]/page.tsx`): enlace viral de invitación/reclamo enviado por WhatsApp o link directo, con título y descripción dinámicos según tiempo restante y urgencia.
- **`/api/og`** (`src/app/api/og/route.tsx`): endpoint Node.js (`ImageResponse`, `1200×630`) que renderiza en vivo una tarjeta pastel con el código `#LNK-XXXX`, estado (`ACTIVE`, `URGENT`, `CATCH NOW`, `EXPIRED`), minimapa SVG con la ruta real de saltos, personas, países y distancia total. Acepta `?code=LNK-8492` y opcionalmente `&mode=claim`.
- **`/og-image.jpg`** (`public/og-image.jpg`): imagen Open Graph estática de respaldo (`1200×630`) configurada globalmente en `src/app/layout.tsx`.

> **Importante para producción:** configurá `NEXT_PUBLIC_APP_URL` y `NEXT_PUBLIC_SITE_URL` con tu dominio HTTPS real (por ejemplo `https://linkit.tudominio.com`) para que las etiquetas `og:url` y `og:image` sean absolutas con `https://` al compartir en WhatsApp, Telegram, Discord o X.

### Modal de Tarjeta Compartible (`ShareCardModal`)

Desde cualquier cadena o luego de pasar un eslabón, se abre la tarjeta compacta estilo *Wordle* (`src/components/share/ShareCardModal.tsx`) con:
- Bloques visuales proporcionales a la cantidad real de portadores (`uniqueHoldersCount`), distancia, países y tiempo restante.
- Botón principal de **Copiar link en 1 clic** (copia el resumen estadístico + URL canónica limpia sin parámetros de rastreo, con confirmación visual, sonido y háptica).
- Accesos directos a **Compartir nativo** (`@capacitor/share` o `navigator.share`), **WhatsApp** y **X**.

---

## Empaquetado móvil para Android e iOS con Capacitor

El proyecto utiliza **Capacitor 8** (`@capacitor/core`, `@capacitor/app`, `@capacitor/haptics`, `@capacitor/share`, `@capacitor/status-bar`) con `appId: "com.linkit.game"`, `appName: "LinkIt"` y barra de estado clara (`#FDF8F5`).

### Estrategia recomendada: apuntar al servidor SSR con `CAPACITOR_SERVER_URL`

`capacitor.config.ts` soporta la variable de entorno opcional `CAPACITOR_SERVER_URL`:

```ts
server: serverUrl
  ? {
      url: serverUrl,
      cleartext: false,
      androidScheme: 'https',
    }
  : {
      androidScheme: 'https',
    }
```

Al definir `CAPACITOR_SERVER_URL=https://tu-app-ssr.vercel.app` al momento de sincronizar, la app nativa Android/iOS carga directamente tu despliegue Next.js SSR con HTTPS, preservando al 100% las rutas dinámicas `/chain/[code]`, `/claim/[code]`, `/api/og` y Supabase SSR.

> **Nota sobre `webDir: 'out'`:** Capacitor valida que exista la carpeta `out/` con un `index.html` al ejecutar `npx cap sync`. Como `out/` está en `.gitignore`, si clonás el repositorio limpio en otra máquina y solo querés sincronizar contra `CAPACITOR_SERVER_URL`, aseguráte de crear un `out/index.html` mínimo antes de correr `npm run mobile:sync` (en este entorno ya se incluye el shell de respaldo `out/index.html` sin afectar `npm run build`).

### Paso a paso para Android (Android Studio / Gradle)

**Requisitos:** Android Studio (SDK 35+), JDK 17+ y Gradle (incluido vía `./gradlew` en `android/`).

1. Sincronizá apuntando a tu URL SSR desplegada y abrí Android Studio:
   ```bash
   CAPACITOR_SERVER_URL=https://tu-app-ssr.vercel.app npm run mobile:android
   ```
   *(O solo sincronizar sin abrir IDE: `CAPACITOR_SERVER_URL=https://tu-app-ssr.vercel.app npm run mobile:sync`.)*
2. En Android Studio, esperá a que Gradle termine de indexar y presioná **Run** para probar en emulador o dispositivo físico.
3. Para generar APK o App Bundle (`.aab`) de producción desde consola:
   ```bash
   cd android
   ./gradlew assembleRelease   # APK en android/app/build/outputs/apk/release/
   ./gradlew bundleRelease     # AAB en android/app/build/outputs/bundle/release/
   ```
   *(Recordá configurar tu `signingConfig` en `android/app/build.gradle` para publicar en Google Play).*

### Paso a paso para iOS (Xcode / Swift Package Manager / CocoaPods)

**Requisitos:** **macOS** con **Xcode 15+** instalado y cuenta de Apple Developer para probar en dispositivo físico o subir a TestFlight/App Store.

1. Sincronizá apuntando a tu URL SSR desplegada y abrí el proyecto en Xcode:
   ```bash
   CAPACITOR_SERVER_URL=https://tu-app-ssr.vercel.app npm run mobile:ios
   ```
2. Capacitor 8 gestiona automáticamente los 4 plugins nativos mediante **Swift Package Manager** (`ios/App/CapApp-SPM/Package.swift`). *(Si en el futuro agregás un plugin de terceros basado en CocoaPods, instalá las dependencias con `cd ios/App && pod install` y abrí `ios/App/App.xcworkspace`)*.
3. En Xcode:
   - Seleccioná el target **App** → **Signing & Capabilities** y elegí tu **Team** y `Bundle Identifier` (`com.linkit.game`).
   - Probá en simulador o iPhone físico con **Product → Run**.
   - Para distribuir en TestFlight / App Store: **Product → Archive** y subí desde el **Organizer** de Xcode.

---

## Pruebas y verificación

```bash
npm run typecheck   # Verificación estricta de TypeScript
npm run lint        # Reglas ESLint de Next.js (ignora android/ e ios/)
npm test            # Pruebas unitarias del motor, balance, geo y Open Graph
npm run build       # Compilación SSR completa de producción
```
