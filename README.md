# HBTV Media City

This is a procedural Three.js r188 city and an interactive React site map. The live game uses **WebGPU only**. The interface opens on an illustrated district selector, not a live frame. Choose a district and press **Explore District** to enter in third person. Press **C** on the overview for the live aerial camera.

## Run locally

Use Node.js 20.19+ or 22.12+ and npm. From the project root:

```sh
npm ci
npm run dev
```

Open the localhost address printed by Vite on a browser/device that supports WebGPU. Allow hardware acceleration. Use HTTPS when hosting on another machine, including testing on a phone. No API keys, DCC tools, GLB assets or external services are needed.

```sh
npx tsc --noEmit
npm run build
npm run preview
```

Serve the **whole** `dist/` directory at the site root, including `art/`, `views/` and `mark.svg`. The existing Vite configuration inlines application code and CSS but the image files are loaded separately. Opening the HTML with a file URL is not supported.

## Explore

| Control | Action |
| --- | --- |
| Overview | Select a pin, use the left/right arrows or press 1 to 7. Click **Explore District** to walk or **Drive Car** (`V`) to launch behind the wheel. |
| W A S D | Walk on foot, drive/brake/reverse in a car, or pan the aerial view. |
| Shift | Sprint on foot or engage Sport+ boost while driving. |
| Space | Jump on foot or engage the handbrake to power-slide / drift while driving. |
| V | Instantly summon & enter a sports car anywhere on the street (or exit if already driving). |
| E / F | Enter a nearby parked car (`HBTV GT Apex`, `Valkyrie Hyperion`, `Riviera Cabrio`, `Sovereign G-Lux`, `Metro Sport GT`), exit your car, or use lifts/exhibits (`E`). |
| X / P | Cycle between the 5 exotic/luxury vehicle classes (`X`) or respray metallic clearcoat paint (`P`) while driving. |
| C | Cycle Third-Person (Chase), First-Person (Cockpit with digital gauges, GPS screen & rotating wheel), and Aerial cameras. |
| R / L / G | Cycle in-car GTA Radio stations (`R`), toggle high-beam xenon headlights (`L`), and honk the dual-tone horn (`G`). |
| M | Open the city map. Fast-travel on foot, click **Drive in District**, or travel to any Metro station. |
| T | Choose daylight (`10:00`), sunset (`18:30`) or night (`22:00`). |
| H | Toggle the HUD. |
| F3 or backquote | Toggle developer diagnostics. Also available from Settings. |
| Escape | Release mouse lock, close a panel, or return to the overview. |
| Touch | Drag the live view to look, use the left stick to walk/steer/accelerate, and tap the HUD Drive, Camera, Jump or Drift buttons. |

The map pauses the live simulation. The sound button enables optional synthesized ambience. If pointer capture is blocked by the browser or embedding policy, drag or use the arrow keys.

### Short tour

1. From Central Plaza, walk around the fountain toward the Grand Mall entrance. Use **E** for the rooftop stadium. Use it again to return. The separate ground stadium is in Sports. The Grand Hotel has a different lift to a pool terrace.
2. Press **M**, choose **Metro**, select a station, then **Travel to station**. Press **E** by the lift. On the platform, **E** boards a stopped train or waits and automatically boards the next one. Use the outside edge for the street lift instead. On board, **E** requests the next stop or exits immediately if the doors are open. After alighting, **E** returns to street level.
3. Try the Sports football zone: face the goal, aim away from the moving red keeper and press **E**. In Entertainment, visit the museum's open exhibition arcade and press **E** at a display. In Leisure, walk onto the marina piers and visit the illuminated clubs at night.

## Layout and code

The two supplied images show the same north-up masterplan. There were no `inspect_sequence_1` through `inspect_sequence_13` files, CAD survey or existing city model in the project. Accordingly the street and parcel boundaries, exact stop angles, architecture and names beyond the supplied requirements are design approximations, not measurements or certified planning data.

One unit is one metre. The center is `(0, 0)` in the XZ plane. Positive X points east, negative Z points north, Y points up. The planning envelope is 1,040 by 910 m. The waterfront indents the southern edge. Figures below are district land targets, not building footprints or floor areas. The rooftop pitch shares the tower parcel.

| Clockwise order | Area target | Placement and major features |
| --- | ---: | --- |
| Central | 13.5 ha | Core and north; tower, rooftop stadium, Grand Mall, plaza fountain, boulevard, HQ, executive offices, innovation center |
| Sports | 12.5 ha | Northeast; independent stadium, academy, two training pitches, indoor arena, Hall of Fame, medicine, sports science and Fan Plaza |
| Hospitality | 8.5 ha | East; Grand Hotel, rooftop pool and bar, cabanas, residences, spa, dining and events |
| Leisure & Lifestyle | 14.5 ha | Southeast and water; park, Festival Garden, fashion and food streets, nightlife, marina and clubhouse |
| Talent | 8.5 ha | Southwest; controlled residential A, production B, public merchandise and events C |
| Entertainment | 9.5 ha | West; Concert Hall, convention center, esports venue, Livehouse, museum and plaza |
| Media | 10.5 ha | Northwest; studios, broadcast towers, newsroom, manufacturing, gallery, technical facilities and loading bays |

