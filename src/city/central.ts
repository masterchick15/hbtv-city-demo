import { antenna, building, entrance } from './architecture'
import { champagne, City, ellipse, footprint, golden, ink, porcelain, silver, warm, type V } from './geometry'
import { bench, cafe, fountain, garden, lawn, palm, planter, streetlight } from './landscape'
import { TAU } from './plan'
import { stadium } from './stadium'

function grandMall(c: City) {
  const podium = (size: number) => footprint(0, -17, 167 + size * 2, 130 + size * 2, 36, 0, 10)
  c.map.block(0, -17, 167, 130, 30, 0, 36)
  for (const side of [-1, 1]) c.map.block(65 * side, 27, 51, 58, 29, 0, 17)
  for (let j = 0; j < 4; j++) {
    const y = j * 7.3, size = -j * 1.12
    const loops = [podium(size), ...[-1, 1].map(s => footprint(65 * s, 27, 51 + size * 2, 58 + size * 2, 17))]
    loops.forEach((loop, i) => {
      const ledge = i ? footprint(65 * (i === 1 ? -1 : 1), 27, 55 + size * 2, 62 + size * 2, 18) : podium(size + 1.53)
      c.skin(loop, loop, y, y + 6.7, 0xffefd8, 'shop', 21, 1)
      c.slab(ledge, y + 6.22, y + 7.3 - i * .045, 0x312d2b, 'metal')
      c.skin(ledge, ledge, y + 6.89, y + 7.26, warm, 'light')
    })
  }
  for (let i = -3; i <= 3; i++) {
    c.box(i * 10, 14, 48.1, .73, 28, .8, golden, 'metal')
    if (Math.abs(i) > 1) c.box(i * 10 + .3, 14, 48.6, .21, 28, .1, warm, 'light')
  }
  entrance(c, 'Grand Mall', 0, 48.64, 0, 30, champagne, 'tower')
  c.plaque('HBTV', 0, 19, 51.1, 25, 8.7, champagne)
  for (let i = 0; i < 4; i++) {
    const y = i * 7.3
    for (const side of [-1, 1]) {
      c.box(44 * side, y + 6.34, 57 - i, 39, .39, 2.1, 0x7e5a34, 'metal')
      c.box(44 * side, y + 6.34, 58.08 - i, 39.2, .14, .11, warm, 'light')
      for (let j = 0; j < 5; j++) c.column(side * (30 + j * 8), y + 3.17, 57 - i, .26, 6.34, golden, 'metal')
    }
  }
  for (const s of [-1, 1]) {
    entrance(c, 'Grand Mall', 83.7 * s, -12, s * Math.PI / 2, 22)
    entrance(c, 'The Galleria', 65 * s, 56, 0, 19)
    for (let i = 0; i < 7; i++) {
      c.column(s * (22 + i * 8), 3.27, 52 + (i > 2 ? 6 : 0), .41, 6.42, golden, 'metal')
    }
  }
}

function tower(c: City) {
  const profile = [[27, 80, 62], [32, 74, 58], [39, 68, 52], [52, 63, 47], [85, 61, 46], [132, 61, 46], [151, 62, 47], [166, 66, 50], [181, 72, 54]]
  const loop = (i: number, extra = 0) => ellipse(0, -19, profile[i][1] + extra, profile[i][2] + extra, 96)
  const point = (i: number, a: number, r: number): V => [Math.cos(a) * (profile[i][1] + r), profile[i][0], -19 + Math.sin(a) * (profile[i][2] + r)]
  for (let j = 1; j < profile.length; j++) {
    const h1 = profile[j - 1][0], h2 = profile[j][0]
    c.skin(loop(j - 1), loop(j), h1, h2, 0x353340, 'office', 26, Math.round((h2 - h1) / 4))
    c.skin(loop(j, .3), loop(j, .3), h2 - 1.24, h2, golden, 'metal')
    if (j === 4 || j === 7) c.skin(loop(j, .45), loop(j, .45), h2 - .22, h2 + .16, warm, 'light')
  }
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * TAU
    const major = i % 4 === 0
    for (let j = 1; j < profile.length; j++) {
      c.beam(point(j - 1, a, .68), point(j, a, .68), major ? 2.13 : .57, major ? 2.13 : .57, major ? golden : 0xae8248, 'metal')
      if (i % 2 === 0) c.beam(point(j - 1, a, major ? 1.88 : 1.1), point(j, a, major ? 1.88 : 1.1), major ? .56 : .19, major ? .56 : .19, warm, 'light')
    }
  }
  // Splayed gold fan runs continuously from the mall gate into the crown.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const curve: V[] = [[s * (15 + i * 3), 0, 55], [s * (12 + i * 3), 13, 52], [s * (10 + i * 3), 30, 45],
      [s * (7 + i * 3), 43, 35], [s * (6 + i * 3), 58, 31], [s * (6 + i * 3), 130, 31],
      [s * (9 + i * 3), 148, 31], [s * (18 + i * 3), 162, 30], [s * (37 + i * 3), 179, 26]]
    for (let j = 1; j < curve.length; j++) {
      const p = curve[j - 1], q = curve[j]
      c.beam(p, q, 2.4, 2.29, golden, 'metal')
      c.beam([p[0], p[1], p[2] + 1.36], [q[0], q[1], q[2] + 1.36], .4, .47, warm, 'light')
    }
  }
  for (const s of [-1, 1]) c.plaque('HBTV', 64 * s, 129, -19, 43, 12, champagne, s * Math.PI / 2)
  c.plaque('HBTV', 0, 71, 33, 31, 8.6, champagne)
  c.map.block(0, -19, 146, 111, 182, 0, -1, 26)
  stadium(c, true)
}

