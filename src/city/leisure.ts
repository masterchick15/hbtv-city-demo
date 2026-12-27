import { building } from './architecture'
import { City, champagne, cyan, golden, ink, porcelain, silver } from './geometry'
import { bench, cafe, fountain, garden, lawn, palm, streetlight, tree } from './landscape'
import { TAU } from './plan'
import { ribbon } from './roads'

function nightlife(c: City) {
  const magenta = 0xff39d6, violet = 0x9b42ff, gold = 0xffcf66, warmWhite = 0xffe8d0
  // Main landmark: a dark-glass nightlife resort with a real rooftop pool deck.
  building(c, 'HBTV Sky Club', 385, 320, 82, 58, 27, {
    style: 'resort', r: 11, trim: 0x2b2036, accent: magenta, tint: 0x30263c, variant: 3,
    type: 'private', info: 'Rooftop infinity pool, DJ terrace, dining and VIP lounge'
  })
  // Continuous gold/magenta crown lines and the raised rooftop infinity pool.
  for (const y of [8.2, 16.1, 25.8]) {
    c.box(385, y, 290.85, 76, .16, .22, y === 25.8 ? gold : magenta, 'light')
    c.box(385, y, 349.15, 76, .16, .22, y === 25.8 ? gold : magenta, 'light')
    c.box(343.85, y, 320, .22, .16, 52, y === 25.8 ? gold : magenta, 'light')
    c.box(426.15, y, 320, .22, .16, 52, y === 25.8 ? gold : magenta, 'light')
  }
  c.box(385, 27.42, 310, 43, .42, 19, 0x172b42, 'metal')
  c.flat(385, 27.66, 310, 39, .12, 0x159ed0, 'pool')
  c.ring(385, 27.75, 310, 19.8, 9.8, .22, 0xffd27c, 'light', 48)
  for (const z of [299.8, 320.2]) c.box(385, 28.32, z, 39.6, 1.18, .12, 0x9bc6d8, 'glass')
  for (const x of [365.2, 404.8]) c.box(x, 28.32, 310, .12, 1.18, 20.4, 0x9bc6d8, 'glass')
  // Rooftop cabanas, daybeds, umbrellas and DJ booth.
  for (let i = 0; i < 4; i++) {
    const x = 357 + i * 18.5
    c.box(x, 28.55, 333, 6.4, .28, 3.4, 0xead8c2, 'teak')
    c.box(x, 30.2, 333, 6.8, .12, 3.8, i % 2 ? 0xf0e4d7 : 0x4a234e, 'stone')
    c.column(x, 29.3, 331.2, .07, 2.1, gold, 'metal')
    c.column(x, 29.3, 334.8, .07, 2.1, gold, 'metal')
  }
  c.box(385, 28.25, 293.4, 10, 1.05, 2.2, 0x16121f, 'metal')
  c.box(385, 28.85, 293.4, 9.2, .12, 1.8, magenta, 'light')
  c.plaque('HBTV SKY CLUB  |  ROOFTOP POOL PARTY & DJ', 385, 23.2, 290.5, 60, 3.8, warmWhite, 0)

  // THREE DEDICATED FRONT-FACADE LED DISPLAYS.
  // The display surfaces are intentionally separate so their artwork can be
  // replaced independently without changing the building geometry.
  const screenZ = 289.46

  // PORTRAIT IMAGE / LED PANEL (the blue-circled screen in the reference).
  // REAL IMAGE INSERTION POINT:
  // Replace this blank plaque with c.plaque(..., photoRect) or a dedicated
  // image-textured quad when you are ready to add your own real campaign photo.
  // Keep the panel dimensions and coordinates so the image fits this frame.
  c.box(350, 16.2, 290.02, 19.2, 19.2, .72, 0x080812, 'metal')
  c.box(350, 16.2, 289.58, 18.1, 18.1, .12, 0x100d1c, 'glass')
  c.plaque('', 350, 16.2, screenZ, 17.4, 17.4, magenta, 0)
  for (const y of [6.6, 25.8]) c.beam([340.4, y, 289.25], [359.6, y, 289.25], .13, .13, gold, 'light')
  for (const x of [340.4, 359.6]) c.beam([x, 6.7, 289.25], [x, 25.7, 289.25], .13, .13, magenta, 'light')

  // MAIN DISTRICT LED BILLBOARD (the middle orange-circled screen).
  c.box(378, 16.2, 290.02, 34.2, 10.2, .72, 0x080812, 'metal')
  c.box(378, 16.2, 289.58, 33.2, 9.25, .12, 0x160b24, 'glass')
  c.plaque('HBTV NIGHTLIFE DISTRICT', 378, 16.2, screenZ, 32.2, 8.35, magenta, 0)
  for (const y of [11.05, 21.35]) {
    c.beam([360.9, y, 289.25], [395.1, y, 289.25], .13, .13, gold, 'light')
    c.beam([361.4, y + (y < 16 ? .22 : -.22), 289.19], [394.6, y + (y < 16 ? .22 : -.22), 289.19], .055, .055, magenta, 'light')
  }
  for (const x of [360.9, 395.1]) c.beam([x, 11.1, 289.25], [x, 21.3, 289.25], .13, .13, gold, 'light')

  // SKY CLUB PROMOTION LED BILLBOARD (the right orange-circled screen).
  c.box(408.5, 16.2, 290.02, 25.1, 14.2, .72, 0x080812, 'metal')
  c.box(408.5, 16.2, 289.58, 24.1, 13.2, .12, 0x160b24, 'glass')
  c.plaque('HBTV SKY CLUB  •  AFTER DARK', 408.5, 16.2, screenZ, 23.1, 12.2, gold, 0)
  for (const y of [9.1, 23.3]) c.beam([396, y, 289.25], [421, y, 289.25], .12, .12, magenta, 'light')
  for (const x of [396, 421]) c.beam([x, 9.2, 289.25], [x, 23.2, 289.25], .12, .12, gold, 'light')

  // Two distinct nightlife venues flank the signature resort.
  building(c, 'Nightclub & DJ', 326, 320, 38, 43, 20, {
    style: 'studio', r: 5, trim: ink, accent: violet, tint: 0x211b34, variant: 2,
    type: 'door', info: 'Main dance floor, resident DJs and late-night events'
  })
  building(c, 'Live Music Lounge', 444, 320, 38, 43, 17, {
    style: 'resort', r: 6, trim: 0x32253a, accent: gold, tint: 0x332a3c, variant: 4,
    type: 'door', info: 'Live bands, acoustic sessions and premium lounge'
  })
  c.plaque('NIGHTCLUB  •  DJ', 326, 14.1, 298.35, 25, 2.8, violet)
  c.plaque('LIVE MUSIC LOUNGE', 444, 12.2, 298.35, 27, 2.6, gold)

  // Four premium, clearly legible venue fronts on the eastern leisure frontage.
  const venues = [
    { name: "Gentlemen's Club", x: 326, z: 370, w: 36, d: 24, h: 13, col: 0xffc84f, info: 'Adults-only members lounge (18+)' },
    { name: 'Strip Club', x: 367, z: 370, w: 36, d: 24, h: 13, col: magenta, info: 'Adults-only performance club (18+)' },
    { name: 'Soapland & Massage Spa', x: 408, z: 370, w: 36, d: 24, h: 12, col: 0xf2c56b, info: 'Adults-only private spa and massage suites (18+)' },
    { name: 'Hostess & Karaoke Club', x: 449, z: 370, w: 36, d: 24, h: 12, col: violet, info: 'Private karaoke rooms and hostess lounge (18+)' },
  ]
  for (const v of venues) {
    building(c, v.name, v.x, v.z, v.w, v.d, v.h, {
      style: 'shop', r: 4, trim: 0x231b2c, accent: v.col, tint: 0x302337,
      type: 'private', info: v.info
    })
    c.box(v.x, 2.2, v.z - v.d / 2 - .28, v.w * .82, .16, .16, v.col, 'light')
  }

  // A generous pedestrian forecourt: warm paving, palms, planters and a red-carpet arrival.
  c.flat(387, .101, 397, 152, .34, 0xffd1e7, 'stone')
  c.flat(387, .109, 393, 7.2, 49, 0x9f1c55, 'stone')
  for (let i = 0; i < 9; i++) {
    const x = 318 + i * 17.2
    c.box(x, .45, 388, 1.35, .9, 1.35, 0x302a35, 'metal')
    c.orb(x, 1.38, 388, 1.25, 1.6, 1.25, 0xe34da9, 'foliage', true)
    if (i % 2 === 0) streetlight(c, x + 4, 397, 5.4, gold)
  }
  for (const x of [310, 464]) {
    c.box(x, .32, 357, 3.4, .64, 3.4, 0x272b36, 'stone')
    palm(c, x, 357, 8.6)
  }
  // Low-rise rooftop terrace lights create a continuous magenta/gold skyline edge.
  for (let i = 0; i < 18; i++) {
    const x = 310 + i * 9
    c.column(x, 5.2, 405, .055, 10.4, i % 2 ? magenta : gold, 'light')
  }
}

