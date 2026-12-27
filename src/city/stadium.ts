import { City, champagne, cyan, ellipse, golden, ink, porcelain, silver, warm, type V, xyz } from './geometry'
import { stadiums, TAU, type Point } from './plan'
import { entrance } from './architecture'

export const roofLevel = 181
export const pitchLevel = .17

function details(c: City, roof: boolean) {
  const [x,z] = stadiums[roof ? 0 : 1]
  const y = roof ? roofLevel : pitchLevel
  const r = roof ? 60 : 74, s = roof ? 40 : 52, width = roof ? 42.5 : 52.5, depth = roof ? 27 : 34
  const count = roof ? 18 : 24
  const team = roof ? [0xb51c33, 0xd8373f, 0x922638] : [0x175598, 0x1674a9, 0x209fd6]
  c.near(() => {
    for (let j = 0; j < count; j++) {
      const h = y + 2 + j * (roof ? 16 : 25) / count
      const d = (j + .7) * (roof ? 16 : 23) / count
      const seats = roof ? 11 : 14
      for (let i = 0; i < 40; i++) for (let k = 1; k < seats; k++) {
        const a = (i + k / seats) * TAU / 40
        const rad = TAU / (40 * seats) * .4
        const p = (angle: number, dh: number, dist = d): V => [x + Math.cos(angle) * (r + dist), h + dh, z + Math.sin(angle) * (s + dist)]
        const shade = (i + j) % 8 === 0 ? porcelain : team[(i + k + j) % 3]
        c.quad(p(a - rad, .26), p(a + rad, .26), p(a + rad, .79, d + .07), p(a - rad, .79, d + .07), shade)
        c.quad(p(a - rad, .26), p(a - rad, .26, d - .31), p(a + rad, .26, d - .31), p(a + rad, .26), shade)
      }
    }
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const px = x + width * end, pz = z + depth * side
      c.column(px, y + .87, pz, .047, 1.69, porcelain)
      c.box(px + .21, y + 1.5, pz, .47, .37, .037, end === 1 ? 0xf15447 : 0xffbe3a)
    }
    for (let j = 0; j < 28; j++) {
      const a = TAU * j / 28
      const px = x + Math.cos(a) * (r - .51), pz = z + Math.sin(a) * (s - .51)
      const facing = Math.atan2(-Math.cos(a) * s, -Math.sin(a) * r)
      c.plaque(j % 2 ? 'Media City' : 'HBTV', px, y + 1.04, pz, j % 2 ? 9.2 : 4.58, 1.38, j % 2 ? porcelain : champagne, facing)
    }
  })
}

export function pitch(c: City, x: number, y: number, z: number, w: number, d: number, turn = false) {
  const a = turn ? Math.PI / 2 : 0
  const p = (i: number, j: number): Point => turn ? [x + j, z - i] : [x + i, z + j]
  const bar = (i: number, j: number, l: number, b: number, col = porcelain, h = .033) => {
    const [u, v] = p(i, j)
    c.flat(u, y + h, v, l, b, col, 'stone', a)
  }
  for (let i = 0; i < 14; i++) bar(w * ((i + .5) / 14 - .5), 0, w / 14 + .012, d, i % 2 ? 0x51ad46 : 0x399342, .01)
  for (const s of [-1, 1]) {
    bar(s * w * .5, 0, .22, d); bar(0, s * d * .5, w, .22)
    for (const f of [1, .43]) {
      bar(s * w * (.5 - .156 * f), 0, .22, d * .588 * f)
      for (const k of [-1, 1]) bar(s * w * (.5 - .078 * f), k * d * .294 * f, w * .156 * f, .22)
    }
    bar(s * w * .392, 0, .44, .44)
    const post = (j: number, h: number, back = 0) => xyz(p(s * (w * .5 + back), j), y + h)
    c.beam(post(-3.66, 2.44), post(3.66, 2.44), .16, .16, porcelain)
    for (const k of [-3.66, 3.66]) {
      c.beam(post(k, 0), post(k, 2.44), .16, .16, porcelain)
      c.beam(post(k, 0, 1.66), post(k, 2.44), .08, .08, silver)
    }
    c.near(() => {
      for (let i = 0; i <= 21; i++) {
        const j = (i / 21 - .5) * 7.32
        c.beam(post(j, 0, 1.66), post(j, 2.44), .022, .022, porcelain)
      }
    })
  }
  bar(0, 0, .2, d)
  bar(0, 0, .55, .55)
  c.ring(x, y + .042, z, d * .133, d * .133, .195, porcelain)
}

