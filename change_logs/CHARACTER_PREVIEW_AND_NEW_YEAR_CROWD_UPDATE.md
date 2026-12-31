# HBTV City — character preview and New Year crowd update

## Character entry screen
- Replaced the chess-piece placeholder with a dedicated WebGPU preview canvas.
- Preview uses the existing `Avatar` class and the same modular character asset path as the in-city player: `/models/characters/male-character-modular.glb`.
- The preview avatar receives the current saved look and updates immediately when a clothing variant or colour swatch changes.
- The actual player avatar is also restyled, so the submitted/joined character matches the preview.
- Added a slow idle turn so the player can inspect the appearance before joining.
- Translated the category tabs, clothing options, shoe options, hairstyle options and colour names into Vietnamese.
- Preview renderer is disposed when the player joins, chooses solo play, or the online system is disposed.

### Required model asset
The modular character model is expected to remain in the user's local project at `public/models/characters/male-character-modular.glb`; it is intentionally not bundled in this source ZIP. The browser URL is `/models/characters/male-character-modular.glb`. The preview and in-city player both load the same model through one shared path constant. No replacement GLB is required or added.

## New Year crowd schedule
The full candidate crowd is prepared once, then the active population grows in 10-minute steps. Every active event pedestrian is rendered through `Population.person()` and the existing shared MobileBatch geometry/materials.

| Local time (GMT+7) | Central District | Stadium |
|---|---:|---:|
| 22:00 | 1,000 | 50 |
| 22:10 | 1,444 | 156 |
| 22:20 | 1,889 | 261 |
| 22:30 | 2,333 | 367 |
| 22:40 | 2,778 | 472 |
| 22:50 | 3,222 | 578 |
| 23:00 | 3,667 | 683 |
| 23:10 | 4,111 | 789 |
| 23:20 | 4,556 | 894 |
| 23:30 onward | 5,000 | 1,000 |

- The crowd count stops increasing at 23:30.
- Removed the New Year 350-person proximity cap and proximity culling for event pedestrians.
- Increased shared instanced batch capacities for the full 6,000-person event crowd.
- Event pedestrians still use the normal city NPC geometry, clothing, skin, hair and materials; no separate event NPC model or GLB renderer is introduced.
- The 9 stage performers also use the normal NPC renderer.

## Validation
- Source-level checks passed for the schedule wiring, removal of the separate event crowd renderer, shared NPC rendering and translated customization labels.
- A TypeScript check was attempted, but the archive has no `package.json`, installed dependencies or `@webgpu/types`; the full application build and browser rendering could not be run here.

## Preview loading reliability update
- Corrected the shared asset URL constant to `/models/characters/male-character-modular.glb`.
- `Avatar` now exposes a `ready` promise so the preview waits for the real model before declaring the preview active.
- Preview camera framing is calculated from the loaded model's actual bounding box, rather than assuming the model is centered at a fixed origin.
- If loading fails, the left panel now displays the actual loading error and expected asset URL instead of silently remaining blank.
