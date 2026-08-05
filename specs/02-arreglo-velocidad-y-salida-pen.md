# SPEC 02 — Velocidad independiente del refresco y salida fiable de la pen

> **Estado:** Implemented
> **Depende de:** SPEC 01
> **Fecha:** 2026-08-04
> **Objetivo:** Corregir dos bugs: la velocidad de movimiento depende del refresco de pantalla (más rápida en monitores de alta frecuencia) y los fantasmas no salen de forma fiable de la pen al cumplir su retardo de liberación.

## Scope

**In:**

- Timestep fijo de simulación a 60 Hz en `main.js`, desacoplado de `requestAnimationFrame`.
- Lógica de salida de la pen para los 4 fantasmas: subir por la puerta en cuanto cumplen `releaseFrame`, sin depender de la posición de Pac-Man.
- Constantes de geometría de la pen en `maze.js`.

**Out of scope (para futuros specs):**

- Ajustar las constantes de velocidad (`PACMAN_SPEED` 0.125, `GHOST_START[*].speed` 0.125/0.1/0.1/0.05) ni la dificultad.
- Power-ups, modo miedo / fantasmas comestibles, modo ojos.
- IA BFS ni estado Inky clásico.
- Cambiar la IA de los fantasmas una vez fuera de la pen (se mantiene el SPEC 01).

## Data model

`src/js/maze.js` — geometría de la pen (interior en filas 13–15, puerta en fila 12, columnas 13–14):

```js
const PEN_TOP = 13; // fila superior del interior de la pen
const PEN_BOTTOM = 15; // fila inferior del interior de la pen
const PEN_DOOR_X = [13, 14]; // columnas de la puerta (tile 3, fila 12)
```

Se exponen en `window` junto a `MAZE` y `GHOST_STARTS`.

`src/js/game.js` — sin estructuras nuevas. `decideGhost()` gana un primer branch: mientras el fantasma esté dentro de la pen (`g.y` entre `PEN_TOP` y `PEN_BOTTOM`), se ignora la IA por `kind` y se usa la ruta de salida. El resto del modelo (releaseFrame, aligned, speeds, kinds) no cambia.

`src/js/main.js` — dos relojes separados: constante de paso fijo y acumulador de tiempo:

```js
const STEP = 1 / 60; // 60 pasos de simulación por segundo
const MAX_DT = 0.1; // clamp del dt real para pestañas inactivas
```

## Plan de implementación

Cada paso deja el juego funcional y ejecutable en el navegador.

1. **`src/js/main.js` — timestep fijo (bug 1).** Sustituir el `loop()` actual por uno con acumulador: en cada `requestAnimationFrame` sumar `dt` (clampeado a `MAX_DT`), ejecutar `update( game )` + contadores una vez por cada `STEP` acumulado, y llamar `draw()` en cada rAF. Verificación: a 60 Hz se ve igual que antes; en un monitor de 144 Hz no va más rápido.

2. **`src/js/maze.js` — geometría de la pen.** Añadir `PEN_TOP`, `PEN_BOTTOM` y `PEN_DOOR_X` y exponerlas. Verificación: nada cambia aún (constantes sin uso).

3. **`src/js/game.js` — salida de la pen (bug 2).** Al inicio de `decideGhost()`, si el fantasma está en la pen: `g.dir = 'up'` si `canMove` lo permite (en la fila 12 la puerta es transitable para fantasmas); si no, `'right'` si `g.x < 13` o `'left'` si `g.x > 14`, y `return` (no se aplica la IA por `kind`). Verificación: sin tocar a Pac-Man, los 4 fantasmas salen por la puerta en cuanto les corresponde, escalonados.

## Criterios de aceptación

- [ ] A 60, 120 y 144 Hz Pac-Man y los fantasmas recorren el mismo tramo en el mismo tiempo (medible con cronómetro).
- [ ] A 60 Hz el juego conserva las velocidades efectivas del SPEC 01 (0.125 → 7.5 celdas/s; 0.1 → 6; 0.05 → 3).
- [ ] Tras volver de una pestaña inactiva, el juego no se adelanta ni se queda congelado.
- [ ] Al iniciar, cada fantasma sale por la puerta de la pen en cuanto cumple su `releaseFrame`, incluso con Pac-Man quieto en su celda inicial.
- [ ] La salida es escalonada: cazador ~0 s, emboscador ~2 s, caprichoso ~4 s, aleatorio ~6 s.
- [ ] Tras perder una vida, los 4 vuelven a su celda de inicio y re-salen escalonadamente desde ese momento.
- [ ] Fuera de la pen, cada fantasma conserva su IA y color del SPEC 01 (el cazador sigue persiguiendo con greedy).
- [ ] No aparecen errores en la consola del navegador al jugar.

## Decisiones

- **Sí:** simulación fija a 60 Hz con acumulador en `main.js`. **No:** movimiento por delta-time, porque exigiría rediseñar `aligned()`/`canMove` y arriesgaría giros y colisiones al dejar de avanzar divisores exactos de celda.
- **Sí:** clamp del dt a 0.1 s para evitar la espiral de la muerte tras pestañas inactivas.
- **Sí:** ruta de salida de la pen para los 4 fantasmas, incluido el cazador. **No:** dejar al cazador con su greedy dentro de la pen; la salida determinista por la puerta es más fiel al arcade y garantiza la escalonada.
- **Sí:** lógica de salida con dos reglas ("subir si se puede; si no, acercarse a la columna de la puerta"), robusta desde cualquier celda de la pen. Nunca requiere giro de 180°.
- **Sí:** geometría de la pen como constantes en `maze.js`. **No:** hardcodear 13/14/15 en `game.js`.
- **No:** cambiar las constantes de velocidad. Decisión explícita del usuario en la fase de preguntas.

## Riesgos

| Riesgo                                                                                | Mitigación                                                                                                           |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| El bug 1 no era el refresco y a 60 Hz sigue pareciendo rápido                         | Criterio de aceptación de medición; si persiste, se abre otro spec solo de constantes.                               |
| Acumulador sin clamp: espiral de la muerte o salto de tiempo al volver de una pestaña | Clamp de dt a `MAX_DT` (0.1 s).                                                                                      |
| La salida de la pen rompe la escalonada o la regla "sin 180°"                         | La ruta es monotónica (subir/avanzar hacia la puerta); la escalonada sigue gobernada por `releaseFrame` sin cambios. |
| Fantasma atascado a mitad de ruta de salida                                           | La pen es abierta (sin paredes interiores) y la puerta es transitable para fantasmas; la ruta siempre es válida.     |

## Lo que **no** está en este spec

- Ajuste de velocidades ni dificultad.
- Power-ups, modo miedo / fantasmas comestibles, modo ojos.
- IA BFS ni estado Inky clásico.

Cada uno de esos puntos, si llega, va en su propio spec.
