import { building, entrance, rails } from './architecture'
import { City, champagne, footprint, golden, ink, porcelain, warm } from './geometry'
import { bench, cafe, fountain, garden, palm, planter, streetlight } from './landscape'

export const hotelRoof = 82

function terrace(c: City) {
  const h = hotelRoof
  const top = footprint(326, -9, 105, 54, 13, 0, 8)
  c.slab(top, h - .82, h, golden, 'metal')
  c.cap(top, h + .01, 0xffebd5, 'teak')
  for (let i = 0; i < top.length; i++) rails(c, top[i], top[(i + 1) % top.length], h, golden)
  const pool = footprint(324, 7.9, 55, 18.5, 6)
  c.slab(pool, h + .02, h + .28, 0xebd5ba)
  c.slab(footprint(324, 8, 54, 17, 5.5), h + .29, h + .37, 0x39d7f7, 'pool')
  c.box(324, h + .42, 16.61, 43, .16, .23, 0x69e8ff, 'light')
  for (const x of [301, 346]) {
    for (const sign of [-1, 1]) c.column(x + sign * .74, h + .74, .1, .057, 1.48, golden, 'metal')
    c.box(x, h + 1.48, .1, 1.58, .09, .09, golden, 'metal')
  }
  for (let i = 0; i < 7; i++) {
    const x = 300 + i * 8
    c.box(x, h + .52, -4.6, 1.7, .48, 3.87, porcelain)
    c.box(x + 2, h + .52, -4.6, 1.7, .48, 3.87, porcelain)
    c.box(x + 1, h + .85, -6, 3.7, .32, .86, 0xd6b683)
    c.box(x, h + 3.75, -4.6, 5.86, .23, 5.2, 0xf6e9ce)
    for (const sign of [-1, 1]) {
      c.box(x + sign * 2.54, h + 1.91, -4.6, .16, 3.72, .15, 0x675441)
      c.box(x + sign * 2.54, h + 1.91, -6.64, .38, 3.72, .6, 0xf1e2cb)
      c.box(x + sign * 2.54, h + 1.91, -2.46, .21, 3.72, .21, golden, 'metal')
      c.box(x + sign * 2.54, h + 3.5, -4.6, .21, .12, 4.64, warm, 'light')
      c.box(x + sign * 2.54, h + 1.61, -2.46, .24, .14, .24, warm, 'light')
    }
  }
  for (const x of [287, 364]) {
    palm(c, x, 8, 7.7, h); palm(c, x, -10, 7.3, h)
    for (let i = 0; i < 3; i++) cafe(c, x - 4, -5 + i * 6, porcelain, h)
  }
  c.box(302, h + 2.38, -27, 25, 4.76, 10, ink, 'glass')
  c.box(302, h + 1, -19.8, 25, 1.83, 2.34, golden, 'metal')
  c.plaque('Sky Bar', 302, h + 3.31, -21.91, 17, 2.24, champagne)
  c.box(351, h + 2.4, -27, 26, 4.8, 10.4, 0x634737, 'metal')
  c.plaque('Terrace Dining', 351, h + 3.33, -21.74, 18, 2.2, champagne)
  for (let i = 0; i < 8; i++) {
    const x = 292 + i * 2.8
    c.column(x, h + .65, -17.5, .15, 1.3, golden, 'metal')
    c.column(x, h + 1.27, -17.5, .6, .18, 0x9a5544)
    c.orb(x, h + 3.95, -18.4, .24, .36, .24, warm, 'light')
    c.box(x + 49, h + .53, -18.3, 1.37, 1.02, 1.37, 0xfaede0)
    c.column(x + 49, h + 1.18, -18.3, .16, .26, 0xe29b65)
  }
  for (const x of [302, 351]) {
    c.box(x, h + 5.1, -23.3, 28, .55, 18, porcelain)
    c.box(x, h + 4.87, -14.24, 28, .19, .29, warm, 'light')
  }
  for (let i = 0; i < 16; i++) {
    const x = 289 + i * 5, y = h + 4.77 + Math.cos(i * Math.PI / 4) * .6
    c.orb(x, y, -11, .22, .29, .22, warm, 'light', true)
    if (i) c.beam([x - 5, h + 4.77 + Math.cos((i - 1) * Math.PI / 4) * .6, -11], [x, y, -11], .049, .049, ink)
  }
  c.ring(326, h + .07, -20, 8.42, 8.42, .22, champagne, 'light')
  c.plaque('VIP Club', 326, h + 1.72, -31, 12, 2.1, champagne)
}

function grandHotel(c: City) {
  const body = footprint(326, -9, 98, 48, 18, 0, 8)
  c.map.block(326, -9, 100, 50, hotelRoof, 0, 18)
  c.skin(body, body, .03, hotelRoof, 0xeecfa1, 'office', 29, 20)
  for (let i = 1; i < 21; i++) {
    const y = hotelRoof * i / 20
    const side = footprint(326, -9, 102 + 2 * Math.cos(i * .56), 52, 18, 0, 8)
    c.slab(side, y - .66, y, i % 5 ? 0xd6b37a : 0xf1e3c8, 'metal')
    if (i % 2 === 0) c.skin(side, side, y - .2, y + .019, warm, 'light')
  }
  for (let i = -6; i <= 6; i++) {
    const x = 326 + i * 5.45
    c.box(x, 40.72, 17.17, .65, 81, .69, golden, 'metal')
    c.box(x, 40.72, 17.57, .22, 81, .14, champagne, 'light')
  }
  for (const s of [-1, 1]) {
    const x = 326 + s * 36
    building(c, '', x, 13, 30, 36, 27, { r: 13, style: 'resort', trim: golden, tint: 0xffebb5, yaw: s * -.26 })
  }
  c.plaque('HBTV Grand Hotel', 326, 72.1, 17.73, 48, 5.7, champagne)
  entrance(c, 'HBTV Grand Hotel', 326, 18, 0, 28, champagne, 'hotel')
  c.box(326, 10.43, 24, 31, .89, 12, 0x4e3f35, 'metal')
  for (const s of [-1, 1]) {
    c.column(326 + s * 14, 5.15, 29, .52, 10.3, golden, 'metal')
    palm(c, 326 + s * 18, 32, 12)
  }
  terrace(c)
}

export function constructHospitality(c: City) {
  grandHotel(c)
  const resort = { style: 'resort', r: 11, accent: warm, trim: 0xedc784 } as const
  building(c, 'VIP Residence', 437, -61, 64, 54, 55, { ...resort, type: 'private', info: 'Resident credentials required at reception.' })
  building(c, 'Spa & Wellness', 437, 37, 69, 50, 20, resort)
  building(c, 'Event Center', 276, -76, 58, 36, 18, { ...resort, style: 'civic' })
  building(c, 'Lifestyle Mall', 349, -77, 56, 38, 22, resort)
  building(c, 'Fine Dining', 273, 84, 52, 31, 14, { ...resort, yaw: Math.PI })
  garden(c, 434, -11, 71, 24, 18)
  garden(c, 441, 101, 72, 21, 14)
  garden(c, 358, 88, 31, 49, 14)
  garden(c, 251, -14, 22, 56, 14)
  for (const x of [306, 344]) {
    for (let j = 0; j < 5; j++) {
      palm(c, x, 46 + j * 13, 9)
      streetlight(c, x + 2, 51 + j * 13, 4)
      bench(c, x - 2, 51 + j * 13)
    }
    planter(c, x, 57, 4.5, 36)
  }
  for (const x of [248, 256, 264, 272]) cafe(c, x, 58)
  return fountain(c, 326, 89, 7)
}