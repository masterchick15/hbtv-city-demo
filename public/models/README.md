# HBTV Media City — Realistic GLB assets

Run `npm run assets:download` from the project root to fetch the CC0 model set used by the new asset adapters.

| File | Use | Source | License |
|---|---|---|---|
| `characters/player.glb` | Third-person player | Tevy Casual Walker LOD0 | CC0 1.0 |
| `characters/casual-walker.glb` | Crowd variation | Tevy Casual Walker LOD1 | CC0 1.0 |
| `characters/road-worker.glb` | Crowd variation | Tevy Road Worker LOD1 | CC0 1.0 |
| `characters/hiker.glb` | Crowd variation | Tevy Hiker LOD1 | CC0 1.0 |
| `vehicles/black-sedan.glb` | Near-field traffic sedan | Mint Black Luxury Car | CC0 1.0 |\n| `vehicles/black-coupe-suv.glb` | Near-field traffic SUV | Mint Black Coupe SUV | CC0 1.0 |\n| `vehicles/matte-black-coupe.glb` | Near-field traffic coupe | Mint Matte Black Coupe | CC0 1.0 |
| `vegetation/coconut-palm.glb` | Palm replacement | Mint Coconut Palm Tree | CC0 1.0 |\n| `buildings/glass-skyscraper-tower.glb` | Selected generic office-tower replacement | Mint Glass Skyscraper Tower | CC0 1.0 |

The crowd uses a maximum of 48 animated near-field models. Distant pedestrians retain the existing instanced crowd as a low-cost LOD. Near traffic uses the GLB sedan; distant traffic retains the existing procedural fleet.

A small deterministic subset of generic office towers also switches to the authored glass-tower GLB; the HBTV landmark and other building footprints remain unchanged.\n\nThe player model is loaded by `src/sim/avatar.ts`. The palm asset replaces the procedural palm whenever it is present. If any file is missing or cannot be loaded, the original procedural fallback remains available.

All source assets are identified as CC0 1.0 on their source pages. Keep the source and license information with the project.


## Source pages

- Tevy Casual Walker: https://tevy.dev/models/casual-walker
- Tevy Road Worker: https://tevy.dev/models/road-worker
- Tevy Hiker: https://tevy.dev/models/hiker
- Mint Black Luxury Car: https://mint.gg/free-3d-models/black-luxury-car
- Mint Black Coupe SUV: https://mint.gg/free-3d-models/black-coupe-suv
- Mint Matte Black Coupe: https://mint.gg/free-3d-models/matte-black-coupe
- Mint Coconut Palm Tree: https://mint.gg/free-3d-models/coconut-palm-tree
- Mint Glass Skyscraper Tower: https://mint.gg/free-3d-models/glass-skyscraper-tower
