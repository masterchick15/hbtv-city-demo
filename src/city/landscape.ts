import * as T from 'three/webgpu'
import { champagne, City, cyan, ellipse, footprint, golden, ink, silver, warm, xyz } from './geometry'
import { TAU } from './plan'
import { offset } from './spatial'

export function streetlight(c: City, x: number, z: number, height = 6.4, hue = warm, yaw = 0) {
  c.column(x, height * .46, z, .09, height * .92, 0x1b222e, 'metal')
  c.column(x, .42, z, .18, .84, 0x141a24, 'metal')
  c.column(x, .86, z, .195, .08, golden, 'metal')
  const [hx, hz] = offset(x, z, 0, .78, yaw)
  c.beam([x, height * .91, z], [hx, height, hz], .078, .078, 0x222c3a, 'metal')
  c.box(hx, height + .04, hz, .34, .095, .78, 0x161d28, 'metal', yaw)
  c.box(hx, height - .025, hz, .26, .05, .64, hue, 'light', yaw)
  c.flat(hx, .108, hz, height * 2.15, height * 2.15, hue, 'halo')
  c.near(() => {
    c.orb(hx, height - .09, hz, .3, .18, .44, hue, 'halo')
  })
}

export function tree(c: City, x: number, z: number, h = 8, base = 0) {
  const r = c.random, y = base + h * .7
  const greens = [0x3d7a42, 0x4f8e46, 0x326a3b, 0x5e9c49, 0x44804b, 0x67a34d]
  const green = greens[Math.floor(r() * greens.length)]
  c.column(x, base + .28 * h, z, .042 * h, .56 * h, 0x8a7562, 'bark')
  c.column(x, base + .06 * h, z, .062 * h, .12 * h, 0x786554, 'bark')
  c.orb(x, y + .04 * h, z, .38 * h, .32 * h, .37 * h, green, 'foliage', true, r() * TAU)
  c.flat(x, base + .094, z, 1.32 * h, 1.32 * h, 0x05140c, 'shade')
  c.near(() => {
    for (let j = 0; j < 7; j++) {
      const a = (j + r() * .45) * TAU / 7
      const dist = (.17 + (j % 2) * .1) * h
      const [tx, tz] = offset(x, z, dist, 0, a)
      const cy = y + (j % 3 - 1) * h * .11 + (r() - .5) * h * .09
      const sub = greens[(j + Math.floor(r() * 3)) % greens.length]
      c.orb(tx, cy, tz, .24 * h, .21 * h, .24 * h, sub, 'foliage', true, a)
      if (j < 4) c.beam([x, base + h * .34, z], [tx, cy - .05 * h, tz], .028 * h, .028 * h, 0x7a6655, 'bark')
    }
  })
  if (!base) c.map.block(x, z, .31, .31, h / 2)
}

