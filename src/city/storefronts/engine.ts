import { varyStore } from './variation'
import * as T from 'three'
import { City, footprint } from '../geometry'
import { offset } from '../spatial'
import { customFor } from '../signs'
import { cover, load, panel } from './signage'
import { paintInterior, views } from './interiors'
import type { StoreArchetype, StorefrontConfig } from './types'

const palettes = {
  technology: { facade: 0x172536, secondary: 0xdce7ee, glass: 0x7bb7d4, trim: 0x9fb6c6, accent: 0x1428a0, interior: 0xe5edf2, floor: 0x7b8790, warmLight: 0xcdeaff },
  'cozy-cafe': { facade: 0x3c3027, secondary: 0x9b7957, glass: 0x9c7655, trim: 0x493528, accent: 0x08764b, interior: 0x604833, floor: 0x7b6249, warmLight: 0xffc77d },
  'premium-cafe': { facade: 0x292725, secondary: 0xb99a70, glass: 0x7d9291, trim: 0xc7a879, accent: 0x8d2332, interior: 0x302a28, floor: 0x938879, warmLight: 0xffd8a1 },
  convenience: { facade: 0xf4f1e8, secondary: 0x26333b, glass: 0x9cc9d7, trim: 0xf8f4e8, accent: 0xe52b32, interior: 0xf1eee5, floor: 0x9ba6a8, warmLight: 0xfff0c4 },
  'casual-retail': { facade: 0xe7e2d9, secondary: 0x343943, glass: 0xa7c4d1, trim: 0xffffff, accent: 0xe33238, interior: 0xe8e5df, floor: 0xa6a29a, warmLight: 0xffe2bd },
  'luxury-retail': { facade: 0xe8e2d7, secondary: 0x25282c, glass: 0x9eabb1, trim: 0xc5a36d, accent: 0x17191d, interior: 0xe9e1d5, floor: 0xc2b8a8, warmLight: 0xffe0b0 },
  'fast-food': { facade: 0xb3161c, secondary: 0x7c1015, glass: 0xa7c4d1, trim: 0xf6f0e4, accent: 0xffc72c, interior: 0x6b1a17, floor: 0xb9a58a, warmLight: 0xffd36b },
  'sports-retail': { facade: 0x171b20, secondary: 0x3d444b, glass: 0x8ba6b5, trim: 0xe8edf0, accent: 0xf1f1ed, interior: 0x252a30, floor: 0x555d65, warmLight: 0xdcecff },
  'sports-brand': { facade: 0x11161c, secondary: 0x313a44, glass: 0x86a8b8, trim: 0xe7edf1, accent: 0xeeeeea, interior: 0x1c2229, floor: 0x424b54, warmLight: 0xdcecff },
} as const

export function paletteFor(type: StoreArchetype) { return palettes[type] }

const labels: Record<StoreArchetype, string> = {
  technology: 'CÔNG NGHỆ', 'cozy-cafe': 'CÀ PHÊ', 'premium-cafe': 'NHÀ HÀNG · CÀ PHÊ',
  convenience: 'CỬA HÀNG TIỆN LỢI · 24/7', 'fast-food': 'THỨC ĂN NHANH', 'casual-retail': 'MUA SẮM · ĐỜI SỐNG',
  'luxury-retail': 'BOUTIQUE', 'sports-retail': 'THỂ THAO', 'sports-brand': 'THỂ THAO · SNEAKERS',
}
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')

const paintStoreSign = (id: string, w: number, c: City, sx: number, h: number, sz: number, yaw: number) => { 
    load(`signs/${id}.webp`, img => {

    // Physical dimensions of the storefront signboard.
    const signW = w;          // Match storefront width exactly.
    const signH = 2.0; // Adjust to actual fascia height.

    panel(
      c,
      signW,
      signH,
      sx,
      h * 0.86,
      sz,
      yaw,
      (g, W, H, redraw) => {

        // Cover the entire signboard without stretching the image.
        const scale = Math.max(
          W / img.naturalWidth,
          H / img.naturalHeight
        );

        const drawW = img.naturalWidth * scale;
        const drawH = img.naturalHeight * scale;

        const offsetX = (W - drawW) / 2;
        const offsetY = (H - drawH) / 2;

        g.clearRect(0, 0, W, H);

        g.drawImage(
          img,
          offsetX,
          offsetY,
          drawW,
          drawH
        );

        redraw();
      },
      true
    );

  })
  
}

