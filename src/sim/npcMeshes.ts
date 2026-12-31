/** Faceted low-poly body parts. Each fits a 1×1×1 box, so instance scale = real size in metres. */
import * as T from 'three/webgpu'

const facet = (g: T.BufferGeometry) => {
  const flat = g.index ? g.toNonIndexed() : g
  flat.computeVertexNormals()
  return flat
}
const lathe = (profile: number[][]) =>
  facet(new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), 8, Math.PI / 8))

/** Wide at the joint (top), muscle swell, narrow wrist/ankle. */
export const limbShape = () => lathe([[0, -.5], [.3, -.48], [.33, -.3], [.48, .14], [.5, .3], [.38, .48], [0, .5]])
/** Hips, waist, chest, sloped shoulders, collar. */
export const torsoShape = () => lathe([[0, -.5], [.39, -.47], [.34, -.2], [.43, .14], [.5, .31], [.44, .41], [.18, .5], [0, .5]])
/** Skull with a tapered jaw and chin. */
export function headShape() {
  const g = new T.IcosahedronGeometry(.5, 1), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    if (y < 0) p.setXYZ(i, p.getX(i) * (1 + y * .65), y, p.getZ(i) * (1 + y * .3))
  }
  return facet(g)
}
