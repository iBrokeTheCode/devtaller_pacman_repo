// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 0.125;   // 1/8 celda/frame -> alinea cada 8 frames
const GHOST_SPEED = 0.1;      // 1/10 celda/frame
const CAPRICHOSO_FASE = 120;  // frames de cada fase del caprichoso (~2 s a 60 fps)

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  for ( const row of grid ) for ( const v of row ) if ( v === 2 ) dots++;

  const game = {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    grid,
    frame: 0,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: [],
  };

  // Cada fantasma copia su speed y calcula el frame global en el que sale.
  game.ghosts = GHOST_STARTS.map( ( g ) => ( {
    x: g.x,
    y: g.y,
    dir: 'up',
    kind: g.kind,
    speed: g.speed,
    releaseFrame: game.frame + g.releaseDelay,
  } ) );

  return game;
}

function aligned( v ) {
  return Math.abs( v - Math.round( v ) ) < 1e-3;
}

// Una celda es muro para el actor dado?
//   pacman: bloqueado por pared (1) y puerta (3)
//   ghost:  bloqueado solo por pared (1)
function isWall( grid, x, y, actor ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 && actor === 'pacman' ) return true;
  return false;
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir, actor ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  return !isWall( grid, tx, ty, actor );
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir, 'pacman' ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot.
    if ( grid[ p.y ][ p.x ] === 2 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 10;
      game.dotsRemaining--;
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir, 'pacman' ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

// Greedy de distancia Manhattan: elige entre las direcciones dadas la que
// acerca mas al objetivo (tx, ty).
function haciaObjetivo( choices, tx, ty, g ) {
  let best = choices[ 0 ];
  let bestDist = Infinity;
  for ( const dir of choices ) {
    const d = DIRS[ dir ];
    const nx = g.x + d.x;
    const ny = g.y + d.y;
    const dist = Math.abs( nx - tx ) + Math.abs( ny - ty );
    if ( dist < bestDist ) {
      bestDist = dist;
      best = dir;
    }
  }
  return best;
}

function clamp( v, min, max ) {
  return Math.max( min, Math.min( max, v ) );
}

// Celda transitable aleatoria dentro del grid (para el caprichoso).
function celdaTransitableAleatoria( grid ) {
  const W = grid[ 0 ].length;
  const H = grid.length;
  for ( ;; ) {
    const x = Math.floor( Math.random() * W );
    const y = Math.floor( Math.random() * H );
    if ( !isWall( grid, x, y, 'ghost' ) ) return { x, y };
  }
}

function decideGhost( game, g ) {
  const grid = game.grid;
  const p = game.pacman;

  // Ruta de salida de la pen: mientras el fantasma este en la pen o en la fila
  // de la puerta (PEN_TOP - 1), sube por la puerta; si no puede, avanza hacia
  // la columna de la puerta. Solo al despejar la puerta (y < PEN_TOP - 1)
  // retoma su IA por kind. La fila de la puerta se incluye para que la salida
  // no dependa de la posicion de Pac-Man ni de la IA.
  if ( g.y >= PEN_TOP - 1 && g.y <= PEN_BOTTOM ) {
    if ( canMove( grid, g.x, g.y, 'up', 'ghost' ) ) {
      g.dir = 'up';
    } else if ( g.x < PEN_DOOR_X[ 0 ] ) {
      g.dir = 'right';
    } else if ( g.x > PEN_DOOR_X[ 1 ] ) {
      g.dir = 'left';
    }
    return;
  }

  const options = Object.keys( DIRS ).filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( grid, g.x, g.y, dir, 'ghost' )
  );
  // Sin salida (callejon): permitir el giro de 180.
  const choices = options.length ? options : [ '' + OPPOSITE[ g.dir ] ];

  if ( g.kind === 'cazador' ) {
    // Objetivo: la celda actual de Pac-Man.
    g.dir = haciaObjetivo( choices, Math.round( p.x ), Math.round( p.y ), g );
  } else if ( g.kind === 'emboscador' ) {
    // Objetivo: 2 celdas delante de Pac-Man segun su direccion, limitado al grid.
    const d = DIRS[ p.dir ];
    const tx = clamp( Math.round( p.x ) + d.x * 2, 0, grid[ 0 ].length - 1 );
    const ty = clamp( Math.round( p.y ) + d.y * 2, 0, grid.length - 1 );
    g.dir = haciaObjetivo( choices, tx, ty, g );
  } else if ( g.kind === 'caprichoso' ) {
    // Alterna cada fase entre la celda de Pac-Man y una celda transitable aleatoria.
    g.phaseTimer--;
    if ( !g.target || g.phaseTimer <= 0 ) {
      if ( g.persiguePacman === undefined ) g.persiguePacman = true;
      g.target = g.persiguePacman
        ? { x: Math.round( p.x ), y: Math.round( p.y ) }
        : celdaTransitableAleatoria( grid );
      g.persiguePacman = !g.persiguePacman;
      g.phaseTimer = CAPRICHOSO_FASE;
    }
    g.dir = haciaObjetivo( choices, g.target.x, g.target.y, g );
  } else {
    // aleatorio (y cualquier kind desconocido): eleccion al azar.
    g.dir = choices[ Math.floor( Math.random() * choices.length ) ];
  }
}

function moveGhost( game, g ) {
  // Aun encerrado: no moverse hasta el frame de liberacion.
  if ( game.frame < g.releaseFrame ) return;

  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );
    decideGhost( game, g );
    if ( !canMove( grid, g.x, g.y, g.dir, 'ghost' ) ) return;
  }

  const d = DIRS[ g.dir ];
  g.x += d.x * g.speed;
  g.y += d.y * g.speed;
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  game.ghosts.forEach( ( g, i ) => {
    g.x = GHOST_STARTS[ i ].x;
    g.y = GHOST_STARTS[ i ].y;
    g.dir = 'up';
    g.releaseFrame = game.frame + GHOST_STARTS[ i ].releaseDelay;
  } );
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

function update( game ) {
  game.frame++;
  movePacman( game );
  game.ghosts.forEach( ( g ) => moveGhost( game, g ) );

  for ( const g of game.ghosts ) {
    if ( collides( game.pacman, g ) ) {
      game.lives--;
      if ( game.lives <= 0 ) {
        game.state = 'lost';
        return;
      }
      resetPositions( game );
      break;
    }
  }

  if ( game.dotsRemaining <= 0 ) game.state = 'won';
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
