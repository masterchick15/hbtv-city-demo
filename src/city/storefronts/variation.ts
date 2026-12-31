import type { City } from '../geometry'
import { offset } from '../spatial'
import type { StorefrontConfig } from './types'

const paints = [0xe8b7a2, 0xa9d3c5, 0xf1d9a0, 0xb9c8e8, 0xd7b3d8, 0xf0ece2, 0xc9785a, 0x9fbf8f]

/** Gives each shop its own upper storeys, window style, roofline and side walls. Set back to clear existing roof props. */
export function varyStore(c: City, cfg: StorefrontConfig) {
  const { x, z, width: w, depth: d, height: h, yaw } = cfg
  const n = [...cfg.id].reduce((s, ch) => s * 31 + ch.charCodeAt(0) >>> 0, 7)
  const paint = paints[n % 8], dark = paints[(n + 5) % 8]
  const box = (lx: number, y: number, lz: number, bw: number, bh: number, bd: number, color: number, finish: 'stone' | 'metal' | 'glass' | 'light' = 'stone') => {
    const [px, pz] = offset(x, z, lx, lz, yaw)
    c.box(px, y, pz, bw, bh, bd, color, finish, yaw)
  }
  const floors = 1 + (n >> 3) % 2, style = (n >> 5) % 4, front = d / 2 - 2.3, depth = d - 2.8, mid = front - depth / 2
  const top = h + floors * 3.2
  box(0, h + floors * 1.6, mid, w - .6, floors * 3.2, depth, paint)
  for (let f = 0; f < floors; f++) {
    const y = h + f * 3.2 + 1.7, bays = 3 + (n >> 7) % 3, step = (w - 1.6) / bays
    for (let i = 0; i < bays; i++) {
      const lx = (i - (bays - 1) / 2) * step, ww = step * (style === 1 ? .42 : .68), wh = style === 2 ? 1.3 : 2
      box(lx, y, front + .04, ww + .24, wh + .24, .1, 0xfaf4e8)
      box(lx, y, front + .11, ww, wh, .08, (n + i + f) % 3 ? 0xffd89a : 0x2b4258, (n + i + f) % 3 ? 'light' : 'glass')
      box(lx, y, front + .17, .07, wh, .06, 0xfaf4e8)
      if (style === 3) { box(lx, y - wh / 2 - .15, front + .4, ww + .5, .14, .8, dark); box(lx, y - wh / 2 + .4, front + .78, ww + .5, .07, .07, 0x2a2f36, 'metal') }
      else box(lx, y + wh / 2 + .26, front + .22, ww + .4, .14, .44, dark)
    }
  }
  // One finished roof for every store: cornice, gold trim, parapet with coping and a dark deck.
  const stone = 0xe9e1d0, gold = 0xc9a45c, rw = w - .6
  box(0, top + .04, mid, rw, .08, depth, 0x3b3d42)
  box(0, top - .16, mid, rw + .5, .32, depth + .5, stone)
  box(0, top - .38, mid, rw + .2, .1, depth + .2, gold, 'metal')
  const parapet = (lx: number, y: number, lz: number, bw: number, bd: number, height: number) => {
    box(lx, y + height / 2, lz, bw, height, bd, stone)
    box(lx, y + height + .06, lz, bw + .14, .12, bd + .14, gold, 'metal')
  }
  for (const end of [-1, 1]) {
    parapet(0, top, mid + end * (depth / 2 - .15), rw, .3, .7)
    parapet(end * (rw / 2 - .15), top, mid, .3, depth - .6, .7)
  }
  // Close off the ledge above the shop sign with a matching low parapet.
  parapet(0, h - .05, d / 2 - .2, w, .3, .5)
  for (const end of [-1, 1]) parapet(end * (w / 2 - .15), h - .05, (front + d / 2 - .35) / 2, .3, d / 2 - .35 - front, .5)

  // Side walls were blank slabs: give them pilasters and small windows.
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const lz = (i - 1) * d * .28
    box(side * (w * .47 + .25), h * .46, lz + d * .13, .18, h * .9, .35, paint)
    box(side * (w * .47 + .25), h * .5, lz, .1, 1.5, 1.3, (n + i) % 2 ? 0xffd89a : 0x2b4258, (n + i) % 2 ? 'light' : 'glass')
  }
}