// Two distinct bowls: a roof integrated into the tower, and a free-standing arena.
export function stadium(c: City, roof: boolean) {
  const [x, z] = stadiums[roof ? 0 : 1], level = roof ? roofLevel : pitchLevel
  const rx = roof ? 60 : 74, rz = roof ? 40 : 52
  const depth = roof ? 16 : 23, top = roof ? 16 : 25, count = roof ? 18 : 24
  const band = (k: number) => ellipse(x, z, rx + k, rz + k, 80)
  const shade = roof ? champagne : cyan, trim = roof ? golden : porcelain
  c.cap(band(1), level, 0x377b40)
  for (let i = 0; i < 4; i++) c.ring(x, level + .009 + i * .002, z, rx - i * 1.28, rz - i * 1.28, 1.19, 0x36734a)
  pitch(c, x, level, z, roof ? 85 : 105, roof ? 54 : 68)
  details(c, roof)
  c.flat(x, level + .049, z, roof ? 138 : 176, roof ? 86 : 115, 0x4bed1b, 'halo')
  for (let i = 0; i < count; i++) {
    const a = i / count, b = (i + 1) / count
    const left = band(depth * a), right = band(depth * b)
    const y = level + 2 + a * top
    c.skin(left, left, y, i === 0 ? level : y - top / count, i % 8 === 0 ? shade : ink, i % 8 === 0 ? 'light' : 'stone')
    c.skin(right, left, y, y, i % 4 === 0 ? trim : roof ? 0xd94630 : i < count / 2 ? 0x168bc1 : 0x235c91)
  }
  const edge = level + top + 1
  const outer = band(depth + 3), inner = band(depth)
  c.skin(outer, inner, edge + .2, edge + .2, trim)
  c.skin(inner, inner, edge + 4, edge, 0x59687e, 'glass')
  for (let j = 0; j < 40; j++) {
    const a = j * TAU / 40
    const at = (k: number, h: number): V => [x + Math.cos(a) * (rx + k), h, z + Math.sin(a) * (rz + k)]
    c.beam(at(.1, level + 2.13), at(depth, edge), .63, .63, silver)
    if (j % 2 === 0) {
      const [u, v, w] = at(depth - 1, edge + 4.12)
      c.box(u, v, w, 3.5, .79, .43, 0xfff6e1, 'light', Math.PI / 2 - a)
    }
  }
  if (roof) {
    const profile = (a: number, r: number, h: number): V => [
      x + Math.cos(a) * (rx + r), edge + h + 8 * Math.cos(a * 2) + 3 * Math.sin(a * 4), z + Math.sin(a) * (rz + r),
    ]
    for (let i = 0; i < 96; i++) {
      const a = i / 96 * TAU, b = (i + 1) / 96 * TAU
      const p = (v: number): V => [x + Math.cos(v) * 71, level - 5, z + Math.sin(v) * 53]
      c.quad(p(a), profile(a, 20, 10), profile(b, 20, 10), p(b), 0x3f3931, 'glass')
      c.quad(profile(b, 18, 10), profile(a, 18, 10), profile(a, 18, -2), profile(b, 18, -2), trim, 'metal')
      c.quad(profile(a, 20, 10), profile(a, 18, 10), profile(b, 18, 10), profile(b, 20, 10), shade, 'light')
      c.beam(profile(a, 20.2, 9.9), profile(b, 20.2, 9.9), .94, .94, warm, 'light')
      c.beam(p(a), profile(a, 20.28, 10.2), .7, .7, trim, 'metal')
    }
    for (const s of [-1, 1]) {
      c.box(x + s * 76, edge + 3.1, z, .59, 6.4, 14, ink)
      c.plaque('HBTV', x + s * 75.6, edge + 3.1, z, 14, 4.5, champagne, -s * Math.PI / 2)
    }
  } else {
    const base = ellipse(x, z, 97, 75, 80), concourse = ellipse(x, z, 99.6, 78, 80)
    const visor = ellipse(x, z, 110, 84, 80), peak = ellipse(x, z, 98, 77, 80), lip = ellipse(x, z, 77, 54, 80)
    c.skin(base, concourse, 0, edge + 2, 0x82c7ff, 'office', 30, 5)
    c.skin(concourse, visor, edge + 2, edge + 6, silver, 'metal')
    for (const h of [7, 14, 21]) {
      const walk = ellipse(x, z, 100 + h * .16, 77 + h * .16, 80)
      c.skin(walk, walk, h - .91, h, porcelain)
      c.skin(walk, base, h, h, silver)
      c.skin(walk, walk, h, h + .3, cyan, 'light')
    }
    c.skin(visor, peak, edge + 6, edge + 13, silver, 'metal')
    c.skin(peak, lip, edge + 13, edge + 14, 0xdce3eb)
    c.skin(lip, peak, edge + 13.1, edge + 11.91, 0x91a4b7, 'metal')
    c.skin(peak, visor, edge + 11.91, edge + 5.64, 0x77828c, 'metal')
    c.skin(lip, lip, edge + 14, edge + 12.7, 0xf3faff, 'light')
    for (let i = 0; i < 80; i++) {
      c.beam(xyz(base[i], .4), xyz(visor[i], edge + 6), .78, .78, porcelain)
      c.beam(xyz(visor[i], edge + 6), xyz(peak[i], edge + 13), 1.06, 1.06, porcelain, 'light')
      c.beam(xyz(peak[i], edge + 13), xyz(lip[i], edge + 14), .49, .49, porcelain)
      c.beam(xyz(peak[i], edge + 13), xyz(peak[(i + 1) % 80], edge + 13), .49, .49, silver)
      c.beam(xyz(peak[i], edge + 10.9), xyz(lip[i], edge + 12.9), .32, .32, porcelain)
      if (i % 2 === 0) c.beam(xyz(peak[i], edge + 8.1), xyz(lip[(i + 1) % 80], edge + 13.05), .23, .23, silver, 'metal')
    }
    c.map.block(x, z, 200, 154, 42, 0, -1)
    c.map.block(x, z, 220, 168, 20, 0, -1, 22)
    for (let i = 0; i < 4; i++) {
      const yaw = i * Math.PI / 2
      const sx = x + Math.sin(yaw) * 101, sz = z + Math.cos(yaw) * 78
      entrance(c, `Gate ${String.fromCharCode(65 + i)}`, sx, sz, yaw, 18, cyan, 'stadium')
      c.plaque('HBTV Stadium', x + Math.sin(yaw) * 107, 23, z + Math.cos(yaw) * 84, 54, 7.58, porcelain, yaw)
      const arch = (a: number): V => [sx + Math.cos(yaw) * Math.cos(a) * 16 + Math.sin(yaw) * 6, Math.sin(a) * 14.7, sz - Math.sin(yaw) * Math.cos(a) * 16 + Math.cos(yaw) * 6]
      for (let j = 0; j < 31; j++) c.beam(arch(j / 31 * Math.PI), arch((j + 1) / 31 * Math.PI), .47, .47, cyan, 'light')
    }
    for (const side of [-1,1]) {
      c.box(x + side * 91, edge + 7.96, z, 1.1, 11, 24, ink)
      c.plaque('HBTV Stadium', x + side * 90.36, edge + 10.7, z, 23, 4.1, cyan, -side * Math.PI / 2)
      c.plaque('HOME     0  :  0     AWAY', x + side * 90.36, edge + 5.8, z, 23, 5.85, porcelain, -side * Math.PI / 2)
    }
  }
}