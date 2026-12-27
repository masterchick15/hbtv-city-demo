import { building, entrance } from './architecture'
import { City, champagne, cyan, ellipse, footprint, golden, ink, porcelain, silver, warm, type V } from './geometry'
import { bench, garden, palm, streetlight } from './landscape'
import { TAU } from './plan'

export const exhibitions = [
  ['The beginning', '2022', 'HBTV was founded in 2022. The opening gallery introduces the cameras, studio sets and people behind a sports broadcast.'],
  ['Broadcast archive', 'The control room', 'Picture mixers, preview monitors and audio channels bring separate camera feeds together. Explore the work behind the programme feed.'],
  ['Tournament coverage', 'From the touchline', 'A wide master shot captures the shape of play. Isolated feeds follow players, officials and supporters for cuts and replays.'],
  ['Iconic moments', 'The replay', 'A goal lasts a second. A replay operator can cue the same instant from multiple angles and send it back to air.'],
  ['Trophies & memorabilia', 'The silverware', 'Beside the archive stands the trophy case. Across the city, the Media District trophy workshop links event design with production.'],
  ['Historical equipment', 'Behind the lens', 'The camera on the plinth uses a long broadcast lens, tripod and viewfinder. Its modern counterpart sends live pictures to a production gallery.'],
]

function trophy(c: City, x: number, z: number, y: number, s: number) {
  c.column(x, y + .12 * s, z, .46 * s, .23 * s, ink)
  c.column(x, y + .55 * s, z, .16 * s, .83 * s, golden, 'metal')
  const rim = ellipse(x, z, .49 * s, .49 * s, 22)
  c.skin(ellipse(x, z, .14 * s, .14 * s, 22), rim, y + .67 * s, y + 1.56 * s, golden, 'metal')
  c.skin(rim, rim, y + 1.5 * s, y + 1.58 * s, champagne, 'light')
  for (const sign of [-1, 1]) {
    c.beam([x + sign * .3 * s, y + .86 * s, z], [x + sign * .75 * s, y + 1.31 * s, z], .082 * s, .082 * s, golden, 'metal')
    c.beam([x + sign * .75 * s, y + 1.31 * s, z], [x + sign * .47 * s, y + 1.42 * s, z], .082 * s, .082 * s, golden, 'metal')
  }
}

function museum(c: City) {
  const x = -276, z = -71
  const lower = ellipse(x, z, 28, 23), crown = ellipse(x, z, 38, 32)
  c.skin(lower, lower, 0, 9, 0xb8acc4, 'shop')
  c.skin(lower, crown, 9, 21.4, 0xb68451, 'metal')
  c.slab(crown, 21.4, 22, champagne, 'light')
  c.slab(ellipse(x, z, 33, 29), 22, 23, 0x8b633e, 'metal')
  c.orb(x, 22, z, 15, 7.4, 13, 0x506075, 'glass')
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * TAU
    c.beam([x + Math.sin(a) * 28, 9, z + Math.cos(a) * 23], [x + Math.sin(a + .22) * 39, 22, z + Math.cos(a + .22) * 33], .75, .75, i % 4 ? golden : warm, i % 4 ? 'metal' : 'light')
  }
  c.map.block(x, z, 57, 46, 22, 0, -1)
  c.plaque('HBTV Museum', x, 16, -39, 33, 4.81, champagne)
  entrance(c, 'Since 2022', x, -47.6, 0, 16, champagne, 'museum')
  c.map.entrance(x, -25, 'Explore the archive', 'museum')
  // Open-air archive arcade: photographs, timeline, physical display objects.
  exhibitions.forEach(([title], i) => {
    const px = x + (i - 2.5) * 9.7 + (i < 3 ? -3 : 3), pz = -30 - (i % 3 === 1 ? 0 : 1)
    c.box(px, 3.3, pz, 9, 6.5, .52, ink)
    c.box(px, 6.68, pz, 9.1, .16, .64, champagne, 'light')
    c.plaque('', px, 3.7, pz + .27, 8.59, 4.4, porcelain, 0, [(i % 3) / 3 + .003, i < 3 ? .502 : .004, (i % 3 + 1) / 3 - .003, i < 3 ? .996 : .498])
    c.plaque(title, px, .95, pz + .3, 8.6, 1.05, champagne)
    c.map.block(px, pz, 9, .6, 6.7)
    c.map.entrance(px, pz + 3, title, 'museum')
    c.flat(px, .084, pz + 2, 10, 10, warm, 'halo')
  })
  for (const x of [-296, -256]) {
    c.column(x, .43, -21, 2.21, .84, 0x493929, 'metal')
    c.map.block(x, -21, 4.3, 4.3, 1.66, 0, -1)
  }
  trophy(c, -256, -21, .85, 1.56)
  trophy(c, -294, -64, 22.1, 4.25)
  for (let j = 0; j < 3; j++) {
    const a = j * TAU / 3
    c.beam([-296, 2.48, -21], [-296 + Math.cos(a), .85, -21 + Math.sin(a)], .13, .13, ink, 'metal')
  }
  c.box(-296, 2.87, -21, 1.18, .96, 1.62, 0x282e36)
  c.box(-296, 3.56, -21.35, .73, .51, .49, ink)
  c.box(-296, 2.85, -19.93, .76, .72, .76, ink)
  c.orb(-296, 2.85, -19.51, .31, .31, .08, 0x3c6280, 'glass')
  c.box(-295.44, 3.31, -20.16, .14, .17, .12, 0xff1818, 'light')
}