/** Reusable procedural storefront. Local +Z is the public-facing side. */
export function createStorefront(c: City, cfg: StorefrontConfig) {
  const { x, z, width: w, depth: d, height: h, yaw, palette: p, archetype: type } = cfg
  const at = (lx: number, lz: number) => offset(x, z, lx, lz, yaw)
  const box = (lx: number, y: number, lz: number, bw: number, bh: number, bd: number, color: number, finish: 'stone' | 'metal' | 'glass' | 'light' = 'stone') => {
    const [px, pz] = at(lx, lz)
    c.box(px, y, pz, bw, bh, bd, color, finish, yaw)
  }
  const f = d * .5 // frontage plane
  const sides = [-1, 1]

  // Shell: rear and side walls, floor and a matte ceiling (no glowing slab).
  c.map.block(x, z, w, d, h, yaw, Math.min(1.5, w * .06))
  c.flat(x, .055, z, w + 3.2, d + 3.2, 0x05090e, 'shade', yaw)
  c.slab(footprint(x, z, w + .8, d + .8, 1.1, yaw), .05, .42, p.trim, 'metal')
  const [fx, fz] = at(0, 0)
  c.flat(fx, .62, fz, w - .5, d - .5, p.floor, 'stone', yaw)
  box(0, h * .48, -d * .47, w - 1.2, h * .94, .42, p.facade)
  for (const s of sides) box(s * w * .47, h * .48, 0, .42, h * .94, d - .5, p.facade)
  box(0, h - .2, 0, w, .3, d, p.secondary)
  for (const s of sides) box(s * w * .25, h - .42, d * .36, .14, .08, d * .2, p.warmLight, 'light')

  varyStore(c, cfg)

  // Storefront glazing is built as a shallow architectural assembly.
  // The image remains the realism source, but is recessed behind a physical frame.
  const custom = customFor(cfg.id, x, z)
  const view = views[cfg.id], bw = w - .8, bh = h * .72, bay = bw / view.bays
  const imageRecess = .62
  const imageZ = f - imageRecess
  const imageWidth = bw - .34
  const imageHeight = bh - .22
  const [ix, iz] = at(0, imageZ)
  panel(c, imageWidth, imageHeight, ix, .5 + bh / 2, iz, yaw, paintInterior(cfg.id, custom.window ?? cfg.imagePanels?.[0]))

  // Deep jambs and head/sill returns connect the recessed image to the street facade.
  const revealDepth = imageRecess + .12
  const revealMidZ = f - imageRecess / 2 + .02
  for (const side of sides) {
    box(side * (bw / 2 - .08), .5 + bh / 2, revealMidZ, .16, bh, revealDepth, p.secondary, 'metal')
  }
  box(0, .5 + bh - .07, revealMidZ, bw, .14, revealDepth, p.secondary, 'metal')
  box(0, .57, revealMidZ, bw, .14, revealDepth, p.secondary, 'metal')

  // Mullions sit forward of the image and visually divide the glazing into bays.
  for (let i = 0; i <= view.bays; i++) {
    const lx = -bw / 2 + i * bay
    box(lx, .5 + bh / 2, f + .12, .12, bh, .16, p.trim, 'metal')
  }
  box(0, .5 + bh * .8, f + .12, bw, .09, .16, p.trim, 'metal')

  // A restrained glass sheet catches light while keeping the shop interior readable.
  const [gx, gz] = at(0, f + .225)
  const glass = new T.Mesh(
    new T.PlaneGeometry(bw - .12, bh - .08),
    new T.MeshPhysicalMaterial({
      color: 0xd9edf2,
      transparent: true,
      opacity: .105,
      roughness: .16,
      metalness: .08,
      clearcoat: .65,
      clearcoatRoughness: .12,
      depthWrite: false,
      side: T.DoubleSide,
    })
  )
  glass.position.set(gx, .5 + bh / 2, gz)
  glass.rotation.y = yaw
  glass.renderOrder = 3
  c.scene.add(glass)
  c.onDispose(() => {
    glass.geometry.dispose()
    ;(glass.material as T.Material).dispose()
  })

  // Door stiles and handle are foreground geometry, not part of the image.
  const doorCenter = -bw / 2 + (view.door + .5) * bay
  for (const side of sides) {
    box(doorCenter + side * (bay * .48), .5 + bh / 2, f + .17, .075, bh, .12, p.trim, 'metal')
  }
  box(doorCenter + bay * .34, 2.0, f + .205, .045, .62, .045, 0xe8edf0, 'metal')

  // Fascia sign: logo badge + store name + category, always legible.
  const [sx, sz] = at(0, f + .75)

  // // Custom picture if signImage is set; the drawn sign if it is not set or cannot load.
  paintStoreSign(cfg.id, w, c, sx, h, sz, yaw)


  // Silhouette and street props: each category reads from its shape alone.
  if (type === 'cozy-cafe' || type === 'premium-cafe') {
    // Striped scalloped awning, pavement tables.
    for (let i = 0; i < 12; i++) {
      const lx = (i - 5.5) * w / 12, color = i % 2 ? 0xf3ead8 : p.accent
      box(lx, h * .71, f + .9, w / 12, .18, 1.9, color)
      box(lx, h * .71 - .3, f + 1.82, w / 12 - .12, .46, .1, color)
    }
    for (const s of sides) {
      const lx = s * w * .34
      box(lx, 1.05, f + 1.5, 1.2, .12, 1.2, p.trim, 'metal'); box(lx, .6, f + 1.5, .14, .9, .14, p.trim, 'metal')
      for (const o of sides) box(lx + o * .95, .7, f + 1.5, .5, .14, .5, p.secondary)
    }
    if (type === 'cozy-cafe') for (const s of sides) for (let i = 0; i < 4; i++) box(s * (w * .5 - i * .42), h * .34, f + .2, .18, h * .68, .2, p.secondary)
  } else if (type === 'fast-food') {
    // Lit menu board.
    box(w * .36, 1.9, f + .7, 1.7, 2.3, .2, 0x17110f)
    for (let i = 0; i < 4; i++) box(w * .36, 1.2 + i * .45, f + .83, 1.3, .16, .05, p.accent, 'light')
  } else if (type === 'sports-retail' || type === 'sports-brand') {
    // Running-track stripes.
    for (let i = 0; i < 3; i++) c.flat(...((): [number, number, number] => { const [px, pz] = at(0, f + .8 + i * .55); return [px, .46, pz] })(), w - 1, .24, i === 1 ? 0xffffff : 0xd9572b, 'stone', yaw)
  } else if (type === 'technology') {
    // Seamless white-edged cube frame with a blue LED outline.
    for (const s of sides) box(s * (w * .5 + .15), h * .5, f + .5, .5, h, 1.4, p.secondary, 'metal')
    box(0, h + .2, f + .5, w + .8, .5, 1.4, p.secondary, 'metal')
    for (const s of sides) box(s * (w * .5 - .2), h * .5, f + 1.15, .1, h * .96, .1, 0x3a8dff, 'light')
    box(0, h * .73, f + .6, w - .5, .1, .1, 0x3a8dff, 'light')
  } else if (type === 'luxury-retail') {
    // Tall stone colonnade, clipped topiary.
    for (const s of sides) for (const lx of [w * .5, w * .37]) box(s * lx, h * .39, f + .6, .55, h * .76, .55, p.facade)
    for (const s of sides) { box(s * w * .25, .75, f + 1.1, .8, .65, .8, p.accent); box(s * w * .25, 1.7, f + 1.1, .65, 1.3, .65, 0x2f5a38) }
  } else {
    // Lifestyle: shopping-bag totem.
    box(w * .39, 1.35, f + .9, 1.5, 1.7, .8, p.accent)
    for (const s of sides) box(w * .39 + s * .35, 2.45, f + .9, .1, .5, .1, p.trim, 'metal')
    box(w * .39, 2.7, f + .9, .8, .1, .1, p.trim, 'metal')
  }

  // Holiday wreath above the door (cafés already have awnings there).
  if (!type.includes('cafe')) {
    const [wx, wz] = at(-bw / 2 + (view.door + .5) * bay, f + .95)
    const wreath = new T.Mesh(new T.TorusGeometry(.62, .17, 8, 24), new T.MeshStandardMaterial({ color: 0x1f5c38 }))
    wreath.position.set(wx, h * .69, wz); wreath.rotation.y = yaw; c.scene.add(wreath)
    box(-bw / 2 + (view.door + .5) * bay, h * .69 - .62, f + 1.15, .5, .26, .1, 0xd71920, 'light')
  }

  const [doorX, doorZ] = at(0, d * .56)
  c.map.entrance(doorX, doorZ, cfg.brand, 'door', `${cfg.brand} · ${labels[type]}`)
  return { brand: cfg.brand, archetype: type }
}