function park(c: City) {
  const x = 234, z = 208
  lawn(c, x, z, 122, 113, 35)
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8
    ribbon(c, [[x, z], [x + Math.sin(a) * 61, z + Math.cos(a) * 59]], 5.4, .062, 0xfedca3)
    for (let j = 0; j < 7; j++) {
      const b = a + .16 + .47 * c.random(), r = 29 + c.random() * 26
      tree(c, x + Math.sin(b) * r, z + Math.cos(b) * r, 6.7 + c.random() * 7)
    }
    const b = a + .36
    bench(c, x + Math.sin(b) * 23, z + Math.cos(b) * 23, b + Math.PI)
    streetlight(c, x + Math.sin(b) * 25, z + Math.cos(b) * 25, 4.82)
  }
  c.ring(x, .07, z, 22.5, 22.5, 22.48, 0xe8dbc5)
  c.ring(x, .077, z, 19, 19, .24, golden, 'metal')
  garden(c, 205, 151, 51, 14, 10)
  building(c, 'Festival Garden', 272, 153, 45, 16, 9, { style: 'civic', accent: champagne })
  return fountain(c, x, z, 7.5)
}

export function constructLeisure(c: City) {
  const animate = park(c)
  nightlife(c)
  const promenade = ['Fashion Avenue', 'Atrium', 'Collection', 'Le Jardin', 'Cinema', 'Coffee', 'Bistro']
  for (let i = 0; i < 7; i++) {
    const x = 27 + i * 21.2, z = 251 - 10 * Math.sin(i * Math.PI / 6)
    building(c, promenade[i], x, z, 21.1, 17, i % 3 === 0 ? 18 : 12, { r: 1.25, style: 'shop', accent: i % 3 ? champagne : porcelain })
    streetlight(c, x + 7, z + 16, 5.68)
    if (i !== 3) cafe(c, x - 7, z + 16, i % 2 ? 0xbd5e52 : porcelain)
  }
  building(c, 'Family Entertainment', 353, 176, 59, 53, 20, { style: 'civic', r: 13, accent: 0xfab555 })
  building(c, 'Food District', 437, 169, 72, 38, 15, { r: 6, style: 'shop' })
  for (let i = 0; i < 4; i++) {
    building(c, ['Cafe Street', 'Saffron', 'Aria', 'Patisserie'][i], 339 + i * 37, 226, 32, 19, i % 2 ? 12 : 9, { r: 3, style: 'shop', yaw: Math.PI })
    cafe(c, 386 + i * 19, 201, 0xe7bd82)
    palm(c, 378 + i * 19, 202, 8.1)
  }
  // Sculptural turbine over the family plaza.
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16
    c.beam([353 + Math.cos(a) * 7, 20, 176 + Math.sin(a) * 7], [353 + Math.cos(a + .69) * 18, 28 + Math.sin(a) * 5.6, 176 + Math.sin(a + .69) * 18], 1.6, 1.6, i % 2 ? silver : cyan, i % 2 ? 'metal' : 'light')
  }
  building(c, 'Marina Clubhouse', 251, 285, 59, 24, 15, { style: 'resort', r: 9, yaw: -.34 })
  building(c, 'Marina Terminal', 32, 308, 35, 12, 8.4, { style: 'civic', r: 4, yaw: .43, accent: cyan })
  for (const x of [260, 282]) {
    palm(c, x, 322, 8); cafe(c, x + 5, 322)
  }
  return animate
}