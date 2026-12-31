import { bladeRect, screenRect } from './adAtlas'
import type { City } from './geometry'
import type { UVRect } from './materials'
import { offset } from './spatial'

/** Hangs screens and shop signs on the front and back of a building. Seeded by position, so layout is stable. */
export function dressFacade(c: City, x: number, z: number, w: number, d: number, h: number, yaw: number, corner: number, podium: number, shift: number, inset: number) {
  const seed = Math.abs(Math.round(x * 7 + z * 13))
  const flat = w - 2 * Math.max(0, corner)
  const panel = (side: number, a: number, depth: number, y: number, pw: number, ph: number, uv: UVRect) => {
    const turn = yaw + (side < 0 ? Math.PI : 0)
    const [cx, cz] = offset(x, z, shift + a * side, depth * side, yaw)
    const l = offset(cx, cz, -pw / 2, 0, turn), r = offset(cx, cz, pw / 2, 0, turn)
    c.quad([l[0], y - ph / 2, l[1]], [r[0], y - ph / 2, r[1]], [r[0], y + ph / 2, r[1]], [l[0], y + ph / 2, l[1]], 0xffffff, 'ad', uv)
  }
  for (const side of [1, -1]) {
    const n = seed + (side < 0 ? 3 : 0)
    const sw = Math.min(16, flat - inset * 2 - 3), sh = Math.min(sw * .625, h - podium - 2.5)
    if (sw >= 6 && sh >= 3.5) panel(side, 0, d / 2 - inset + .6, podium + 1.2 + sh / 2, sh * 1.6, sh, screenRect(n))
    const bh = Math.min(4.6, podium - 1.6)
    if (flat >= 10 && bh >= 3) for (const end of [-1, 1]) panel(side, end * (flat / 2 - 1), d / 2 + .62, 1.2 + bh / 2, bh * .36, bh, bladeRect(n * 2 + end + 8))
  }
}
