# SPEC 01 — Cuatro fantasmas con personalidad propia

> **Estado:** Approved
> **Depende de:** ninguna
> **Fecha:** 2026-08-03
> **Objetivo:** Ampliar el juego a 4 fantasmas con personalidad propia — cazador agresivo, emboscador, caprichoso y aleatorio —, cada uno con velocidad distinta y salida escalonada de la pen.

## Scope

**In:**

- 4 fantasmas simultáneos dentro de la pen, cada uno con un comportamiento de decisión distinto.
- Un fantasma (cazador) que persigue agresivamente a Pac-Man.
- Velocidad distinta por fantasma.
- Salida escalonada de la pen (los fantasmas empiezan a moverse en momentos distintos).
- Color de cada fantasma ligado a su comportamiento (mapeo clásico).
- Restablecimiento de la escalonada tras perder una vida.

**Out of scope (para futuros specs):**

- Puntos de poder y estados de miedo / fantasmas comestibles.
- Modo "ojos" cuando un fantasma vuelve a la pen.
- Niveles con dificultad creciente.
- IA más compleja (BFS, estado Inky clásico que depende de otro fantasma).

## Data model

`src/js/maze.js` — puntos de inicio de los 4 fantasmas. Se añaden `speed` y `releaseDelay`:

```js
const GHOST_STARTS = [
  { x: 13, y: 14, kind: "cazador", speed: 0.125, releaseDelay: 0 },
  { x: 14, y: 14, kind: "emboscador", speed: 0.1, releaseDelay: 120 },
  { x: 13, y: 13, kind: "caprichoso", speed: 0.1, releaseDelay: 240 },
  { x: 14, y: 13, kind: "aleatorio", speed: 0.05, releaseDelay: 360 },
];
```

`src/js/game.js` — cada fantasma pasa a tener:

```js
{
  x, y,
  dir: 'up',
  kind,        // 'cazador' | 'emboscador' | 'caprichoso' | 'aleatorio'
  speed,       // copiado de GHOST_STARTS
  releaseFrame,// frame global en el que empieza a moverse (game.frame + releaseDelay)
  phaseTimer,  // solo caprichoso: frames restantes del objetivo actual
  target,      // solo caprichoso: { x, y } objetivo actual
}
```

Además:

- `game.frame`: contador global de frames, se incrementa al inicio de `update()`.
- `const CAPRICHOSO_FASE = 120;` duración de cada fase del caprichoso (~2 s a 60 fps).

Convenciones del modelo existente que se mantienen: celdas enteras para decisiones y `aligned()` con tolerancia `1e-3`, coordenadas origen arriba-izquierda.

## Plan de implementación

Cada paso deja el juego funcional y ejecutable en el navegador.

1. **`src/js/maze.js`** — Ampliar `GHOST_STARTS` a las 4 entradas con `kind`, `speed` y `releaseDelay`. Verificación: se ven 4 fantasmas (aún con IA aleatoria temporal, porque `decideGhost` no reconoce los nuevos `kind`).

2. **`src/js/game.js` — infraestructura** — Añadir `game.frame` (incrementado en `update()`), copiar `speed` y calcular `releaseFrame` en `createGame()`, y en `moveGhost()` no mover si `game.frame < g.releaseFrame`. En `resetPositions()` restaurar posición, dirección y `releaseFrame = game.frame + releaseDelay`. Verificación: el cazador sale ya, el emboscador a ~2 s, el caprichoso a ~4 s y el aleatorio a ~6 s.

3. **`src/js/game.js` — IA** — Refactorizar `decideGhost()` en un despacho por `kind` con un helper común `haciaObjetivo(choices, tx, ty)` (greedy de distancia Manhattan):
   - `cazador`: objetivo = celda de Pac-Man (redondeada).
   - `emboscador`: objetivo = celda de Pac-Man + 2 celdas en `DIRS[dirDePacman]`, limitado al grid.
   - `caprichoso`: decrementa `phaseTimer`; si llega a 0 o no hay `target`, alterna el objetivo entre la celda de Pac-Man y una celda transitable aleatoria, y reinicia `phaseTimer = CAPRICHOSO_FASE`.
   - `aleatorio`: elección aleatoria entre las direcciones válidas.
   - Se mantienen las reglas comunes: sin giro de 180° salvo callejón, usar `canMove`/`aligned`.
     Verificación: cada fantasma muestra un patrón visiblemente distinto y el rojo persigue.

