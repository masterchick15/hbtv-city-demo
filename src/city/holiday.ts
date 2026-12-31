/** Christmas and New Year 2027 dressing. Remove the holiday(c) call in central.ts after the season. */
import * as T from 'three'
import type { City } from './geometry'
import { panel } from './storefronts/signage'

const bulbs = [0xffd36b, 0xff4d4d, 0x5ee08a, 0x6db8ff]
export function holiday(c: City) {
  // Giant tree south of the fountain.
  const green = new T.MeshStandardMaterial({ color: 0x1f5c38, roughness: .9 })
  ;[[5, 5, 3.6], [4, 4.5, 6.2], [2.9, 4, 8.8], [1.8, 3.2, 11.2]].forEach(([radius, height, y]) => {
    const cone = new T.Mesh(new T.ConeGeometry(radius, height, 24), green)
    cone.position.set(0, y, 124); c.scene.add(cone)
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; c.box(Math.cos(a) * radius * .82, y - height * .32, 124 + Math.sin(a) * radius * .82, .3, .3, .3, bulbs[i % 4], 'light') }
  })
  c.box(0, .9, 124, 1, 1.8, 1, 0x4a2e1c, 'stone'); c.box(0, 13.2, 124, .9, .9, .3, 0xffe27a, 'light')
  ;[-4, -1.5, 2, 4.2].forEach((x, i) => { c.box(x, .6, 128 - (i % 2), 1.3, 1.2, 1.3, bulbs[i], 'stone'); c.box(x, 1.22, 128 - (i % 2), 1.34, .08, .25, 0xffffff, 'metal') })
  c.map.block(0, 124, 10, 10, 13, 0)
  // Sagging light strings across the boulevard.
  for (const z of [77, 109, 141, 157]) {
    for (let i = 0; i < 40; i++) c.box(-32 + i * 1.64, 9.5 - Math.sin(i / 39 * Math.PI) * 1.8, z, .22, .22, .22, bulbs[i % 4], 'light')
    for (const s of [-1, 1]) c.column(s * 32.5, 4.8, z, .1, 9.6, 0x1b222e, 'metal')
  }
  // Welcome arch.
  for (const s of [-1, 1]) c.box(s * 12, 4.5, 67, .6, 9, .6, 0x8d1f28, 'metal')
  for (const yaw of [0, Math.PI]) panel(c, 24.6, 3, 0, 9.4, 67 + (yaw ? -.05 : .05), yaw, (g, W, H, redraw) => {
    g.fillStyle = '#8d1f28'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#ffe6a3'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.font = `800 ${H * .5}px system-ui, sans-serif`; g.fillText('CHÚC MỪNG NĂM MỚI 2027', W / 2, H / 2, W * .92)
    redraw()
  })
}