export function palm(c: City, x: number, z: number, h = 9.5, base = 0) {
  const r = c.random
  const leanA = r() * TAU
  const lean = (.24 + r() * .34) * (h / 9.5)
  const [topX, topZ] = offset(x, z, 0, lean, leanA)
  const crownH = 1.15
  const y = h + base

  // Segmented curved grey-tan Royal Palm trunk with realistic fibrous bark + green crownshaft
  const segs = 5
  for (let s = 0; s < segs; s++) {
    const u0 = s / segs, u1 = (s + 1) / segs
    const c0 = u0 * u0, c1 = u1 * u1
    const [x0, z0] = offset(x, z, 0, lean * c0, leanA)
    const [x1, z1] = offset(x, z, 0, lean * c1, leanA)
    const y0 = base + (h - crownH) * u0, y1 = base + (h - crownH) * u1
    const thick = .42 - u0 * .14
    c.beam([x0, y0, z0], [x1, y1, z1], thick, thick, s % 2 ? 0xc2b6a4 : 0xaea18f, 'bark')
  }
  const [csX, csZ] = offset(x, z, 0, lean * .78, leanA)
  c.beam([csX, y - crownH, csZ], [topX, y, topZ], .31, .31, 0x4f8a40, 'foliage')
  for (let k = 0; k < 3; k++) {
    const ca = k * TAU / 3 + leanA
    const [cx, cz] = offset(csX, csZ, .19, 0, ca)
    c.orb(cx, y - crownH + .08, cz, .13, .16, .13, 0x5c4224, 'bark')
  }

  for (let j = 0; j < 15; j++) {
    const a = j * TAU / 15 + .14 * r()
    const l = h * (.33 + r() * .16)
    const rise = j < 5 ? 1.65 : j < 10 ? .98 : .42
    const sag = 1.55 + r() * 1.45
    const color = j < 5 ? 0x679d33 : j < 10 ? 0x4b8331 : 0x396c2a
    const under = 0x2e5c24
    const archY = (u: number) => y + rise * Math.sin(u * Math.PI * .65) - (u ** 2.3) * sag
    const segCount = 4
    for (let s = 0; s < segCount; s++) {
      const u0 = s / segCount, u1 = (s + 1) / segCount
      const w0 = Math.sin(u0 * Math.PI) * .56 + .05
      const w1 = Math.sin(u1 * Math.PI) * .56 + .02
      const droop0 = Math.sin(u0 * Math.PI) * .32
      const droop1 = Math.sin(u1 * Math.PI) * .36
      const c0 = xyz(offset(topX, topZ, 0, l * u0, a), archY(u0))
      const c1 = xyz(offset(topX, topZ, 0, l * u1, a), archY(u1))
      const l0 = xyz(offset(topX, topZ, -w0, l * u0, a), archY(u0) - droop0)
      const l1 = xyz(offset(topX, topZ, -w1, l * u1, a), archY(u1) - droop1)
      const r0 = xyz(offset(topX, topZ, w0, l * u0, a), archY(u0) - droop0)
      const r1 = xyz(offset(topX, topZ, w1, l * u1, a), archY(u1) - droop1)
      c.face([c0, l0, l1, c1], color, 'foliage')
      c.face([c0, c1, r1, r0], color, 'foliage')
      c.face([c0, c1, l1, l0], under, 'foliage')
      c.face([c0, r0, r1, c1], under, 'foliage')
    }
    c.near(() => {
      for (let t = 1; t < 11; t++) {
        const u = t / 11.5
        const a1 = xyz(offset(topX, topZ, 0, l * u, a), archY(u))
        const a2 = xyz(offset(topX, topZ, 0, l * (u + .075), a), archY(u + .075))
        const spread = (t % 2 === 0 ? .84 : -.84) * Math.sin(u * Math.PI)
        const side = xyz(offset(topX, topZ, spread, l * (u + .055), a), archY(u) - .46)
        c.face([a1, a2, side], color, 'foliage')
        c.face([side, a2, a1], under, 'foliage')
      }
    })
  }
  c.flat(x, base + .088, z, 6.4, 6.4, 0x16140a, 'shade')
  if (!base) c.map.block(x, z, .44, .44, h)
}

export function lawn(c: City, x: number, z: number, w: number, d: number, radius = 4, color = 0xffffff, yaw = 0) {
  c.cap(footprint(x, z, w, d, radius, yaw), .049, color, 'grass')
}

export function bench(c: City, x: number, z: number, yaw = 0, base = 0) {
  c.near(() => {
    const [a, b] = offset(x, z, 0, -.32, yaw)
    c.box(a, base + .85, b, 2.38, .38, .09, 0x8b5236, 'teak', yaw)
    for (const d of [-.23, 0, .23]) {
      const [sx, sz] = offset(x, z, 0, d, yaw)
      c.box(sx, base + .52, sz, 2.42, .09, .19, 0xa86c44, 'teak', yaw)
    }
    for (const t of [-.94, .94]) {
      const [sx, sz] = offset(x, z, t, 0, yaw)
      c.box(sx, base + .36, sz, .11, .74, .68, ink, 'metal', yaw)
      c.box(sx, base + .71, sz, .12, .06, .66, silver, 'metal', yaw)
    }
    c.flat(x, base + .082, z, 4.8, 1.9, ink, 'shade', yaw)
  })
}

export function garden(c: City, x: number, z: number, w: number, d: number, count: number, height = 8) {
  lawn(c, x, z, w, d, Math.min(w, d) * .32)
  for (let i = 0; i < count; i++) {
    const a = x + (c.random() - .5) * (w - 3), b = z + (c.random() - .5) * (d - 3)
    tree(c, a, b, height * (.6 + .8 * c.random()))
  }
}

export function planter(c: City, x: number, z: number, w: number, d: number, h = .66, base = 0) {
  c.box(x, base + h / 2, z, w, h, d, 0xb6b2a6)
  c.box(x, base + h - .03, z, w + .12, .09, d + .12, 0xd4cfc3)
  c.box(x, base + h + .18, z, w - .22, .42, d - .22, 0x355e2c, 'grass')
  c.near(() => {
    for (let j = 0; j < Math.min(20, w * d * .65); j++) {
      const flower = j % 5 === 0 ? 0xe86b8b : j % 4 === 0 ? 0xf5b963 : 0x45833a
      c.orb(
        x + (c.random() - .5) * (w - .45),
        base + h + .46,
        z + (c.random() - .5) * (d - .45),
        .46, .38, .46, flower, 'foliage', true,
      )
    }
  })
  if (!base) c.map.block(x, z, w, d, h + .4)
}