The reference targets total 77.5 ha for parcels, 10.5 ha for shared infrastructure and 6.64 ha for water. The distant skyline and hills provide context only and are not additional playable districts. The 222 m radius elevated Circle Line has seven stations and five trains. The model uses a nine-second dwell and sixteen-second run per leg. The timetable is shared by train positions, passengers, HUD and boarding logic.

**Traffic drives on the right** (keep right, as in the USA and Vietnam). All 116 AI cars are bucketed into per-lane queues along the six busiest avenues so they follow the car ahead with a speed-based safe following gap, easing smoothly to a stop rather than popping. Four distinct body styles — sedan, hatchback, SUV and cargo van — are lofted from separate cross-sections and drawn through per-variant instanced batches, so the fleet reads as a real mixed urban traffic mix rather than identical clones. A `scripts/validate.mjs` assertion derives the lateral side of every AI car from its own heading vector and fails the suite if any of them would drive on the left.

- `src/App.tsx` and `src/ui/`: entry point, overview, minimap, travel, in-game HUD, diagnostics and compatibility screens.
- `src/city/plan.ts`: coordinate convention, landmarks, stations, route, roads and shoreline. `world.ts` composes the generators.
- `src/city/geometry.ts`, `materials.ts` and `architecture.ts`: instanced construction, merged surfaces, procedural texture sheets, signs, building profiles, entrances and rooftop details. District-specific assemblies are separate files in the same folder.
- `src/city/spatial.ts`: spatial grid, doorway triggers, obstacle tests and safe spawn search. `roads.ts`, `streetscape.ts`, `landscape.ts` and `marina.ts` handle public space.
- `src/sim/`: controls, player and camera, skeletal joint motion, transit timing, interaction state, traffic, crowds and audio. `src/city/metro.ts` builds the elevated route, stations and moving train bodies.
- `src/render/`: WebGPU initialization, light presets, shadows, HDR environment, water and postprocessing.

## WebGPU implementation

`src/render/gpu.ts` checks for a secure context, `navigator.gpu`, an adapter, a WebGPU canvas context and a device. It creates `three/webgpu`'s `WebGPURenderer` with that explicit device and context, disables r188's implicit fallback callback and awaits `init()`. It rejects any backend that does not report `isWebGPUBackend` and match the supplied device. Application code never starts a WebGL renderer. Initialization errors, uncaptured GPU errors and device loss lead to a compatibility message. Keep the lockfile version when reproducing this; recheck the fallback hook on Three upgrades.

The renderer uses metallic/roughness materials, a procedural half-float radiance panorama for specular lighting, directional and hemisphere lighting, distance fog and ACES filmic tone mapping. TSL drives animated normal maps, the harbor reflector and a postprocessing chain with bloom, color adjustment, vignette and FXAA. Night illumination uses emissive occupancy maps, signs, lit architectural trims and localized glow geometry rather than thousands of point lights. Geometry is grouped into shared material batches, instanced solids, spatial tiles and distance-limited detail. The shadow camera follows the player at street scale and covers the site in aerial mode.

Balanced is the standard live preset. High increases resolution, shadow extent and water reflections. Eco reduces resolution and draw distance and omits shadow mapping, planar reflection and postprocessing. Software WebGPU adapters default to Eco. F3 reports the actual live backend, adapter metadata when exposed, FPS, frame duration, draw calls, triangles, scene objects, static pieces, location and Metro state. Statistics are frame counters, not GPU timestamp queries.

## Compatibility and limitations

- When no adapter is available, the map remains usable and explicitly reports **WebGPU unavailable**. Explore District opens an illustrated guide. **360 Tour** and the map's capture buttons display still panoramas made with the actual WebGPU build. Drag or use the arrow keys to look around. This is image viewing, not gameplay; no live walking, boarding or simulation runs here. The overview, loading images and district guides in `public/art/` are artistic interpretations, not screenshots.
- Procedural geometry and people are stylized. The implementation does not reproduce photographic detail, surveyed boundaries or exact quantities of floor area. It is an exterior-focused experience. Entries without implemented interiors explain access; lifts and footbridges use transitions, not continuous interior simulation. The hotel terrace and stadium bowls are bounded walkable areas. Private Talent facilities stay gated.
- The museum dates the founding to 2022 as specified. Its six pictures are illustrative reconstructions, not authentic HBTV archives. No official photos, trophy inventory or verified event history were supplied.
- Pedestrians, boarding, cars and the football activity are lightweight simulations. There is no city-scale pathfinding, drivable vehicle physics, marine navigation or complete football match. The navigation collision grid covers major structures, controlled areas and water boundaries, not every piece of furniture or moving entity.
- Browser GPU support and speed vary. Shader preparation can take several seconds. Software Vulkan is useful for validation but is not a real-time performance target. Physical-device frame rates have not been benchmarked. The debug panel distinguishes a software adapter when the browser discloses it.