function boulevard(c: City) {
  // Real-world tenant concept for the 01 Central District Shopping Boulevard.
  // REAL BRAND LOGO PLACEHOLDER: manually replace each generated text sign with
  // the official logo artwork when you add the image assets. Keep the tenant
  // names and storefront geometry; logo placement belongs on each facade.
  const tenants = [
    [
      { name: 'Starbucks', accent: 0x00754a },
      { name: 'Pizza 4P’s', accent: 0xe8e1d5 },
      { name: 'McDonald’s', accent: 0xffbc0d },
      { name: '7-Eleven', accent: 0x008b45 },
      { name: 'MINISO', accent: 0xe60012 },
      { name: 'Nike', accent: 0x111111 },
    ],
    [
      { name: 'Highlands Coffee', accent: 0xc8102e },
      { name: 'KFC', accent: 0xe4002b },
      { name: 'Circle K', accent: 0xed1c24 },
      { name: 'LEGO Store', accent: 0xd01012 },
      { name: 'Apple Store', accent: 0x171717 },
      { name: 'Samsung', accent: 0x1428a0 },
    ],
  ] as const
  for (const s of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const z = 77 + j * 16.1
      const tenant = tenants[s < 0 ? 0 : 1][j]
      // REAL BRAND LOGO PLACEHOLDER — add the official tenant logo image here
      // (Starbucks, Pizza 4P's, McDonald's, 7-Eleven, MINISO, Nike, Highlands,
      // KFC, Circle K, LEGO, Apple, Samsung); do not replace with invented art.
      building(c, tenant.name, s * 56, z, 16, 24, 11 + (j % 3) * 2.6,
        { style: 'shop', r: .35, yaw: -s * Math.PI / 2, accent: tenant.accent, trim: j % 3 ? ink : silver })
      palm(c, 31 * s, z, 8 + (j % 2))
      bench(c, 31 * s, z + 3.9, -s * Math.PI / 2)
      streetlight(c, 26 * s, z + 7.8, 5.7)
      if (j % 2 === 0) cafe(c, 36 * s, z + 6, j ? porcelain : 0xcd7158)
      c.flat(25 * s, .062, z, .28, 16, golden, 'metal')
    }
    garden(c, s * 83, 112, 21, 86, 16)
    for (let i = 0; i < 7; i++) {
      const z = 69 + i * 16.1
      planter(c, 31 * s, z, 4.1, 2.72)
      c.flat(s * 31, .099, z, 16, 16, 0xe79d4f, 'halo')
    }
    lawn(c, s * 15, 156, 13, 49, 6)
    for (let j = 0; j < 4; j++) {
      palm(c, s * 15, 139 + j * 11, 8.7)
      bench(c, s * 7, 139 + j * 11, -s * Math.PI / 2)
    }
    for (let j = 0; j < 5; j++) {
      c.flat(s * 10, .058, 57 + j * 4, 19.97, .34, 0x928579, 'metal')
    }
    planter(c, s * 24, 63, 10, 3)
    planter(c, s * 27, 129, 6, 3)
    for (const z of [73, 123]) {
      planter(c, 20 * s, z, 6, 6, .78)
      palm(c, 20 * s, z, 12.5)
      c.flat(20 * s, .104, z, 17, 17, warm, 'halo')
    }
    c.flat(s * 7, .082, 161, .31, 72, 0x755e47)
    c.flat(s * 6, .081, 161, .12, 72, 0x876d54)
    for (const z of [137, 151, 165]) c.flat(s * 3, .084, z, 5.9, .093, 0x876d54)
  }
}

export function constructCentral(c: City) {
  grandMall(c); tower(c); boulevard(c)
  building(c, 'HBTV Headquarters', -149, -15, 53, 54, 109, { r: 12, trim: golden, variant: 2 })
  antenna(c, -149, 96, -15, 32)
  building(c, 'Executive Offices', 149, -18, 51, 53, 84, { r: 16, trim: golden, variant: 0 })
  building(c, 'Innovation Center', 64, -155, 56, 45, 57, { r: -1, style: 'civic', accent: 0x78d4ff })
  building(c, 'The Exchange', -59, -154, 56, 49, 69, { r: 10, style: 'terrace' })
  for (const s of [-1, 1]) {
    building(c, 'HBTV Offices', s * 142, -78, 42, 36, s < 0 ? 54 : 65, { trim: champagne, r: 7 })
    building(c, 'Grand Arcade', s * 143, 58, 43, 54, s < 0 ? 62 : 46, { r: 9, style: 'terrace' })
    garden(c, s * 188, 5, 16, 125, 19)
    garden(c, s * 52, -95, 66, 9, 10)
    garden(c, s * 58, -244, 87, 14, 15)
    garden(c, s * 58, -324, 92, 14, 15)
    for (let i = 0; i < 2; i++) {
      building(c, i ? 'Executive Suites' : 'HBTV Ventures', s * 62, -280 - i * 86, 74, 45, 44 + (s + i) * 13, { r: 13, style: i ? 'resort' : 'office', yaw: -.09 * s })
    }
    garden(c, s * 68, -404, 92, 12, 15)
    for (let i = 0; i < 7; i++) streetlight(c, s * 96, i * 26 - 80, 5.3)
  }
  return fountain(c, 0, 98, 14.5)
}