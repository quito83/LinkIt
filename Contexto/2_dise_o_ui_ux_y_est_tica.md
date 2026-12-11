# LinkIt - Guía de Diseño UI/UX y Estética

## 1. Dirección de Arte y Estilo Visual
* **Concepto:** Lúdico, amigable, orgánico y táctil (inspirado en juegos como *Monument Valley*, *Two Dots* o *Duolingo*).
* **Geometría:** Bordes muy redondeados (`border-radius: 16px` a `24px`), botones con efecto de elevación suave (estilo juguete o botón físico) y sombras difusas cálidas.
* **Tipografía:** Sans-serif redondeada y geométrica (ej. *Nunito*, *Quicksand* o *Fredoka*).

---

## 2. Paleta de Colores (Cálida y Pastel)
Se evita por completo el modo oscuro tradicional en favor de tonos crema y pasteles vibrantes:

* **Fondo Principal (Canvas):** Crema / Arena suave (`#FDF8F5`)
* **Tarjetas y Modales:** Blanco cálido (`#FFFFFF`) con bordes sutiles (`#F0E6DF`)
* **Texto Principal:** Gris carbón cálido (`#3D3532`)
* **Texto Secundario:** Marrón grisáceo suave (`#8C7E78`)
* **Colores de Acento y Estados:**
  * **Primario (Botones de acción):** Coral suave (`#FF7E67`)
  * **Secundario (Pases / Éxito):** Verde menta (`#68C3A3`)
  * **Monedas / Oro:** Amarillo manteca (`#FFD166`)
  * **Mapa (Océanos):** Celeste pastel (`#BCE0FD`)
  * **Mapa (Tierra):** Verde salvia claro (`#D4E4BC`) y arena (`#F3E5D0`)
  * **Alerta (Poco tiempo de vida):** Terracota / Rojo coral vibrante (`#E65C4F`)

---

## 3. Arquitectura de Pantallas (Wireframes)

### Pantalla 1: Home / El Mapa Global (Principal)
* **Barra Superior (Header):**
  * Izquierda: Avatar del usuario + Puntos totales (`⭐ 145`).
  * Derecha: Saldo de monedas (`🪙 50`).
* **Área Central (75% de la pantalla):**
  * Mapa interactivo estilizado en tonos pasteles.
  * Muestra líneas curvas animadas conectando las ciudades por donde viajan las cadenas activas del usuario.
* **Área Inferior (Dock Flotante):**
  * **Botón Central Gigante:** 
    * *Estado A (Tienes eslabones):* "¡Tenés 2 eslabones! (Ver)" con animación de rebote suave.
    * *Estado B (Bandeja vacía):* Contador regresivo en tono pastel: "Nuevo eslabón en 34:12".
  * **Barra de Navegación (Tab Bar):** Mapa | Rankings | Amigos | Perfil.

### Pantalla 2: Bandeja de Eslabones y "El Pase" (Modal / Vista de Detalle)
* **Carrusel Superior:** Si el usuario tiene varios eslabones en su poder, puede deslizar entre ellos.
* **Tarjeta del Eslabón:**
  * Ilustración central del eslabón según su material (Madera, Hierro, Platino, Oro, Diamante) con textura artesanal/brillante.
  * **Reloj Regresivo:** Grande y claro. Si queda menos del 20% del tiempo, la tarjeta vibra suavemente y se tiñe de color terracota.
  * **Metadatos:** `ID: #LNK-8492` | `Creado por: @sofia (Madrid)` | `Pasos: 14 personas, 4 países`.
* **Panel de Add-ons (Opcional antes de pasar):**
  * Botón chip: `⏳ +2 Horas (10 🪙)`
  * Botón chip: `🪃 Boomerang (25 🪙)`
* **Botones de Acción Principales:**
  * Botón Verde Menta: **Pasar a un Amigo** (`+5 pts`)
  * Botón Coral: **Pasar a Random Global** (`+2 pts - ¡Riesgo!`)

### Pantalla 3: Selector de Amigos / Invitación
* **Buscador:** Input redondeado para buscar por `@username`.
* **Botón Destacado:** "Invitar por WhatsApp / Link directo" (Genera una URL única para pasar el eslabón a alguien que aún no tiene cuenta).
* **Lista de Contactos:**
  * Avatar, nombre, ciudad y país.
  * Indicador visual discreto de última conexión.
  * Botón directo `Enviar` al lado de cada amigo.

### Pantalla 4: Rankings (Leaderboards)
* **Selector de Ámbito (Segmented Control):** `Global` | `Mi País` | `Amigos`
* **Pestañas de Categoría:**
  * `🔥 Más Largas` (Usuarios únicos)
  * `🌍 Trotamundos` (Países distintos)
  * `🏆 Top Jugadores` (Puntos)
* **Lista:** Tarjetas blancas redondeadas mostrando posición (`#1`, `#2`, `#3` con medallas pastel), detalles de la cadena y botón `Ver en el mapa` para inspeccionar el recorrido de los líderes.

### Pantalla 5: Perfil y Tienda
* **Resumen de Estadísticas:** Eslabones creados, cadenas activas, tasa de supervivencia (%), récord personal de distancia.
* **Mini Tienda de Monedas / Cosméticos:** Canje de monedas por colores de hilo personalizados para el mapa (ej. hilo arcoíris, hilo dorado).