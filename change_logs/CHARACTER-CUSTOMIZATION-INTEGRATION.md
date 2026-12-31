# HBTV Media City character customization integration

## What changed
- Replaced the old three-field appearance selector in `src/online/online.ts` with a four-category selector: Upper, Lower, Shoes and Hair.
- Added six selectable geometry variants per category and six fixed colour swatches per category.
- Persisted the selection in `localStorage` under `hbtv.character.v1`.
- Updated the multiplayer join payload and server-side validation to carry all eight appearance fields.
- Switched `src/sim/avatar.ts` to `/models/characters/male-character-modular.glb`.
- Added per-avatar material cloning, mesh visibility switching and independent material recolouring while retaining the GLB's animation clips and skeleton.

## New model asset
`public/models/characters/male-character-modular.glb`

The GLB was inspected: it contains one skin/armature, the 24 named clothing/shoe/hair variant nodes expected by the customization code, and the clips Idle, Walk, Run, Sprint, TurnLeft, TurnRight, Jump, JumpInPlace and Wave.

## Notes / validation limits
- The supplied application archive did not include `package.json`, `tsconfig.json`, or installed dependencies. Therefore a TypeScript or production build could not be run from this archive.
- `node --check server/room.mjs` passed.
- GLB node-name and animation checks passed.
- The existing application uses a DOM-based multiplayer appearance dialog. The replacement follows that architecture and applies the chosen look to the in-world player avatar. It does not introduce a second WebGL preview renderer, so the existing WebGPU renderer remains untouched.
- Verify the character's facing direction, fit/scale, body-part visibility and clothing deformation in the full project runtime before release.