4. **`src/js/render.js`** — Sustituir el array `GHOST_COLORS` por un objeto indexado por `kind` (`cazador`→`#ff0000`, `emboscador`→`#00ffff`, `caprichoso`→`#ffb8ff`, `aleatorio`→`#ffb852`) y usarlo en `draw()`. Verificación: colores clásicos correctos.

## Criterios de aceptación

- [ ] Al iniciar una partida se ven 4 fantasmas con los colores rojo, cian, rosa y naranja.
- [ ] El cazador (rojo) empieza a moverse en el frame 0; el emboscador (cian) a ~2 s; el caprichoso (rosa) a ~4 s; el aleatorio (naranja) a ~6 s.
- [ ] El cazador elige en cada cruce la dirección que minimiza la distancia Manhattan a la celda de Pac-Man.
- [ ] El emboscador elige en cada cruce la dirección que minimiza la distancia Manhattan a la celda 2 posiciones delante de Pac-Man según su dirección.
- [ ] El caprichoso cambia de objetivo cada ~120 frames alternando entre la celda de Pac-Man y una celda transitable aleatoria.
- [ ] El aleatorio elige dirección al azar entre las válidas en cada cruce.
- [ ] Ningún fantasma gira 180° salvo cuando no tiene otra dirección válida (callejón).
- [ ] El cazador se mueve a 0.125 celdas/frame; emboscador y caprichoso a 0.1; aleatorio a 0.05.
- [ ] Tras perder una vida, los 4 vuelven a su celda de inicio y se re-liberan escalonadamente desde el frame actual.
- [ ] No aparecen errores en la consola del navegador al jugar.

## Decisiones

- **Sí:** comportamientos clásicos con nombres en español (`cazador`, `emboscador`, `caprichoso`, `aleatorio`), por convención del repo y porque cada uno aporta un patrón reconocible.
- **Sí:** velocidad distinta por fantasma elegida como divisor exacto de celda (0.125 / 0.1 / 0.1 / 0.05). Se descartan 0.12 y 0.08: al no dividir la celda de forma entera, `aligned()` solo se cumple cada 3 y 2 celdas, lo que rompería los giros y podría empujar a un fantasma contra una pared.
- **Sí:** salida escalonada con `releaseDelay` en frames (0 / 120 / 240 / 360) y `releaseFrame` relativo al frame global, re-armado en `resetPositions()`.
- **No:** salida inmediata de los 4 al inicio. Se prefiere la escalonada, más fiel al arcade.
- **No:** comportamiento Inky clásico (objetivo derivado de otro fantasma). Añade acoplamiento sin beneficio claro; el `caprichoso` por temporizador cubre el rol de errático.
- **Sí:** colores clásicos mapeados por `kind` en `render.js` (rojo cazador, cian emboscador, rosa caprichoso, naranja aleatorio).

## Riesgos

| Riesgo                                                       | Mitigación                                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Velocidad que no alinea en cada celda rompe giros/colisiones | Solo se usan divisores exactos de celda (0.125, 0.1, 0.05).                                |
| Fantasmas solapados en la pen pequeña al inicio              | Celdas de inicio distintas y liberación escalonada reducen el solapamiento.                |
| Caprichoso con objetivo inalcanzable o dentro de la pen      | El greedy se aproxima igualmente y el temporizador fuerza el cambio; no se queda atascado. |
| Juego percibido como injusto por la velocidad del cazador    | Ajustar solo constantes de velocidad en `GHOST_STARTS`, sin tocar la lógica.               |

## Lo que **no** está en este spec

- Puntos de poder, estados de miedo ni fantasmas comestibles.
- Modo "ojos" al devolver un fantasma a la pen.
- Niveles ni dificultad creciente.
- IA por BFS ni estado Inky dependiente de otro fantasma.

Cada uno de esos puntos, si llega, va en su propio spec.
