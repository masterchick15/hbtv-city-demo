# Character model slot

The upgraded player renderer automatically looks for:

- `player.glb` — rigged full-body player model.

This project archive does not include a third-party character model. Add a model you own or are licensed to use at the path above.

## Model requirements

- GLB / glTF 2.0, preferably embedded textures.
- Full-body humanoid mesh with a sensible real-world scale (the loader normalizes the height to 1.82 m).
- Character faces local **-Z** (the same forward direction as the existing player controller).
- Origin can be anywhere; the loader recenters the model horizontally and places its feet at ground level.
- Include animation clips named with `Idle` (or `Stand` / `Breath`) and `Walk` (or `Run` / `Move`). If only one clip exists it is used as the idle fallback.
- Use PBR materials and keep texture sizes reasonable (2K for most maps; 4K only for close-up hero assets).

If the file is absent or fails to load, the existing procedural character remains active. This keeps the project playable while the licensed model asset is being prepared.
