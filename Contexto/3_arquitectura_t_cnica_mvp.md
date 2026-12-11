# LinkIt - Arquitectura Técnica y Stack (MVP)

## 1. Estrategia de Despliegue: Web-First (PWA) + Móvil
Para maximizar la velocidad de desarrollo y eliminar la fricción de descarga en el lanzamiento inicial:
* **Enfoque:** Un único código base compilable como **Aplicación Web Progresiva (PWA)** y como **App Nativa (iOS / Android)**.
* **Ventaja Viral:** Cuando un usuario envía un eslabón por WhatsApp a un amigo sin cuenta, el enlace abre directamente la versión Web jugable en el navegador móvil sin pasar por las tiendas de aplicaciones.

---

## 2. Stack Tecnológico Recomendado

### Frontend
* **Framework:** **React Native con Expo** (usando `Expo Router` y soporte `Expo Web`) o **Next.js / React** (si se decide priorizar 100% Web en la v1 y empaquetar luego con Capacitor). *Nota: React con Vite/Next.js + Tailwind CSS es la opción más rápida para iterar con asistentes de código IA en entorno web.*
* **Estilos:** Tailwind CSS (configurado con la paleta de colores pasteles definida en `02_ui_ux_design.md`).
* **Mapas:** **Mapbox GL JS** o **Leaflet / React-Simple-Maps** (para un mapa 2D vectorial ligero y rápido de estilizar en tonos pasteles sin consumir excesivos recursos).
* **Animaciones:** Framer Motion (para las transiciones suaves, rebotes de botones y microinteracciones lúdicas).

### Backend & Base de Datos (BaaS)
* **Plataforma:** **Supabase** (PostgreSQL).
* **Justificación:**
  * Base de datos relacional ideal para modelar grafos sencillos de cadenas (`eslabones` -> `historial_pases`).
  * **Supabase Realtime:** Permite escuchar cambios en la base de datos por WebSockets para actualizar el mapa y las bandejas de entrada en vivo.
  * **Supabase Auth:** Autenticación rápida con Magic Links (Email) o Google OAuth.

---

## 3. Modelo de Datos (Esquema PostgreSQL)

### Tabla: `users`
* `id` (UUID, PK)
* `username` (String, Unique)
* `points` (Integer, default: 0)
* `coins` (Integer, default: 50)
* `city` (String)
* `country` (String)
* `lat` (Float)
* `lng` (Float)
* `last_active_at` (Timestamp)

### Tabla: `links` (Eslabones)
* `id` (UUID, PK)
* `short_code` (String, Unique - ej. `LNK-8492`)
* `creator_id` (UUID, FK -> `users.id`)
* `current_holder_id` (UUID, FK -> `users.id`)
* `previous_holder_id` (UUID, FK -> `users.id`, Nullable)
* `material` (Enum: `'wood'`, `'iron'`, `'platinum'`, `'gold'`, `'diamond'`)
* `duration_hours` (Integer: `1`, `4`, `6`, `12`, `24`)
* `status` (Enum: `'active'`, `'dead'`)
* `has_boomerang` (Boolean, default: false)
* `expires_at` (Timestamp - **Fuente de verdad del reloj**)
* `unique_holders_count` (Integer, default: 1)
* `unique_countries_count` (Integer, default: 1)
* `created_at` (Timestamp)

### Tabla: `link_passes` (Historial de movimientos / La Cadena)
* `id` (UUID, PK)
* `link_id` (UUID, FK -> `links.id`)
* `from_user_id` (UUID, FK -> `users.id`, Nullable en creación)
* `to_user_id` (UUID, FK -> `users.id`)
* `pass_type` (Enum: `'spawn'`, `'contact'`, `'random'`, `'repeat'`, `'boomerang_return'`)
* `city` (String)
* `country` (String)
* `lat` (Float)
* `lng` (Float)
* `passed_at` (Timestamp)

---

## 4. Lógica de Servidor (Edge Functions & Cron Jobs)

Toda la lógica crítica de tiempo y puntos debe ejecutarse en el backend (Supabase Edge Functions + `pg_cron`) para evitar manipulaciones desde el cliente:

1. **Verificador de Expiración (Cron cada 1 minuto):**
   * Busca `links` donde `status = 'active'` AND `expires_at <= NOW()`.
   * Si `has_boomerang = true`:
     * Desactiva `has_boomerang = false`.
     * Devuelve `current_holder_id = previous_holder_id`.
     * Asigna nuevo `expires_at = NOW() + interval '1 hour'`.
     * Registra paso tipo `'boomerang_return'`.
   * Si `has_boomerang = false`:
     * Cambia `status = 'dead'`.
     * Resta `5 puntos` al `current_holder_id`.
     * Resta `2 puntos` al `previous_holder_id` (si existe).

2. **Generador de Eslabones / Spawn (Cron cada 1 hora):**
   * Asigna un nuevo registro en `links` a los usuarios activos.
   * Selecciona el `material` usando probabilidades ponderadas (ej. Madera 40%, Hierro 30%, Platino 15%, Oro 10%, Diamante 5%).

3. **Función RPC `pass_link(link_id, target_user_id, is_random)`:**
   * Valida que el usuario que llama sea el `current_holder_id` y que el eslabón esté `active`.
   * Verifica en `link_passes` si `target_user_id` ya tuvo este `link_id`.
   * Calcula puntos a sumar (`+5` contacto, `+2` random, `+1` repetido) y actualiza `users.points`.
   * Actualiza `links`: nuevo `current_holder_id`, `previous_holder_id`, reinicia `expires_at = NOW() + duration_hours`, e incrementa contadores si es usuario/país nuevo.
   * Inserta el registro en `link_passes` con la geolocalización del receptor.