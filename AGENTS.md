# AGENTS.md

Vanilla JS/HTML/CSS Pac-Man game. **No build system, no package.json, no tests, no linter.**
To run: open `src/index.html` in a browser (or serve `src/` statically). Verification is manual play + browser console.

## Code organization (read this first)

- `src/js/` files are NOT ES modules. They share state through `window.*` globals and must be loaded in order in `src/index.html`:
  `maze.js` → `game.js` → `render.js` → `main.js`.
- Dependency chain: `maze.js` exposes `MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS`; `game.js` (depends on maze globals) exposes `createGame`, `update`, `DIRS`; `render.js` (depends on `DIRS`) exposes `draw`; `main.js` calls `createGame`/`update`/`draw`.
- Adding a new file means adding a `<script>` tag to `index.html` **before** `main.js`. Do not use `import`/`export`.

## Conventions

- **Spanish** everywhere: code comments, identifiers, README, and UI strings (`GANASTE`, `PERDISTE`, `Reiniciar`). Keep new code and specs in Spanish.
- Style: spaces inside parens `( x )`, single quotes, semicolons, 4-space indent, camelCase, one-line Spanish header comment per file stating its responsibility.
- `.agents/skills/` is pinned by `skills-lock.json` (from `Klerith/fernando-skills`) — treat those files as read-only unless asked to change the workflow.

## Game internals (non-obvious, easy to break)

- Grid is 28×31 cells, origin top-left, cell `(x, y)`, `x∈[0,27]`, `y∈[0,30]`. Tiles: `#`=wall(1), `.`=dot(2), ` `=empty(0), `-`=door(3). Maze is defined in `maze.js` as 31 literal strings; it is symmetric about the vertical axis between columns 13/14.
- `MAZE` is pristine. Each new game copies it into `game.grid` (see `createGame`); eaten dots mutate `game.grid`, never `MAZE`. Restarts are a fresh `createGame()`.
- Actors move on **floating sub-cell coordinates**; speed is a fraction of a cell per frame (`PACMAN_SPEED = 0.125`, `GHOST_SPEED = 0.1`). Turning/eating only happens when `aligned()` (snapped to a cell). Tunnel wrap happens only on `TUNNEL_ROW` (14).
- `isWall`/`canMove` take an `actor` arg: ghosts pass through doors (tile 3), Pac-Man does not.
- Ghost AI in `decideGhost`: `hunter` greedily minimizes Manhattan distance to Pac-Man; `random` picks randomly. Reversing 180° is only allowed when a ghost has no other move.
- `render.js`: `TILE = 20`, canvas is 560×620 (= 28×31 tiles). Walls are drawn as connecting center-lines, not filled blocks — a "wall cell" must be adjacent to another wall to render as a line.

## Spec-driven development

- The `spec` and `spec-impl` skills (`.agents/skills/`) drive the workflow. Specs live in `specs/NN-slug.md` (sequential, zero-padded). `spec-impl` requires the spec state to mean "Approved" and creates a git branch `spec-NN-slug`.
- **The repo is not a git repo yet** (`git status` fails). `spec-impl` assumes git and will need `git init` before it works.
