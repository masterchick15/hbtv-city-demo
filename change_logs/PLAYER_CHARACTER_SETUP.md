# HBTV player character integration

## Required asset location

Copy the supplied model to:

```text
public/models/characters/player.glb
```

The application loads it at runtime from `/models/characters/player.glb`. The GLB is intentionally not embedded into the source bundle.

## What is now used

- `src/sim/avatar.ts` renders the GLB as the player and remote multiplayer characters.
- The old procedural body, capsule limbs, generated head/hair and procedural walking pose have been removed.
- The GLB is loaded once and skeleton-cloned for each character. Materials are cloned per character so players can customize their appearance independently.
- Animation clips are selected by name: `Idle`, `Walk`, `Run`, `Sprint`, and `Jump`. `Jump` is configured as a one-shot action.
- `Explorer.restyle()` now updates the existing GLB instance rather than deleting and recreating the avatar.

## Current customization limits

The supplied `player.glb` has one skinned mesh with five material regions: `MAT_SKIN`, `MAT_HAIR`, `MAT_UPPER_CLOTHING`, `MAT_LOWER_CLOTHING`, and `MAT_SHOES`. It has one hairstyle mesh and one clothing silhouette.

The current customization therefore supports: outfit presets through lower-clothing/shoe material colors, upper-clothing color, and hair color. It cannot create a different haircut, jacket/hoodie shape, or clothing geometry from this single GLB. To support real hairstyle and costume-shape switching, provide separate rig-compatible hair/clothing meshes or separate GLB variants using the same armature.

## Animation clips found in the supplied model

`Idle`, `Walk`, `Run`, `Sprint`, `TurnLeft`, `TurnRight`, `Jump`, `JumpInPlace`, and `Wave`. The current controller automatically uses the locomotion clips; turn and wave clips are available for future interaction/emote controls.

## Verification

The GLB was inspected and contains one skin, one skinned mesh, five material primitives, and nine animation clips. Make sure the public asset is present before starting the app. If it is missing or cannot be parsed, the browser console reports `[PlayerAvatar] Failed to load /models/characters/player.glb`.


## Follow-up fixes

- The imported model is rotated by 180 degrees around its local Y axis because its authored forward direction is opposite to the game's -Z-forward convention. Gameplay yaw and network yaw are unchanged.
- Material recoloring now matches normalized GLB material names (`MAT_UPPER_CLOTHING`, `MAT_LOWER_CLOTHING`, `MAT_HAIR`, `MAT_SHOES`) and updates materials through their color property without depending on a specific material subclass.
- Outfit presets recolor the existing lower-clothing and shoe regions. The upper-clothing color selector remains independent.
- These are material/color variations only. Different garment cuts, hairstyles, and accessories require additional compatible meshes or character variants.
