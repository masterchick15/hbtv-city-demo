# New Year crowd fix: reuse the normal NPC renderer

The New Year event no longer creates its own character meshes and does not load or apply GLB characters.

## Architecture
- `src/events/newYear.ts` now only generates event pedestrian positions, headings, phases and performer flags.
- `src/sim/game.ts` passes that event pedestrian list to the existing `world.crowd` Population instance.
- `src/sim/population.ts` renders event pedestrians through the exact same private `person()` character builder used for everyday city pedestrians.
- Both normal and event pedestrians share the same `MobileBatch` instances, geometry, materials, body proportions, clothing/skin/hair palettes and draw calls.
- Event-only motion is expressed through the existing procedural walk/limb motion input; it does not create a second character model.
- The event renderer limits nearby event pedestrians to 500 (220 in Eco quality) to stay within the existing shared batch capacities. The event crowd's positions remain generated at the original density.

No GLB asset is added or used by the New Year event.
