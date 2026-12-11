# LinkIt - Game Design Document (GDD)

## 1. Concepto General (Elevator Pitch)
**LinkIt** es un juego social global en tiempo real inspirado en la "Papa Caliente". Cada jugador recibe periódicamente un "eslabón" único con un tiempo de vida limitado. El objetivo es pasarlo a otros jugadores (amigos o desconocidos al azar) antes de que el reloj llegue a cero, creando cadenas humanas y geográficas lo más largas y extensas posible alrededor del mundo.

### Explicación Sencilla
Es como jugar a la "Papa Caliente" con el mundo entero. Cada jugador recibe una "chispita mágica" (el eslabón) que se apaga si se la queda mucho tiempo. Para mantenerla viva, debe pasarla rápido a un amigo o a alguien en otro país. Gana la chispita que logre viajar por más manos y más países sin apagarse.

---

## 2. Mecánicas Principales (Core Loop)

### Nacimiento (Spawn)
* Cada **1 hora**, el sistema genera y asigna un nuevo eslabón al usuario.
* Cada eslabón tiene un `ID único` y queda vinculado permanentemente a su `usuario_creador`.

### Rareza, Materiales y Tiempo de Vida
Al nacer, un eslabón adquiere un material aleatorio que determina su tiempo de vida máximo. **Cada vez que el eslabón se pasa con éxito a otro jugador, su reloj se reinicia al máximo de su material:**

| Material | Tiempo de Vida | Rareza / Nivel de Riesgo |
| :--- | :--- | :--- |
| 🪵 **Madera** | 1 hora | Muy común / Frenético |
| ⚙️ **Hierro** | 4 horas | Común / Rápido |
| ⚪ **Platino** | 6 horas | Poco común / Estándar |
| 🟡 **Oro** | 12 horas | Raro / Seguro |
| 💎 **Diamante** | 24 horas | Épico / Ideal para viajes largos |

### El Pase y Emparejamiento (Matchmaking)
Cuando un usuario tiene un eslabón (creado por él o recibido de otro), puede enviarlo a:
1. **Un Contacto / Amigo:** Jugador conocido dentro de la plataforma o invitado mediante enlace directo.
2. **Jugador Random (Global):** El sistema selecciona a *cualquier* usuario registrado en la base de datos mundial (esté conectado en ese momento o no). 
   * *Factor Estratégico:* Enviar a un random conlleva alto riesgo de que el usuario no abra la app a tiempo, pero ofrece la posibilidad de dar saltos internacionales masivos.

### Regla de Repetición
* Está permitido pasarle un eslabón a un usuario que ya participó previamente en esa misma cadena.
* **Penalización:** Otorga menos puntos (`+1 punto`) y **no suma** al contador de "jugadores únicos" de esa cadena.

---

## 3. Sistema de Puntos y Penalidades

El sistema busca incentivar la velocidad y castigar la inactividad o los pases descuidados:

* **Recompensas por Pase Exitoso:**
  * Pasar a un Contacto (nuevo en la cadena): **+5 puntos**
  * Pasar a un Usuario Random (nuevo en la cadena): **+2 puntos**
  * Pasar a un Usuario Repetido en la cadena: **+1 punto**

* **Penalidades por Muerte del Eslabón (Tiempo = 0):**
  * Si el eslabón expira en tus manos: **-5 puntos**
  * Si el eslabón expira en manos de la persona a la que se lo enviaste: **-2 puntos** (penalidad por "mal pase").

---

## 4. Economía y Monetización (Add-ons)
Los jugadores acumulan **Monedas** jugando (y en fases posteriores podrán comprarlas con dinero real) para adquirir mejoras tácticas antes de enviar un eslabón:

1. **Extensión de Vida:** Añade horas extra al contador actual del eslabón antes de soltarlo.
2. **Resurrección (Boomerang):** Escudo protector. Si el receptor deja morir el eslabón, este no desaparece ni resta puntos; en su lugar, "resucita" y regresa a las manos del emisor con una fracción de tiempo extra.

---

## 5. Rankings (Leaderboards)
* **Cadena más Larga:** Ordenada por la mayor cantidad de *usuarios únicos* alcanzados.
* **Trotamundos Mundial:** Ordenada por la mayor cantidad de *países distintos* visitados por una misma cadena.
* **Trotamundos Nacional:** Ordenada por la mayor cantidad de *ciudades distintas* dentro de un mismo país.
* **Salón de la Fama (Usuarios):** Mayor puntaje histórico acumulado y mayor cantidad de eslabones creados que siguen vivos.