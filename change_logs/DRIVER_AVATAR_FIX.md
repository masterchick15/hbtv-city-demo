# HBTV Media City — Driver Avatar Fix

## Behaviour
- In third-person driving, the existing player avatar is re-parented to the active vehicle group and positioned at the driver's seat.
- The avatar therefore follows vehicle translation, heading, pitch and roll without a second world-space position update.
- In first-person and aerial views, the driver body is hidden to avoid obstructing the camera.
- On exiting the vehicle, the avatar is re-parented to the city scene and normal on-foot movement resumes.
- The procedural fallback avatar bends its arms toward the steering wheel and folds its legs into the footwell.
- If the player GLB contains an animation named with `drive`, `driv`, `steer`, `sit` or `seated`, that clip is selected while driving.

## Asset requirement
For a rigged custom player GLB to look naturally seated, it should include a seated/driving animation clip (or a compatible seated pose). If it only contains standing/idle/walk clips, the system can attach it to the seat but cannot invent a convincing seated skeletal pose. In that case, add a driving clip in Blender or provide the rigged source so it can be authored/retargeted.

## Seat calibration
The initial seat placement uses the existing `VehicleSpec.seatY` and `VehicleSpec.seatZ` values plus a driver-side X offset of `-0.38`. Different cockpit layouts may require per-vehicle calibration. The values are intentionally centralised in `Avatar.updateDriving()` for easy adjustment.

## Validation
The source changes and supplied vehicle GLBs are included. A production Vite/TypeScript build was not run in this environment because the project dependencies are not installed here. Run `npm ci` and `npm run build` locally, then test the driver position in each vehicle.
