import { building } from './architecture'
import { City, champagne, golden, ink, porcelain, warm } from './geometry'
import { bench, cafe, garden, lawn, palm, planter, streetlight } from './landscape'

function gate(c: City, x: number, z: number, width: number, depth: number, zone: 'A' | 'B') {
  const title = zone === 'A' ? 'A   Talent Campus' : 'B   Production'
  const start = z - depth
  c.map.block(x, z - depth / 2, width, depth, 3)
  for (const s of [-1, 1]) {
    const cx = x + s * (width + 17) / 4
    c.box(x + s * width / 2, 1.25, z - depth / 2, 1, 2.5, depth, 0x625f55)
    c.box(cx, 1.31, z, width / 2 - 8, 2.61, .8, 0xb6af9c)
    c.box(cx, 2.16, z - 1, width / 2 - 9, 2.21, 1.45, 0x487644)
    c.box(x + s * 8.2, 2.54, z, .83, 5.08, 1.62, 0x5f513c)
    c.box(x + s * 4, 1.16, z + .41, 8, .19, .25, warm, 'light')
    c.box(cx, 1.23, start, width / 2 - 8, 2.46, 1.1, 0x576352)
  }
  for (let j = -7; j < 8; j++) c.box(x + j, 1.42, z - .3, .38, 2.84, .35, ink, 'metal')
  c.box(x, 5.5, z, 22, 1.76, 4.8, ink)
  c.plaque(title, x, 5.54, z + 2.5, 17.52, 2, champagne)
  c.plaque('Service Access', x, 2.2, start - 1.21, 13, 1.9, porcelain, Math.PI)
  c.box(x, 1.4, start, 16, 2.8, 1.26, ink)
  c.map.entrance(x, start - 3.14, 'Service Access', 'private', 'Crew and authorized service vehicles only.')
  c.map.entrance(x, z + 3.5, title, 'private', zone === 'A' ? 'The villas are reserved for residents and invited guests. Public events are in Zone C.' : 'Wardrobe and rehearsal spaces require a production pass. Visit Zone C for public events.')
  c.box(x + 12, 1.92, z + 1.52, 6.7, 3.84, 5.6, 0x344552, 'glass')
  c.box(x + 12, 3.91, z + 1.52, 8.3, .44, 6.63, porcelain)
  c.map.block(x + 12, z + 1.52, 6.7, 5.6, 4)
}

function villa(c: City, x: number, z: number) {
  const color = c.random() > .45 ? 0xe6c9a9 : 0xf6eee1
  lawn(c, x, z, 38, 39)
  c.box(x, 1.9, z, 29, 3.8, 18, 0x293b4b, 'glass')
  c.box(x, 4, z, 32, .55, 21, color)
  c.box(x + 3, 6.21, z, 21, 4.12, 16, 0x76533e)
  c.box(x + 3, 6.25, z + 7.42, 18.89, 3.21, 1.37, 0x485662, 'glass')
  c.box(x + 3, 8.51, z + 1, 23.42, .49, 19, color)
  c.box(x - 10, 3.45, z - 4, 5.6, 7, 8, 0xcebaa4)
  c.box(x, 3.79, z + 10.65, 32, .16, .22, warm, 'light')
  for (let j = -3; j <= 3; j++) c.box(x + 4.6 * j, 2, z + 9.4, .38, 4, .54, color)
  c.flat(x + 7, .14, z + 14, 14, 6.4, 0x46cde3, 'pool')
  palm(c, x - 12, z + 14, 7)
  planter(c, x, z - 14, 32, 2, 1.45)
}

export function constructTalent(c: City) {
  gate(c, -361, 352, 188, 186, 'A')
  gate(c, -202, 297, 98, 111, 'B')
  garden(c, -362, 151, 192, 18, 32)
  garden(c, -467, 260, 15, 187, 25)
  garden(c, -357, 374, 160, 10, 22)
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) villa(c, -427 + 44 * j, 225 + 45 * i)
  building(c, 'Private Campus', -385, 187, 118, 27, 23, { style: 'terrace', quiet: true, r: 4 })
  building(c, 'Residence', -302, 187, 32, 28, 30, { style: 'terrace', quiet: true })
  for (const x of [-422, -310]) garden(c, x, 340, 75, 11, 9)
  const names = ['Rehearsal', 'Wardrobe', 'Fashion Studio', 'Photography', 'Preparation', 'Wellness']
  names.forEach((name, i) => {
    building(c, name, -224 + i % 2 * 44, 202 + Math.floor(i / 2) * 35, 36, 24, i < 2 ? 18 : 12, { style: i % 2 ? 'studio' : 'office', quiet: true })
  })
  garden(c, -201, 348, 84, 42, 26)
  garden(c, -217, 162, 63, 19, 12)
  building(c, 'Talent Store', -108, 258, 44, 27, 15, { style: 'shop', accent: 0x84ffde })
  building(c, 'Fan Studio', -48, 258, 44, 27, 17, { style: 'studio', accent: 0x84ffde })
  c.box(-89, .66, 288, 25, 1.28, 13, 0x404248)
  c.map.block(-89, 288, 25, 13, 8)
  c.box(-89, 4.5, 282, 24, 7.9, .62, ink, 'metal')
  c.plaque('Zone C   Fan Zone', -89, 5.54, 282.43, 22, 3.36, 0x66ffd0)
  for (const x of [-102, -76]) {
    c.box(x, 4.25, 290, .41, 8.5, .42, golden, 'metal')
    c.column(x, 8.5, 290, .63, .45, champagne, 'light')
  }
  c.ring(-89, .082, 314, 22, 15, .76, 0x49e7bb, 'light')
  for (let j = 0; j < 5; j++) {
    streetlight(c, -117 + j * 14, 343, 5.6)
    bench(c, -117 + j * 14, 339, Math.PI)
    cafe(c, -44, 286 + j * 9, j % 2 ? porcelain : 0x228474)
  }
  garden(c, -24, 286, 14, 52, 11)
  garden(c, -124, 305, 12, 47, 11)
}