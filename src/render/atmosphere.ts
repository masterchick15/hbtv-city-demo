import * as T from 'three/webgpu'
import { cameraPosition, dot, exp, float, fog, max, mix, positionView, positionWorld, uniform } from 'three/tsl'

export const sunDirection = uniform(new T.Vector3(0, 1, 0))
export const sunTint = uniform(new T.Color())
export const hazeTint = uniform(new T.Color())
export const hazeDensity = uniform(.001)

// 1 when looking straight into the sun, 0 away from it.
export const sunFacing = max(dot(positionWorld.sub(cameraPosition).normalize(), sunDirection), 0)

// Haze pools near the ground and warms toward the sun, so towers separate from the skyline.
export function atmosphere() {
  const height = exp(max(positionWorld.y, 0).mul(-.011)).mul(.75).add(.35)
  const depth = positionView.z.negate().mul(hazeDensity).mul(height)
  const amount = float(1).sub(exp(depth.mul(depth).negate()))
  return fog(mix(hazeTint, sunTint.mul(.85), sunFacing.pow(5).mul(.6)), amount)
}
