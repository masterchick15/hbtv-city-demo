# New Year crowd: real GLB near-field NPC fix

## Why the previous fix was insufficient
The previous revision still built the event crowd from primitive Three.js meshes. Adjusting those primitives' proportions did not make them the same authored/rigged characters as the normal near-field GLB crowd.

## Changes in this revision
- Integrated `RealisticCrowd` into the New Year event renderer.
- Bundled the uploaded rigged `player.glb` as `public/models/characters/hbtv-player.glb`.
- Registered that model as a crowd template in `src/assets/catalog.ts`.
- Uses the model's authored `Idle`, `Walk`, and `Wave` animation clips (Wave is used for cheering when the event excitement is high).
- Up to 48 closest New Year pedestrians are replaced by rigged GLB actors.
- The procedural InstancedMesh crowd remains as a distant LOD for thousands of visitors, which avoids trying to animate thousands of skinned GLB characters simultaneously.
- If a GLB asset has not loaded yet, the procedural proxy remains visible rather than leaving a hole in the crowd.
- GLB actors are disposed when the event system is disposed.

## Important runtime requirement
The bundled `hbtv-player.glb` is local and does not require the external crowd download for the primary crowd template. The project must serve the `public/` directory normally (Vite default).

## Expected result
At close viewing distances, New Year crowd members should be actual rigged GLB characters, not the capsule/sphere procedural proxies. Distant crowd members remain lightweight instanced proxies.
