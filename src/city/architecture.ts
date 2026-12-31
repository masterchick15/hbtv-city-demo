import { customFor, overlay } from './signs'
import { City, champagne, cyan, footprint, golden, ink, porcelain, silver, warm, xyz } from './geometry'
import { offset, type ActionType } from './spatial'
import type { Point } from './plan'

type Style = 'office' | 'terrace' | 'civic' | 'works' | 'shop' | 'resort' | 'studio'
type Options = {
  style?: Style; r?: number; yaw?: number; accent?: number; tint?: number; trim?: number
  variant?: number; quiet?: boolean; label?: boolean; type?: ActionType; info?: string
}

export function entrance(c: City, name: string, x: number, z: number, yaw = 0, w = 10, accent = champagne,
  type: ActionType = 'door', text?: string, interactive = true) {
  const p = (a: number, b: number) => offset(x, z, a, b, yaw)
  const b = (a: number, y: number, d: number, width: number, height: number, depth: number, color: number, mat: 'metal' | 'glass' | 'stone' | 'light') => {
    const [sx, sz] = p(a, d)
    c.box(sx, y, sz, width, height, depth, color, mat, yaw)
  }
  const h = w > 16 ? 6.6 : 4.4
  b(0, h + .16, 1.9, w, .42, 4.7, ink, 'metal')
  b(0, h + .18, 4.27, w, .16, .09, accent, 'light')
  b(0, h / 2, .1, w * .66, h, .3, 0x213b4c, 'glass')
  const [px, pz] = p(0, 4.31)
  const hsign = Math.min(w / 6.2, 3.6)
  // REAL BRAND / VENUE LOGO PLACEHOLDER: this shared entrance-sign call is the
  // common insertion point for official logo artwork across all districts.
  // Replace the generated text plaque with a logo-textured panel when assets exist.
  const shopWindow = customFor(name, x, z).window
  if (shopWindow) {
    const [wx, wz] = p(0, .28)
    overlay(c, shopWindow, wx, h / 2, wz, w * .66, h, yaw, 'cover')
  }
  c.plaque(name, px, h + .22 + hsign / 2, pz, w, hsign, accent, yaw)
  for (const sign of [-1, 1]) {
    b(w * .43 * sign, h / 2, 3.55, .36, h, .36, silver, 'metal')
    b(w * .43 * sign, h / 2, 3.745, .1, h, .06, accent, 'light')
  }
  c.near(() => {
    for (const t of [-2, -1, 0, 1, 2]) b(t * w * .165, h / 2, .33, .115, h, .1, golden, 'metal')
    b(0, h * .69, .33, w * .67, .09, .1, silver, 'metal')
    for (const i of [-1, 1]) b(.22 * i, 1.36, .42, .055, 1.13, .13, porcelain, 'metal')
    b(0, h - .12, 2.8, w * .85, .06, .4, warm, 'light')
    c.flat(px, .109, pz, w * 1.5, 12, accent, 'halo', yaw)
  })
  const [tx, tz] = p(0, 2.3)
  if (interactive) c.map.entrance(tx, tz, name, type, text)
}

export function rails(c: City, a: Point, b: Point, y: number, accent = silver, height = 1.18) {
  c.beam(xyz(a, y + height), xyz(b, y + height), .085, .085, accent, 'metal')
  c.beam(xyz(a, y + .47), xyz(b, y + .47), .052, .052, silver, 'metal')
  const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2.7)
  for (let j = 0; j <= n; j++) {
    const u = j / n
    c.box(a[0] * (1 - u) + b[0] * u, y + height * .5, a[1] * (1 - u) + b[1] * u, .085, height, .085, accent, 'metal')
  }
}

export function plantRoom(c: City, x: number, y: number, z: number, w: number, d: number, yaw: number, tall = false, solar = false) {
  const [px, pz] = offset(x, z, 0, tall ? -d * .14 : 0, yaw)
  c.box(px, y + 1.25, pz, w * .42, 2.5, d * .26, 0x4b5866, 'metal', yaw)
  c.box(px, y + 2.56, pz, w * .44, .14, d * .28, silver, 'metal', yaw)
  for (const sign of [-1, 1]) {
    const [a, b] = offset(px, pz, w * .11 * sign, 0, yaw)
    const r = Math.min(w, d) * .078
    c.column(a, y + 2.78, b, r, .44, silver, 'metal')
    c.column(a, y + 3.02, b, r * .82, .05, 0x131d28)
  }
  if (tall && Math.min(w, d) > 36) {
    // Illuminated executive skyscraper helipad
    const [hx, hz] = offset(x, z, 0, d * .15, yaw)
    const hr = Math.min(w, d) * .2
    c.column(hx, y + .28, hz, hr, .52, 0x2b333d, 'stone')
    c.ring(hx, y + .56, hz, hr * .88, hr * .88, .32, golden, 'light', 32)
    for (const s of [-1, 1]) c.flat(...offset(hx, hz, s * hr * .32, 0, yaw).reduce((acc, v, i) => i ? [acc[0], y + .57, v] : [v, y + .57, 0], [0, 0, 0]) as [number, number, number], .45, hr * .76, porcelain, 'light', yaw)
    c.flat(hx, y + .57, hz, hr * .68, .42, porcelain, 'light', yaw)
  } else if (solar && w > 30) {
    for (let row = -1; row <= 1; row += 2) {
      const [sx, sz] = offset(x, z, 0, row * d * .26, yaw)
      c.box(sx, y + .48, sz, w * .62, .08, d * .12, 0x162942, 'glass', yaw)
    }
  }
}

