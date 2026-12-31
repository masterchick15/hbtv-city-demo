# HBTV Media City — Visual Upgrade (Stages 01–03)

This update preserves the existing vanilla Three.js WebGPU architecture and city simulation. It does not replace the city layout, district construction, traffic, metro, navigation, or interaction systems.

## Stage 01 — Materials and color response

- Reduced road clearcoat and reflectivity so asphalt reads as bitumen rather than polished plastic.
- Reduced the strength and contrast of procedural wet patches; wet areas remain visible without turning the whole road into a mirror.
- Increased pavement roughness and reduced metalness to better match stone/concrete paving.
- Reduced excessive stone normal intensity and metalness.
- Recalibrated car paint away from highly metallic, mirror-like paint.
- Made the shared glass material less mirror-like and more neutral.
- Reduced the office/storefront glazing metalness and clearcoat.
- Reduced post-process saturation, vignette and contrast-curve strength. This preserves the existing dusk/night palette while reducing the highly processed, animated-game appearance.
- Reduced GTAO radius/strength and bloom contribution slightly to avoid dirty halos and exaggerated glow.

## Stage 02 — Architecture and facade palette

- Replaced the strongly blue/pastel facade tint palette with lower-chroma architectural glass and mineral neutrals.
- Changed default trim and facade accent materials to more restrained metal/stone tones.
- Reduced the thickness and visual prominence of selected procedural facade fins and bands.
- Kept the existing procedural facade patterns and building geometry so all current districts continue to construct as before.

## Stage 03 — Player character model support

- Added an optional rigged GLB character path at `public/models/characters/player.glb`.
- Uses Three.js `GLTFLoader` and `SkeletonUtils.clone` so skinned meshes and skeletons are cloned correctly for the local player and remote players.
- Normalizes model height to 1.82 m, grounds it at y=0, enables mesh shadows, and uses available Idle/Walk animation clips.
- The current procedural avatar remains as an automatic fallback when the GLB is not supplied or cannot be loaded.
- Model requirements and orientation/animation naming are documented in `public/models/characters/README.md`.

## Asset limitation

No licensed, realistic human character model was included in the supplied project archive. The source now supports a rigged GLB model, but the player will continue to use the procedural fallback until a suitable `player.glb` is added. The NPC crowd is still the existing instanced procedural crowd; the dedicated rigged NPC crowd replacement belongs to the next character/population stage.

## Validation

The project was not build-tested in this environment because dependencies could not be installed within the available execution window. Run `npm ci` followed by `npm run build` locally. No `node_modules` or `.git` directory is included in the delivery ZIP.
