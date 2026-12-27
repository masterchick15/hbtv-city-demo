import { rails } from './architecture'
import { City, champagne, cyan, footprint, golden, ink, porcelain, silver, warm, xyz } from './geometry'
import { bench, cafe, palm, streetlight, tree } from './landscape'
import { piers, shore, type Point } from './plan'
import { direction, ribbon } from './roads'
import { offset } from './spatial'

function yacht(c: City, x: number, z: number, scale: number, yaw: number, navy: boolean) {
  const p = (dx: number, dz: number) => offset(x, z, dx * scale, dz * scale, yaw)
  const y = (dy: number) => -1.28 + dy * scale

  // Sleek raked superyacht hull profile + aft teak swim platform
  const hull = (s: number): Point[] => [
    [-11.8, -2.35], [-8.2, -3.05], [-1.5, -3.15], [4.5, -2.85], [9.4, -1.55],
    [13.2, 0], [9.4, 1.55], [4.5, 2.85], [-1.5, 3.15], [-8.2, 3.05], [-11.8, 2.35],
  ].map(([a, b]) => p(a * s, b * s))

  const swim = [[-13.4, -2.05], [-11.5, -2.3], [-11.5, 2.3], [-13.4, 2.05]].map(([a, b]) => p(a, b))
  c.slab(swim, y(.12), y(.34), porcelain)
  c.cap(swim, y(.36), 0xf0d7b8, 'teak')

  // Underwater turquoise yacht transom glow
  const [sternX, sternZ] = p(-13.2, 0)
  c.flat(sternX, -1.21, sternZ, 9.5 * scale, 11.5 * scale, cyan, 'halo', yaw)

  c.skin(hull(.78), hull(1.02), y(-1.05), y(1.22), navy ? 0x132c48 : 0xf4f5f7, 'carPaint')
  c.skin(hull(1.025), hull(1.025), y(1.04), y(1.16), golden, 'metal')
  c.slab(hull(1.01), y(1.22), y(1.56), porcelain)
  c.cap(hull(.92), y(1.59), 0xf2dbc0, 'teak')

  // Swept two-tier glass salon & flybridge superstructure
  for (let j = 0; j < 2; j++) {
    const pt = p(-.6 - j * 1.35, 0)
    const lo = y(1.59 + j * 1.78), hi = y(2.96 + j * 1.72)
    const w = scale * (13.6 - j * 5.8), d = scale * (4.72 - j * 1.05)
    const a = footprint(...pt, w, d, 1.6 * scale, yaw, 6)
    const b = footprint(...p(-1.05 - j * 1.35, 0), w * .78, d * .86, 1.5 * scale, yaw, 6)
    c.skin(a, b, lo, hi, 0x0f1f30, 'glass')
    const overhang = footprint(...p(-1.1 - j * 1.35, 0), w * .88, d * .94, 1.6 * scale, yaw, 6)
    c.slab(overhang, hi, hi + .34 * scale, porcelain, 'carPaint')
    c.skin(overhang, overhang, hi + .04 * scale, hi + .14 * scale, warm, 'light')
  }

  // Swept radar arch, satcom domes & navigation mast
  const a = p(-2.2, 0), b = p(-3.1, 0)
  c.beam(xyz(a, y(5.02)), xyz(b, y(7.55)), .12 * scale, .28 * scale, porcelain, 'carPaint')
  for (const s of [-1.1, 1.1]) {
    const [dx, dz] = p(-2.1, s)
    c.orb(dx, y(5.38), dz, .42 * scale, .46 * scale, .42 * scale, porcelain, 'carPaint')
  }
  c.orb(b[0], y(7.62), b[1], .14, .16, .14, 0xff6248, 'light')

  c.near(() => {
    const corners = hull(.97)
    for (let i = 0; i < corners.length; i++) {
      const start = corners[i], end = corners[(i + 1) % corners.length]
      c.beam(xyz(start, y(1.6)), xyz(start, y(2.16)), .042, .042, silver, 'metal')
      c.beam(xyz(start, y(2.16)), xyz(end, y(2.16)), .048, .048, silver, 'metal')
    }
    // Bow sunpad cushions
    const [bx, bz] = p(7.2, 0)
    c.box(bx, y(1.68), bz, 3.2 * scale, .22 * scale, 2.2 * scale, 0xf5efe6, 'stone', yaw)
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const [px, pz] = p(-6.2 + i * 2.55, s * 2.98)
      c.box(px, y(.84), pz, 1.32 * scale, .28 * scale, .18, ink, 'glass', yaw)
    }
  })
}

export function constructMarina(c: City) {
  const coast: Point[] = []
  for (let x = -512; x < 512; x += 4) {
    const z = shore(x), q = shore(x + 4), angle = direction([x, z], [x + 4, q]) - Math.PI / 2
    coast.push([x, z - 11])
    if (!piers.some(p => Math.abs(p.x - x - 2) < 4)) {
      c.near(() => rails(c, [x, z - .46], [x + 4, q - .46], .07, silver, 1.04))
    }
    if (x % 20 === 0) {
      c.box(x, .55, z - .65, .42, 1.14, .42, x % 40 ? 0xd0a56f : ink, 'metal')
      c.box(x, 1.16, z - .65, .38, .18, .38, warm, 'light')
      c.flat(x, .09, z - 3, 9.5, 9.5, warm, 'halo')
      bench(c, x, z - 6, angle)
    }
    if (x % 16 === 0 && !(x > 5 && x < 59)) {
      streetlight(c, x, z - 12, 5.4, warm, angle)
      if (x > -96 && x < 335) palm(c, x + 3, z - 17, 8.8)
      else tree(c, x + 4, z - 17, 6.8)
    }
  }
  ribbon(c, coast, 12, .042, 0xffe5c7)
  for (let i = 0; i < piers.length; i++) {
    const { x, start, length } = piers[i]
    const point = start + length / 2
    c.box(x, -.3, point, 3.5, .69, length, 0x655d54)
    c.cap(footprint(x, point, 3.42, length), .054, 0xffeac6, 'teak')
    for (let j = 0; j < length; j += 10) for (const s of [-1, 1]) {
      c.column(x + s * 1.55, -.84, start + j, .18, 3.41, silver, 'metal')
      c.column(x + s * 1.55, .88, start + j, .19, .22, champagne, 'light')
    }
    for (let j = 0; j < 4; j++) {
      const s = i < 2 ? 1 : -1
      const scale = .74 + c.random() * .44
      yacht(c, x + s * (3.2 + scale * 11.2), start + 17 + j * 11.5, scale, s > 0 ? .12 : Math.PI - .14, j % 3 === 0)
    }
  }
  for (let j = 0; j < 6; j++) cafe(c, 84 + j * 7, 291, j % 2 ? 0x235a81 : porcelain)
  yacht(c, 108, 391, 1.95, -1.08, false)
  yacht(c, 197, 418, 1.65, -.81, true)
  yacht(c, 47, 435, 1.28, -2.14, false)
}