## Verification and regeneration

Install Playwright Chromium for the optional tests. These are not required to run the city.

```sh
npx playwright install chromium
node scripts/validate.mjs
node scripts/validate.mjs --gpu
```

The first script invocation runs deterministic browser-side checks for all travel locations, both stadium entrances, the hotel terrace, museum, gates, jumping, water and building collisions, cycle closure, and the full boarding and exit sequence at every station. It also checks the no-WebGPU preview. The `--gpu` check additionally requires a WebGPU-capable browser environment and checks actual renderer diagnostics, cameras and Metro access. The scripts accept optional environment-specific Chromium options in `BROWSER_FLAGS`. A headless browser may expose no adapter even when an ordinary hardware-accelerated browser can run the city.

The still viewer uses `public/views/*.webp`, each a sheet of six square camera captures. `src/ui/views.ts` lists camera poses. `node scripts/panoramas.mjs` rebuilds these on a WebGPU-capable test configuration. Supply individual view identifiers after the command to regenerate a subset. No panorama processing is required for gameplay.
## 01 Central District — Shopping Boulevard tenants

The 12 existing boulevard storefronts are retained in place and assigned a proposed real-world tenant mix: Starbucks, Pizza 4P's, McDonald's, 7-Eleven, MINISO, Nike, Highlands Coffee, KFC, Circle K, LEGO Store, Apple Store, and Samsung. The electronics lineup explicitly includes Apple Store and Samsung; FPT Shop is not included. Storefront fascia signage is generated through the in-engine sign atlas, with a procedural Apple silhouette and wordmark for Apple Store. Brand accent colours are applied to each shop's entrance and facade lighting. These are fictional proposed tenants, not claims of commercial affiliation or tenancy agreements.

## Leisure District nightlife refinement

The 04 Leisure & Lifestyle District now has a dedicated HBTV Sky Club landmark with a procedural rooftop infinity pool, DJ booth, cabanas, glass balustrades, gold/magenta crown lighting, a large pedestrian forecourt, and distinct Nightclub & DJ and Live Music Lounge buildings. The eastern frontage contains separate Gentlemen's Club, Strip Club, Soapland & Massage Spa, and Hostess & Karaoke Club venues, each represented as an adults-only (18+) destination in the district guide. All structures, pool surfaces, signage, and lighting are generated with the existing Three.js procedural city geometry; no static scene image or imported 3D building assets are used.

Roadside streetlight and traffic-signal placement now checks the complete road network before placing poles. At junctions, fixtures are moved farther onto the verge when possible and omitted if no clear position exists, preventing poles from spawning in perpendicular road lanes.

The project continues to use the existing `three/webgpu` `WebGPURenderer` path (Three.js r188) and its current renderer initialization and backend verification. See the [Three.js WebGPURenderer manual](https://threejs.org/manual/pages/webgpurenderer.html).

### HBTV Nightlife District LED landmark update

The HBTV Sky Club frontage now includes an oversized `HBTV NIGHTLIFE DISTRICT` LED identity wall, framed in gold and magenta, alongside a dedicated campaign display with a stylized, fully clothed adult fashion figure. Both displays are constructed procedurally in `src/city/leisure.ts` using the existing Three.js scene geometry and materials; no external 3D assets or generated image textures are required.

## 04 Leisure District — LED billboard and real-image insertion points

The Sky Club's three facade display panels are authored in `src/city/leisure.ts` inside `nightlife(c)`:

- Portrait campaign/photo screen: `c.plaque('', 350, 16.2, screenZ, 17.4, 17.4, ...)`.
  Replace this blank panel with your real image texture/quad. The nearby `REAL IMAGE INSERTION POINT` comment marks the exact location.
- Main district billboard: `HBTV NIGHTLIFE DISTRICT`.
- Secondary promotion billboard: `HBTV SKY CLUB • AFTER DARK`.

The LED pixel matrix, scan lines, glow and sign-atlas styling are implemented in `src/city/materials.ts` inside `Palette.sign(text)`.

### Real brand logo insertion points

- `src/city/central.ts` → `boulevard(c)`: each Shopping Boulevard tenant has a `REAL BRAND LOGO PLACEHOLDER` comment. Add the official logo artwork to the corresponding storefront facade here.
- `src/city/architecture.ts` → `entrance(...)`: shared entrance signage placeholder for venues and shops throughout the city.
- `src/city/architecture.ts` → `building(...)`: high-rise identity panel placeholder for anchor-tenant/tower logos.

These are intentionally comments only; no external logo files or image assets have been added.
