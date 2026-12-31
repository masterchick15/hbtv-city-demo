# HBTV traffic and vehicle fixes

Changes in this source package:
- Ambient traffic now loads the existing `/models/vehicles/black-sedan.glb` and
  `/models/vehicles/black-coupe-suv.glb` assets instead of drawing procedural NPC cars.
- NPC instances receive independently randomized body paint colours.
- Player vehicle collisions now resolve against NPC traffic using a vehicle-sized
  horizontal collision radius, preventing the player from driving through traffic.
- Player GLB wheel assemblies are discovered by node name and driven by vehicle
  wheel spin and steering state when the GLB exposes separate wheel nodes.
- Low-profile player vehicle driver seat offsets have been lowered independently;
  SUV seating remains unchanged.

No new files were added to `public/`. The existing public vehicle GLBs are still
required at their current paths. Keep your existing `public/` folder when applying
this source update.

Validation:
- Source-level inspection and archive checks performed.
- `npm ci` did not complete within the available execution window, so a Vite
  production build could not be run in this session.


## Follow-up correction from in-game screenshot
- Hypercar GLB orientation changed from 180 degrees to its unrotated source orientation; the screenshot showed its visual nose opposite the vehicle simulation direction.
- Removed unsafe name-based wheel animation. Only the sedan exposes four clearly named, separate wheel pivot groups (`Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR`); those are animated. Other supplied GLBs have merged, unnamed or incomplete wheel assemblies, so the patch intentionally avoids rotating guessed nodes that caused detached/misaligned wheels.
- Driver avatar now uses the procedural seated pose unless the character GLB actually contains a dedicated driving/seated animation clip. A standing idle clip is no longer played inside a car.
- Lowered the low-profile vehicle seat anchors further; SUV anchor remains unchanged.
- These are source-level corrections. Please verify the hypercar's forward direction and seating in the running app because model-to-world orientation and seat fit ultimately need an in-game visual check.