function concert(c: City) {
  const x = -334, z = 18
  const hall = ellipse(x, z, 42, 32, 64)
  c.skin(hall, hall, 0, 23, 0xffdcbd, 'shop', 22, 4)
  c.cap(hall, 23, silver)
  c.map.block(x, z, 84, 64, 33, 0, -1)
  // Swept ceramic petals. Each skin twists from a narrow column to a broad lip.
  for (let i = 0; i < 6; i++) {
    const a = (i + .49) * TAU / 6
    const shell = (u: number, v: number): V => {
      const aperture = i === 0 || i === 5
      const angle = a + v * ((aperture ? .09 : .17) + (aperture ? .92 : 1.02) * u) - (aperture ? .1 : .39) * u
      const s = 1.02 + Math.sin(Math.PI * u) * .41 - u * u * .75
      const h = (i % 2 ? 42 : 36) + v * 4.2 + 8 * (1 - v * v)
      return [x + Math.sin(angle) * 43 * s, h * Math.sin(u * Math.PI / 2), z + Math.cos(angle) * 34 * s]
    }
    for (let j = 0; j < 16; j++) {
      for (let k = 0; k < 12; k++) {
        const v = (k - 6) / 6, u = j / 16
        const p = shell(u, v), q = shell(u, v + 1 / 6), r = shell(u + 1 / 16, v + 1 / 6), s = shell(u + 1 / 16, v)
        c.quad(p, q, r, s, j < 3 ? 0xb188ca : j < 6 ? 0xdcceee : 0xeef2f8)
        c.quad(s, r, q, p, 0xb79eb9, 'metal')
        if (k === 0 || k === 11) c.beam(p, s, .25, .25, 0xff97f8, 'light')
      }
    }
    const base = shell(0, 0)
    c.flat(base[0], .087, base[2], 40, 40, 0xd245ff, 'halo')
  }
  c.orb(x, 37, z, 18, 10.8, 15, silver, 'metal')
  entrance(c, 'HBTV Concert Hall', x, 50.3, 0, 24, champagne, 'door', 'Performance hall. Admission through the event box office.')
  for (let j = -4; j <= 4; j++) c.box(x + j * 3.67, 13, 50.65, .19, 20, .27, golden, 'metal')
  c.box(x, 2.2, 51.4, 11.51, 4.4, .42, 0x27343e, 'glass')
  for (const dx of [-5.5, -2.75, 0, 2.75, 5.5]) c.box(x + dx, 2.2, 51.64, .14, 4.4, .075, golden, 'metal')
}

function esports(c: City) {
  const p = footprint(-437, -53, 70, 69, 7), q = footprint(-437, -53, 84, 80, 11, .08)
  c.map.block(-437, -53, 70, 69, 35, 0, 7)
  c.skin(p, p, 0, 8, 0x6892c8, 'shop')
  c.skin(p, q, 8, 33, 0x2d2b44, 'metal'); c.cap(q, 33, 0x303346)
  c.skin(q, q, 33, 34, 0xd551ff, 'light')
  for (let i = 0; i < 24; i++) {
    const a = -466 + i * 2.5, b = 11 + Math.sin(i * .43) * 7
    const col = i < 12 ? cyan : 0xf160ff
    c.beam([a, 9, -15], [a + 4, 9 + b, -10], 1.34, .47, col, 'light')
  }
  c.plaque('HBTV Esports', -437, 25, -9.4, 39, 5.53, porcelain)
  entrance(c, 'Esports Arena', -437, -17.92, 0, 25, cyan)
}

export function constructEntertainment(c: City) {
  concert(c); museum(c); esports(c)
  building(c, 'Convention Center', -436, 57, 77, 75, 18, { style: 'civic', r: 14, accent: 0xff9cdf })
  for (let j = 0; j < 4; j++) c.orb(-463 + j * 18, 18, 57, 10, 7 + j * 2.1, 36, silver, 'metal')
  building(c, 'HBTV Livehouse', -266, 74, 43, 48, 20, { style: 'studio', r: 12, accent: 0xcf5aff })
  building(c, 'Box Office', -352, -77, 48, 26, 12, { style: 'shop', r: 6, accent: 0xe997ff })
  garden(c, -274, 21, 45, 21, 9)
  garden(c, -353, -45, 48, 18, 10)
  c.ring(-334, .084, 82, 21, 14, .94, 0xb278e9, 'light')
  for (let j = 0; j < 6; j++) {
    const x = -371 + j * 14.9
    streetlight(c, x, 108, 6.71, 0xeb89ff)
    if (j !== 2 && j !== 3) { palm(c, x, 84, 8.7); bench(c, x, 80) }
  }
}