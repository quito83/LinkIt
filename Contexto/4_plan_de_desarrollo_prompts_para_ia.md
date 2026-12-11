# LinkIt - Plan de Desarrollo por Fases (MVP)

Este documento sirve como guía paso a paso para construir el proyecto utilizando herramientas de programación asistida por IA (como Google Antigravity).

---

## Fase 1: Configuración Base y Base de Datos
* [ ] Inicializar proyecto web (React + Vite + Tailwind CSS + Framer Motion + Lucide Icons).
* [ ] Configurar paleta de colores pasteles en `tailwind.config.js` según `02_ui_ux_design.md`.
* [ ] Crear proyecto en **Supabase**.
* [ ] Ejecutar script SQL para crear las tablas `users`, `links` y `link_passes` definidas en `03_arquitectura_tecnica.md`.
* [ ] Configurar autenticación básica (Login con Google o Email mágico) y captura inicial de ubicación aproximada (Ciudad/País mediante API de geolocalización IP gratuita como `ipapi.co`).

## Fase 2: Lógica Core (Backend / Supabase)
* [ ] Crear la función almacenada (RPC) `pass_link` para transferir eslabones de forma segura, sumar puntos y registrar el historial.
* [ ] Crear función `create_initial_link` para que todo usuario nuevo reciba 1 eslabón de prueba apenas se registra (onboarding inmediato).
* [ ] Configurar `pg_cron` en Supabase para ejecutar cada minuto la revisión de eslabones vencidos y aplicación de penalidades (`-5` / `-2` pts).
* [ ] Configurar `pg_cron` cada 1 hora para el *spawn* de nuevos eslabones.

## Fase 3: Interfaz Principal y Flujo de Juego
* [ ] Construir el Layout principal con el Header (Puntos/Monedas) y navegación inferior.
* [ ] Implementar la vista de **Bandeja de Eslabones**: tarjetas con diseño pastel según material, contador regresivo en tiempo real (usando `expires_at`) y botones de acción.
* [ ] Implementar flujo **"Pasar a Random"**: consulta a la base de datos por un usuario aleatorio distinto al actual y ejecuta `pass_link`.
* [ ] Implementar flujo **"Pasar a Amigo / Invitar"**: buscador por `@username` y generador de enlace compartible (`app.linkit.com/claim/LNK-8492`) para invitados nuevos.

## Fase 4: El Mapa Visual y Rankings
* [ ] Integrar mapa interactivo (Mapbox o Leaflet estilizado en tonos pasteles).
* [ ] Dibujar las polilíneas curvas que conectan las coordenadas de `link_passes` para visualizar el viaje de cada eslabón.
* [ ] Construir la pantalla de **Rankings** consultando las cadenas con mayor `unique_holders_count` y `unique_countries_count`.

## Fase 5: Economía (Add-ons) y Pulido
* [ ] Implementar gasto de monedas virtuales para activar **Extensión de Vida** (`+2hs`) y **Boomerang**.
* [ ] Añadir sonidos suaves (web audio) y vibraciones (`navigator.vibrate`) al pasar o recibir eslabones.
* [ ] Configurar manifiesto PWA (`manifest.json`) para que los usuarios puedan "Instalar en pantalla de inicio" desde Safari/Chrome en sus celulares.