import { champagne, City, cyan, golden, ink, porcelain, silver, warm } from './geometry'
import { bench, lawn, palm, tree } from './landscape'
import { districts, polar, railRadius, roads, seeded, shore, stationStep } from './plan'
import { measure } from './roads'
import { offset } from './spatial'

function transitShelter(c: City, x: number, z: number, yaw: number, accent: number) {
  c.near(() => {
    const p = (dx: number, dz: number) => offset(x, z, dx, dz, yaw)
    const [rx, rz] = p(0, -.65)
    c.box(x, 2.52, z, 4.4, .11, 1.75, 0x1c2532, 'metal', yaw)
    c.box(x, 2.45, z, 3.9, .04, 1.35, warm, 'light', yaw)
    c.box(rx, 1.24, rz, 4.1, 2.42, .08, 0x1d3448, 'glass', yaw)
    for (const s of [-1.95, 1.95]) {
      const [px, pz] = p(s, -.65)
      c.column(px, 1.25, pz, .065, 2.5, silver, 'metal')
    }
    const [adX, adZ] = p(1.52, -.05)
    c.box(adX, 1.22, adZ, .14, 2.24, 1.28, ink, 'metal', yaw)
    c.box(adX, 1.22, adZ, .17, 1.92, 1.04, accent, 'light', yaw)
    const [bx, bz] = p(-.45, -.34)
    c.box(bx, .46, bz, 2.35, .08, .42, 0x9b6642, 'teak', yaw)
    c.flat(x, .092, z, 6.5, 4.2, accent, 'halo', yaw)
  })
}

function hydrantAndBin(c: City, x: number, z: number, yaw: number, kind: number) {
  c.near(() => {
    if (kind === 0) {
      // Classic red/silver urban fire hydrant
      c.column(x, .34, z, .13, .68, 0xc92b27, 'metal')
      c.orb(x, .68, z, .13, .11, .13, 0xc92b27, 'metal')
      c.box(x, .48, z, .36, .09, .11, silver, 'metal', yaw)
    } else {
      // Brushed anthracite smart recycling bin
      c.column(x, .52, z, .22, 1.04, 0x202834, 'metal')
      c.column(x, 1.04, z, .23, .06, golden, 'metal')
    }
  })
}

function mediaBillboard(c: City, x: number, z: number, yaw: number, title: string, accent: number) {
  c.column(x, 3.6, z, .28, 7.2, 0x1a222e, 'metal')
  c.box(x, 8.6, z, 9.6, 4.2, .56, 0x131923, 'metal', yaw)
  c.box(x, 10.76, z, 9.8, .14, .68, accent, 'light', yaw)
  c.box(x, 6.44, z, 9.8, .14, .68, accent, 'light', yaw)
  for (const side of [-1, 1]) {
    const [fx, fz] = offset(x, z, 0, side * .31, yaw)
    c.plaque(title, fx, 8.6, fz, 9.1, 3.6, accent, yaw + (side < 0 ? Math.PI : 0))
  }
  c.flat(x, .102, z, 18, 12, accent, 'halo', yaw)
  c.map.block(x, z, .7, .7, 7.2, 0, -1)
}

export function streetscape(c: City) {
  const r = seeded(1825)
  const safe = (x: number, z: number) => !c.map.solid(x, z, .16, 2.6) && !c.map.nearby(x, z, 11)
  // Plant the verges once the entrance and platform clearances are known.
  roads.forEach((road, i) => {
    const { at, length } = measure(road)
    for (let j = 14; j < length - 10; j += 14.6) for (const s of [-1, 1]) {
      const { x, z, yaw } = at(j, s * (road.width * .5 + 5.16))
      if (i === 0 && Math.abs(Math.sin(Math.atan2(x, -z) * 3.5)) < .41) continue
      if (Math.abs(z - 127) < 7 || Math.abs(z + 115) < 9 || Math.abs(z + 208) < 6 || Math.abs(z + 109) < 6) continue
      if (Math.abs(Math.abs(x) - 387) < 6 || Math.abs(Math.hypot(x, z) - railRadius) < 8) continue
      if (Math.abs(Math.abs(x) - 106) < 6 || Math.abs(Math.abs(x) - 120) < 6 || z > shore(x) - 15) continue
      if (i === 1 && s > 0 || r() < .16 || !safe(x, z)) continue
      lawn(c, x, z, 3.94, 11.68, 1.94, 0xd4f0ae, yaw)
      if (i <= 3 && r() < .32) palm(c, x, z, 8.2 + 3.4 * r())
      else tree(c, x, z, 6 + 4.35 * r())
      if (r() < .23) bench(c, x + Math.sin(yaw) * 4.1, z + Math.cos(yaw) * 4.1, yaw + Math.PI / 2)
      if (r() < .18) {
        const [hx, hz] = offset(x, z, -s * 2.2, 4.4, yaw)
        if (safe(hx, hz)) hydrantAndBin(c, hx, hz, yaw, Math.floor(r() * 2))
      }
    }
    // Modern glass transit shelters along major avenues
    if (road.width >= 13) {
      for (let s = 68; s < length - 60; s += 165) {
        const p = at(s, -(road.width * .5 + 2.95))
        if (safe(p.x, p.z) && p.z < shore(p.x) - 18) {
          transitShelter(c, p.x, p.z, p.yaw + Math.PI / 2, i === 0 ? cyan : champagne)
        }
      }
    }
  })

  // Iconic illuminated district gateway media billboards
  const billboards: [number, number, number, string, number][] = [
    [-92, 198, .28, 'HBTV LIVE', champagne],
    [92, 198, -.28, 'MEDIA CITY', cyan],
    [192, -132, -.45, 'MATCH DAY', cyan],
    [-196, -132, .45, 'ON AIR 24/7', porcelain],
    [295, 265, .72, 'NIGHTLIFE', 0xff70d8],
    [-242, 95, -.52, 'CONCERT HALL', 0xd694ff],
  ]
  for (const [bx, bz, byaw, text, col] of billboards) {
    if (safe(bx, bz)) mediaBillboard(c, bx, bz, byaw, text, col)
  }

  for (const s of [-1, 1]) {
    for (let j = 0; j < 53; j++) {
      const x = s * (500 + r() * 15), z = j * 15 - 425
      if (safe(x, z)) tree(c, x, z, 9 + 8 * r())
    }
    for (let j = 0; j < 48; j++) {
      const x = s * r() * 501, z = -452 + r() * 12
      if (safe(x, z)) tree(c, x, z, 9 + 6 * r())
    }
    for (let j = 0; j < 15; j++) {
      const x = s * (154 + r() * 53), z = -99 + r() * 184
      if (safe(x, z)) tree(c, x, z, 7.5 + 3 * r())
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = i * stationStep
    const [x, z] = polar(a + .054, railRadius - 11.8)
    if (!safe(x, z)) continue
    c.box(x, 1.46, z, 1, 2.92, .28, ink, 'metal', -a)
    c.box(x, 2.93, z, 1.08, .12, .34, cyan, 'light', -a)
    c.box(x, 1.47, z, 1.07, 1.31, .32, silver, 'metal', -a)
    c.map.block(x, z, 1, .32, 3, -a)
    const [mx, mz] = polar(a + .054, railRadius - 12.01)
    c.plaque('M', mx, 2.45, mz, .92, .83, cyan, -a)
    c.plaque(districts[i].short, mx, 1.74, mz, 1.01, .38, cyan, -a)
  }
}