export function cafe(c: City, x: number, z: number, color = champagne, base = 0) {
  c.cone(x, base + 2.92, z, 2.12, .82, color)
  c.near(() => {
    c.column(x, base + 1.42, z, .05, 2.84, ink, 'metal')
    c.column(x, base + .82, z, .88, .08, 0xb88b62, 'teak')
    c.column(x, base + .41, z, .08, .82, ink, 'metal')
    c.orb(x, base + .96, z, .09, .13, .09, warm, 'light')
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2
      const [tx, tz] = offset(x, z, 0, 1.18, a)
      c.box(tx, base + .44, tz, .52, .08, .52, 0x725444, 'teak', a)
      c.column(tx, base + .22, tz, .18, .44, ink, 'metal')
      const [bx, bz] = offset(x, z, 0, 1.42, a)
      c.box(bx, base + .76, bz, .52, .54, .08, 0xe8d8c6, 'stone', a)
    }
  })
}

export function fountain(c: City, x: number, z: number, radius: number) {
  const r = radius, n = r > 10 ? 36 : 16
  const outer = ellipse(x, z, r, r, 64), inner = ellipse(x, z, r - .65, r - .65, 64)
  c.slab(outer, 0, .69, 0xc4c6d0)
  c.skin(outer, outer, .38, .46, champagne, 'light')
  c.cap(inner, .71, 0x43dafa, 'pool')
  c.skin(outer, outer, .69, .83, 0x076680, 'metal')
  c.ring(x, .84, z, r, r, .46, 0x96a6b2, 'metal', 64)
  c.ring(x, .735, z, r - 1, r - 1, .16, cyan, 'light')
  for (const i of [2, 5, 7.5]) c.ring(x, .089, z, r + i, r + i, .22, golden, 'metal')
  c.flat(x, .093, z, r * 4.1, r * 4.1, 0x33d2ff, 'halo')
  c.map.block(x, z, r * 2, r * 2, 1.8, 0, -1)
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n
    const arc = (u: number) => xyz(offset(x, z, 0, radius * (.79 - u * .46), a + u * .17), .77 + radius * u * (1 - u) * 1.08)
    for (let j = 0; j < 9; j++) c.beam(arc(j / 9), arc((j + 1) / 9), .063, .06, i % 2 ? 0x54c4ee : 0x87edff, 'light')
    const [bx, bz] = offset(x, z, 0, r + 3.5, a)
    c.flat(bx, .103, bz, .46, .46, cyan, 'light', a)
  }
  const positions: { x: number; y: number; z: number; phase: number }[] = []
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n
    for (const f of [.24, .82]) {
      positions.push({ x: x + Math.sin(a) * r * f, z: z + Math.cos(a) * r * f, y: r * (1.12 - f), phase: 4 * a })
    }
  }
  positions.push({ x, y: r * 1.36, z, phase: 0 })
  const mat = new T.MeshBasicMaterial({ color: 0x96edff, transparent: true, opacity: .78 })
  const jets = new T.InstancedMesh(new T.CylinderGeometry(.035, .145, 1, 6), mat, positions.length)
  const splash = new T.InstancedMesh(new T.OctahedronGeometry(.073), c.palette.m.light, positions.length * 3)
  const m = new T.Matrix4()
  jets.frustumCulled = false; splash.frustumCulled = false
  c.scene.add(jets, splash)
  return (t: number) => {
    positions.forEach((p, i) => {
      const y = p.y * (.72 + .24 * Math.sin(t * 2.5 + p.phase))
      m.makeScale(1, y, 1).setPosition(p.x, .71 + y * .5, p.z)
      jets.setMatrixAt(i, m)
      for (let j = 0; j < 3; j++) {
        const a = i * 4 + j * 2, u = (t * .94 + j * .333 + i * .61) % 1
        splash.setMatrixAt(i * 3 + j, m.makeTranslation(p.x + Math.cos(a) * u, .7 + (1 - u * u) * y, p.z + Math.sin(a) * u))
      }
    })
    jets.instanceMatrix.needsUpdate = splash.instanceMatrix.needsUpdate = true
  }
}
