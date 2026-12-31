# HBTV player vehicle GLB assets

The five supplied GLB files are installed here:

- `supercar.glb` -> HBTV GT Apex
- `hypercar.glb` -> Valkyrie Hyperion
- `cabrio.glb` -> Riviera Cabrio
- `suv.glb` -> Sovereign G-Lux
- `sedan.glb` -> Metro Sport GT

`src/sim/vehicles.ts` loads each model lazily when its corresponding drivable vehicle is created. The loader caches the source GLTF and clones it for each vehicle. It fits the model into the existing physics envelope while preserving the authored materials and textures.

The existing driving physics, vehicle selection, chase camera, and light-pool effects remain in place. The procedural body and procedural wheel visuals are hidden only after the corresponding GLB has loaded successfully. If loading fails, the procedural vehicle remains visible and a detailed error is printed to the browser console.

## Asset authoring notes

- Models should be Y-up, with the vehicle's longitudinal axis along local Z.
- The current fitting assumes local X is vehicle width and local Z is vehicle length.
- The model is centred and grounded automatically. Wheel animation and exact wheel-pivot matching are not yet retargeted; the uploaded GLB wheels are currently static.
