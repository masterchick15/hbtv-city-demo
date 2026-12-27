import { City, footprint, type V } from './geometry'
import { clamp, seeded, shore } from './plan'

function relief(x: number, z: number) {
  const distance = Math.hypot(x, z)
  const volume = clamp((distance - 1110) / 823, 0, 1)
  const peaks = 183 + 85 * Math.sin(x * .005 + z * .006) + 52 * Math.cos(z * .014) + 36 * Math.sin(x * .017 + z * .028)
  return Math.max(0, volume * (peaks + 14 * Math.cos(x * .062 + z * .073)))
}

function terrain(c: City) {
  const r = seeded(814)
  function point(x: number, z: number): V {
    const coastline = shore(clamp(x,-520,520)) + Math.max(Math.abs(x) - 520, 0) * .19
    return [x, z > coastline ? -8 : -.78 + relief(x, z), z]
  }
  for (let x = -2460; x < 2460; x += 60) for (let z = -2460; z <= 960; z += 60) {
    const a = point(x, z), b = point(x, z + 60), d = point(x + 60, z), e = point(x + 60, z + 60)
    const h = a[1] + r() * 35
    const tint = h > 240 ? 0x556b83 : h > 74 ? 0x3f5a6a : h > 43 ? 0x354d56 : 0x2a483e
    c.face([a, b, e, d], tint)
  }
}

// Low-cost distant fabric keeps views across the boundary grounded without
// adding any new walkable parcels to the seven-district plan.
export function skyline(c: City) {
  terrain(c)
  const r = seeded(351)
  const colors = [0x394755, 0x475063, 0x616779, 0x506572, 0x646977]
  for (let i = -19; i <= 19; i++) {
    for (let j = -21; j <= 5; j++) {
      if (Math.abs(i) <= 8 && j > -8) continue
      const x = i * 67, z = j * 67
      if (Math.hypot(x,z) > 1610) continue
      const density = Math.sin(i * 2.1 + j * .68) + Math.cos(j * 2.3 - i * .71)
      const count = r() < .6 ? 2 : 4
      if (i % 2 === 0) {
        c.flat(x + 30, -.36, z, 6, 67.1, 0x34383c)
        c.flat(x + 32, -.28, z, .86, 60, 0xfcad5e, 'light')
      }
      if (j % 2 === 0) {
        c.flat(x, -.4, z - 30, 67.1, 7, 0x444140)
        c.flat(x, -.27, z - 32, 61, 1, 0xff9753, 'light')
      }
      if (density < -.8) continue
      for (let k = 0; k < count; k++) {
        const a = x + (k % 2 ? -1 : 1) * 14, b = z + (k >= 2 ? -1 : 1) * 14
        const w = 13 + r() * 12, d = 15 + r() * 11
        const h = relief(a,b) + 7 + r() * 29 + Math.max(0,density - .52) * r() ** 2 * 75
        const shape = footprint(a, b, w, d)
        const color = colors[Math.floor(r() * colors.length)]
        if (h > 45) {
          c.skin(shape, shape, -1, h, color, 'skyline', 19)
          c.cap(shape, h, color)
          if (h > 80) c.box(a, h + .36, b, w * .27, .64, d * .25, 0x7db3d6, 'light')
        } else {
          c.box(a, h * .5 - 1, b, w, h, d, color)
          if (r() < .66) c.box(a, h - 4, b, w + .3, 1, d + .3, 0xbf905a, 'light')
        }
      }
    }
  }
  for (let j = 0; j < 1490; j++) {
    const side = j % 2 ? 1 : -1
    const x = j < 710 ? (r() - .5) * 1320 : side * (526 + 74 * r())
    const z = j < 710 ? -457 - r() * 81 : -465 + r() * 887
    const h = 6 + r() * 10.2
    c.orb(x, 2, z, h, h * .7, h, j % 3 ? 0x2a5234 : 0x457935, 'stone', true)
  }
}