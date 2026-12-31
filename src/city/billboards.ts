/**
 * LED SCREENS AND BILLBOARDS — HOW TO ADD YOUR ADVERTS
 * 1. Save the image as public/ads/<id>.webp (ids are listed below). Nothing else to edit.
 *    Use the same width:height ratio as w:h to avoid cropping.
 * 2. To move, resize or add a screen, edit the BILLBOARDS list: x/z = position, y = centre height,
 *    yaw = facing (0 faces +z, Math.PI / 2 faces +x). Without an image it shows "TO BE DONE".
 */
import type { City } from './geometry'
import { cover, load, panel } from './storefronts/signage'

type Board = { id: string; x: number; y: number; z: number; w: number; h: number; yaw: number; post?: boolean }
const BILLBOARDS: Board[] = [
  // Mall wings facing the boulevard
  { id: 'mall-west', x: -65, y: 17, z: 56.8, w: 30, h: 14, yaw: 0 },
  { id: 'mall-east', x: 65, y: 17, z: 56.8, w: 30, h: 14, yaw: 0 },
  // Grand Arcade towers
  { id: 'arcade-west', x: -120.8, y: 28, z: 58, w: 28, h: 16, yaw: Math.PI / 2 },
  { id: 'arcade-east', x: 120.8, y: 28, z: 58, w: 28, h: 16, yaw: -Math.PI / 2 },
  // Street-level LED posters on the boulevard
  ...[93, 141].flatMap((z, i) => [-1, 1].map(s => ({ id: `street-${s < 0 ? 'west' : 'east'}-${i + 1}`, x: s * 23, y: 3.1, z, w: 2.8, h: 4.2, yaw: -s * Math.PI / 2, post: true }))),
]

export function billboards(c: City) {
  for (const b of BILLBOARDS) {
    const nx = Math.sin(b.yaw), nz = Math.cos(b.yaw)
    c.box(b.x, b.y, b.z, b.w + .5, b.h + .5, .3, 0x10141c, 'metal', b.yaw)
    if (b.post) { c.box(b.x, .5, b.z, .5, 1, .25, 0x10141c, 'metal', b.yaw); c.map.block(b.x, b.z, b.w, .6, 6, b.yaw) }
    for (const side of b.post ? [1, -1] : [1]) panel(c, b.w, b.h, b.x + nx * .17 * side, b.y, b.z + nz * .17 * side, b.yaw + (side < 0 ? Math.PI : 0), (g, W, H, redraw) => {
      g.fillStyle = '#14213d'; g.fillRect(0, 0, W, H)
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.font = '800 130px system-ui, sans-serif'; g.fillText('TO BE DONE', W / 2, H / 2, W * .85)
      g.font = '600 56px system-ui, sans-serif'; g.fillText(b.id, W / 2, H / 2 + 120, W * .85)
      redraw()
      load(`ads/${b.id}.webp`, img => { cover(g, img, W, H); redraw() })
    })
  }
}
