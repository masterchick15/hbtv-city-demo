# Player vehicle GLB integration fixes

## Fixes in this revision

1. Generated/procedural vehicle visuals are isolated under `proceduralRoot`.
   When the GLB loads successfully, that entire root is hidden. This includes
   generated body panels, cabin, steering wheel, wheel pivots and rear calipers.
   Physics, vehicle root, shadow and light-pool effects remain active.
2. The supplied GLB is rotated 180 degrees around local Y before bounds fitting.
   The current vehicle simulation treats local -Z as the vehicle nose/forward
   direction, while the supplied vehicle assets face local +Z.
3. The GLB is mounted under its own `glbRoot`, so the procedural fallback can
   remain fully hidden while the GLB receives the same pitch/roll body motion.

## Important

The GLB wheel meshes are still static. This patch does not yet identify and
animate each model's wheel nodes or steering pivots. Vehicle physics and
directional movement are unchanged.

## Validation

The source and assets are packaged. A Vite build could not be run in this
environment because the local `node_modules/.bin/vite` executable is absent.
Run `npm ci` followed by `npm run build` in the project environment.
