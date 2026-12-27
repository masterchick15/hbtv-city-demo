import { antenna, building } from './architecture'
import { City, cyan, golden, ink, porcelain, silver, type V } from './geometry'
import { garden, palm, streetlight } from './landscape'
import { TAU } from './plan'

function dish(c: City, x: number, z: number, base: number, r: number) {
  const h = base + r * .91
  c.column(x, base + r / 2, z, r * .19, r, silver, 'metal')
  const point = (a: number, k: number): V => {
    const rise = k * k * r * .38, b = Math.sin(a) * r * k
    return [x + r * Math.cos(a) * k, h + rise * .71 - b * .7, z + rise * .7 + b * .71]
  }
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24, b = (i + 1) * TAU / 24
    for (let n = 0; n < 5; n++) {
      const p = point(a, n / 5), q = point(b, n / 5), s = point(b, (n + 1) / 5), v = point(a, (n + 1) / 5)
      c.quad(p, q, s, v, porcelain)
      c.quad(v, s, q, p, silver, 'metal')
    }
    if (i % 8 === 0) c.beam(point(a, 1), [x, h + r * .81, z + r * .82], .13, .13, silver)
  }
  c.orb(x, h + r * .81, z + r * .82, .58, .74, .58, ink)
}

function loadingBays(c: City, x: number, z: number, n: number) {
  for (let j = 0; j < n; j++) {
    const tx = x + j * 7.8
    c.box(tx, 2.55, z, 5.43, 5.1, .41, 0x546478, 'metal')
    c.near(() => {
      for (let i = 0; i < 10; i++) c.box(tx, .4 + i * .45, z + .24, 5.2, .075, .1, silver, 'metal')
      c.plaque(`Dock 0${j + 1}`, tx, 5.81, z + .33, 4.8, .84)
      for (const s of [-1, 1]) c.box(tx + s * 2.9, .77, z + .52, .21, 1.54, .22, golden)
    })
    for (const s of [-1, 1]) c.flat(tx + 2.55 * s, .083, z + 7, .14, 14, 0xe3c56e)
    if (j % 3 === 0) {
      c.box(tx, 2.1, z + 6, 3.3, 2.8, 8.43, porcelain)
      c.box(tx, 1.61, z + 11.6, 3.2, 2.54, 2.7, 0x366294, 'metal')
      c.box(tx, 2.24, z + 12.96, 2.9, 1.09, .06, ink, 'glass')
      c.plaque('HBTV', tx, 1.34, z + 13.01, 2, .62)
      for (const t of [3.45, 9.4, 11.48]) c.box(tx, .56, z + t, 3.45, 1.09, 1.04, 0x15171c)
      c.map.block(tx, z + 7.5, 3.42, 11, 3.5)
    }
  }
}

export function constructMedia(c: City) {
  const shop = { style: 'studio', r: 1.4, accent: cyan } as const
  building(c, 'HBTV Studio Center', -310, -278, 114, 70, 31, shop)
  for (const x of [-343, -278]) dish(c, x, -263, 31, 11)
  antenna(c, -304, 31, -287, 40)
  c.plaque('HBTV', -310, 23, -241.8, 45, 9, cyan)
  loadingBays(c, -219, -244, 4)
  building(c, 'Digital Production', -198, -265, 65, 40, 22, { ...shop, yaw: Math.PI })
  building(c, 'Broadcasting HQ', -187, -356, 67, 75, 96, { r: 10, variant: 1, accent: cyan })
  antenna(c, -188, 98, -350, 46)
  building(c, 'News Center', -276, -368, 70, 66, 66, { accent: cyan, r: 8 })
  c.plaque('HBTV News', -276, 42, -334, 39, 8, 0x55beff)
  building(c, 'Virtual Production', -348, -367, 53, 72, 27, shop)
  building(c, 'Trophy Factory', -437, -271, 72, 57, 24, { style: 'works', r: .5, accent: golden, yaw: Math.PI })
  loadingBays(c, -461, -241, 7)
  building(c, 'Goods Manufacturing', -437, -361, 69, 66, 18, { style: 'works', accent: golden })
  dish(c, -437, -271, 26, 8)
  building(c, 'Model & Photo Studios', -433, -161, 67, 51, 17, shop)
  building(c, 'Media Innovation Lab', -334, -164, 64, 52, 42, { r: 11, accent: cyan, yaw: -.13 })
  building(c, 'Gallery', -264, -178, 47, 28, 15, { style: 'civic', accent: cyan })
  c.ring(-258, .085, -142, 17, 10, .72, cyan, 'light')
  for (const j of [-1, 0, 1]) {
    const h = 14 - Math.abs(j) * 6
    c.beam([-256 + j * 3, 0, -142], [-261 + j * 3, h, -142], 1.86, 1.86, silver, 'metal')
    c.beam([-255 + j * 3, 0, -142], [-260 + j * 3, h, -142], .24, .24, cyan, 'light')
  }
  for (let i = 0; i < 6; i++) {
    palm(c, -362 + i * 18, -222, 8)
    streetlight(c, -353 + i * 18, -222, 6, cyan)
  }
  garden(c, -147, -315, 15, 167, 17)
  garden(c, -287, -409, 162, 11, 20)
  garden(c, -235, -321, 18, 41, 8)
}