// The same construction system produces setback offices, deep balconies,
// fluted civic halls, sound stages and smaller continuous retail units.
export function building(c: City, name: string, x: number, z: number, w: number, d: number, h: number, o: Options = {}) {
  const style = o.style ?? 'office', yaw = o.yaw ?? 0
  const round = o.r ?? (style === 'resort' ? Math.min(w, d) * .31 : style === 'works' ? .1 : 2.7)
  const resort = style === 'terrace' || style === 'resort', work = style === 'works' || style === 'studio'
  // Restrained real-world facade palette: neutral low-chroma glass and stone,
  // with the warm accents reserved for signage and architectural lighting.
  const materials = [0x9eafb8, 0x778b98, 0xaeb9bd, 0x879b9d, 0xc2c1b8]
  const variant = o.variant ?? Math.floor(c.random() * 5)
  const glass = o.tint ?? materials[variant % 5]
  const trim = o.trim ?? (resort ? 0xc9b99f : variant % 2 ? 0x687783 : 0x9b9b91)
  const accent = o.accent ?? (work ? cyan : warm)
  const p = (a: number, b: number) => offset(x, z, a, b, yaw)
  const loop = (inset: number, shift = 0) => {
    const [ax, az] = p(shift, 0)
    return footprint(ax, az, w - inset * 2, d - inset * 2, round < 0 ? -1 : Math.max(.1, round - inset * .35), yaw)
  }
  const base = loop(0), toe = loop(-.46), podium = Math.min(h * .59, h > 35 ? 10 : 6.2)
  c.map.block(x, z, w, d, h, yaw, round)
  c.flat(x, .073, z, w * 1.57 + 9, d * 1.57 + 9, 0x03060b, 'shade', yaw)
  c.skin(base, base, .02, podium, 0xeeeeee, work ? 'office' : 'shop', work ? 24 : 19, h > 35 ? 2 : 1)
  c.slab(toe, podium - .61, podium + .07, trim, 'metal')
  c.skin(toe, toe, podium - .13, podium + .08, accent, 'light')
  const n = Math.max(1, Math.floor((h - podium) / (resort ? 4 : 22)))
  const dh = (h - podium) / n
  let last = base
  for (let j = 0; j < n; j++) {
    const y = podium + dh * j
    const inset = Math.min(w, d) * (resort ? .05 + .02 * Math.floor(j / 4) : .028 + j * .025)
    const shift = variant % 3 === 0 && h > 38 ? inset * .81 : 0
    const body = loop(inset, shift), ledge = loop(inset - (resort ? 1.67 : .49), shift)
    const wall = work ? style === 'works' ? 0x9baabc : ink : glass
    c.skin(body, body, y, y + dh, wall, work ? 'metal' : 'office', 26, Math.max(1, Math.round(dh / 3.8)))
    c.slab(ledge, y + dh - (resort ? .48 : .84), y + dh, trim)
    if (resort) {
      // Sleek dark-tinted glass balcony balustrades around every luxury terrace floor
      const railLoop = loop(inset - 1.52, shift)
      c.skin(railLoop, railLoop, y + .02, y + 1.08, 0x1b3348, 'glass')
      c.skin(railLoop, railLoop, y + 1.06, y + 1.14, trim, 'metal')
    }
    if (resort || style === 'shop' || j === n - 1) c.skin(ledge, ledge, y + dh - .13, y + dh + .015, accent, 'light')
    if (!resort && h > 30 && variant % 2) {
      for (let t = -3; t <= 3; t++) {
        const [a, b] = p(t * w * .082 + shift, d / 2 - inset)
        c.box(a, y + dh / 2, b, .34, dh, .86, trim, 'metal', yaw)
      }
    }
    last = body
  }
  c.skin(last, last, h, h + .78, trim, 'metal')
  // Position-based choice keeps every building's look the same on each load.
  const look = Math.abs(Math.round(x * 7 + z * 13 + h))
  const pattern = look % 5, face = Math.min(w, d) * .06
  if (h > 16 && style !== 'shop' && !work) {
    const tone = [0x9a8f7e, 0x737d83, 0xb6b1a6, 0x46545d, 0x88766a][Math.floor(look / 5) % 5]
    const top = h - 1.2, rise = top - podium, cols = Math.max(3, Math.floor(w / 4.5))
    for (const side of [1, -1]) {
      const at = (t: number) => p(t * (w - 7) / 2, side * (d / 2 - face))
      if (pattern === 0) for (let i = 0; i <= cols; i++) { const [a, b] = at(i / cols * 2 - 1); c.box(a, podium + rise / 2, b, .18, rise, .48, tone, 'metal', yaw) }
      if (pattern === 1) for (let y = podium + 3.8; y < top; y += 3.8) { const [a, b] = at(0); c.box(a, y, b, w - 6, .34, .8, tone, 'stone', yaw) }
      if (pattern === 2) for (let y = podium + 1; y < top - 3; y += 3.8) for (let i = y % 7.6 < 3.8 ? 0 : 1; i <= cols; i += 2) {
        const [a, b] = at(i / cols * 2 - 1); c.box(a, y, b, 2.45, .14, .72, tone, 'metal', yaw); c.box(a, y + .6, b, 2.3, .9, .82, 0x344b5a, 'glass', yaw)
      }
      if (pattern === 3) for (let y = podium, i = 0; y < top - 6; y += 7.6, i++) {
        const [a, b] = at(i % 2 ? 1 : -1), [e, g] = at(i % 2 ? -1 : 1); c.beam([a, y, b], [e, y + 7.6, g], .42, .42, tone, 'metal')
      }
      if (pattern === 4) for (let i = 0; i < 3; i++) { const [a, b] = at((i - 1) * .7); c.box(a, podium + rise / 2, b, 1.8, rise, .9, tone, 'stone', yaw) }
    }
    if (pattern === 1) { const crown = loop(Math.min(w, d) * .24); c.skin(crown, crown, h, h + 5.5, 0xaed4ea, 'office', 24, 1); c.cap(crown, h + 5.5, tone) }
    if (pattern === 3) for (const s of [-1, 1]) { const [a, b] = p(s * w * .3, -d * .3); c.cone(a, h + 4.5, b, .9, 8, tone, 'metal') }
    if (pattern === 4) for (let i = -2; i <= 2; i++) { const [a, b] = p(i * w * .12, d * .24); c.orb(a, h + 1.5, b, 1.3, 1.5, 1.3, 0x4f8e46, 'foliage', true) }
  }
  if (style !== 'shop') plantRoom(c, x, h, z, w, d, yaw, h > 72, work)
  if (style === 'civic' || work || style === 'resort') {
    const n = Math.max(4, Math.round(w / 4.1))
    for (let i = 0; i <= n; i++) {
      const a = (i / n - .5) * w * .89
      const [bx, bz] = p(a, d / 2 + .3)
      if (Math.abs(a) < w * .18 && !work) continue
      c.box(bx, h / 2, bz, work ? .5 : .68, h, 1.26, trim, 'metal', yaw)
      if (i % 2 === 0) {
        const [ax, az] = p(a, d / 2 + .96)
        c.box(ax, h * .55, az, .15, h * .85, .21, accent, 'light', yaw)
      }
    }
  }
  if (h > 35 && o.label !== false) {
    // REAL BRAND LOGO PLACEHOLDER: official tower / anchor-tenant logo artwork
    // can be mounted on this generated high-rise identity panel.
    const [sx, sz] = p(0, d * .5 + .7)
    c.plaque('HBTV', sx, h - 4, sz, Math.min(22, w * .65), 3.3, accent, yaw)
  }
  if (name) {
    const [ex, ez] = p(0, d / 2 + .11)
    entrance(c, name, ex, ez, yaw, Math.min(w * .78, h > 24 ? 21 : 15), accent, o.type, o.info, !o.quiet)
  }
}

export function antenna(c: City, x: number, y: number, z: number, h: number) {
  c.column(x, y + h / 2, z, .22, h, silver, 'metal')
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2
    const end: [number, number, number] = [x + Math.cos(a) * h * .112, y, z + Math.sin(a) * h * .112]
    c.beam(end, [x, y + h * .79, z], .23, .23, silver, 'metal')
    c.column(x, y + h * (.49 + i * .22), z, .45, .91, 0xff5747, 'light')
  }
}