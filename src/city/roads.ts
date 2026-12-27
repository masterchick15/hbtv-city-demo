import { City, ink, porcelain, silver, warm, xyz } from './geometry'
import { skyline } from './context'
import { palm, streetlight, tree } from './landscape'
import { polar, roads, shore, stationStep, type Point, type Road } from './plan'
import { offset } from './spatial'

export function direction(a: Point, b: Point) { return Math.atan2(b[0] - a[0], b[1] - a[1]) }

function segmentDistance(x: number, z: number, a: Point, b: Point) {
  const dx = b[0] - a[0], dz = b[1] - a[1]
  const length2 = dx * dx + dz * dz || 1
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / length2))
  return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz))
}

// A roadside fixture must clear every road, not merely the road that spawned it.
// This prevents poles at junctions from landing inside a crossing avenue.
function clearOfRoadNetwork(x: number, z: number, clearance = 0.7) {
  return roads.every(road => {
    const line = road.closed ? [...road.line, road.line[0]] : road.line
    for (let i = 1; i < line.length; i++) {
      if (segmentDistance(x, z, line[i - 1], line[i]) < road.width * .5 + clearance) return false
    }
    return true
  })
}

export function measure(road: Road) {
  const line = road.closed ? [...road.line, road.line[0]] : road.line
  const distance = [0]
  for (let j = 1; j < line.length; j++) {
    const [x, z] = line[j - 1]
    distance.push(distance[j - 1] + Math.hypot(line[j][0] - x, line[j][1] - z))
  }
  const length = distance[distance.length - 1]
  function at(s: number, side: number) {
    s = ((s % length) + length) % length
    let i = 0
    while (i < distance.length - 2 && s > distance[i + 1]) i++
    const yaw = direction(line[i], line[i + 1])
    const [x, z] = offset(...line[i], side, s - distance[i], yaw)
    return { x, z, yaw }
  }
  return { length, at }
}

export function ribbon(c: City, line: Point[], width: number, y: number, color: number, road = false, closed = false) {
  const n = line.length
  const edges = line.map((p, i) => {
    const before = i ? line[i - 1] : closed ? line[n - 1] : p
    const after = i < n - 1 ? line[i + 1] : closed ? line[0] : p
    const a = direction(before, after)
    return [xyz(offset(...p, -width / 2, 0, a), y), xyz(offset(...p, width / 2, 0, a), y)]
  })
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n
    c.face([edges[i][0], edges[j][0], edges[j][1], edges[i][1]], color, road ? 'road' : 'pavement')
  }
}

function crossing(c: City, x: number, z: number, yaw: number, w: number) {
  c.near(() => {
    for (let i = -w * .45; i <= w * .45; i += 1.18) {
      const [a, b] = offset(x, z, i, 0, yaw)
      c.flat(a, .096, b, .58, 3.6, 0xedece6, 'stone', yaw)
    }
    // Transverse white stop lines before crosswalk
    for (const dir of [-1, 1]) {
      const [sx, sz] = offset(x, z, dir * w * .22, dir * 3.1, yaw)
      c.flat(sx, .095, sz, w * .44, .36, 0xeae8e0, 'stone', yaw)
    }
    // Cantilevered traffic signal mast arms & pedestrian signals
    for (const side of [-1, 1]) {
      let [px, pz] = offset(x, z, side * (w / 2 + 2.6), -side * 2.4, yaw)
      for (let n = 0; n < 5 && !clearOfRoadNetwork(px, pz, .5); n++) [px, pz] = offset(x, z, side * (w / 2 + 4.2 + n * 2.1), -side * 2.4, yaw)
      if (!clearOfRoadNetwork(px, pz, .5)) continue
      const h = w >= 11 ? 5.35 : 3.6
      c.column(px, h / 2, pz, .11, h, 0x1a222d, 'metal')
      c.box(px, 2.35, pz, .26, .48, .28, ink, 'metal', yaw)
      c.box(px, 2.46, pz, .29, .14, .3, side < 0 ? 0xff4c30 : 0x3cff9e, 'light', yaw)
      if (w >= 11) {
        const reach = Math.min(w * .42, 5.4)
        const [mx, mz] = offset(px, pz, -side * reach, 0, yaw)
        c.beam([px, h - .15, pz], [mx, h - .05, mz], .11, .11, 0x222c3a, 'metal')
        const [hx, hz] = offset(px, pz, -side * reach * .72, 0, yaw)
        c.box(hx, h - .28, hz, 1.08, .34, .32, 0x141a22, 'metal', yaw)
        const lamps: [number, number][] = [[-.32, 0xff3b2f], [0, 0xffba26], [.32, 0x29f28c]]
        lamps.forEach(([dx, col], li) => {
          const active = (side < 0 ? 2 : 0) === li
          const [lx, lz] = offset(hx, hz, dx, side * .17, yaw)
          c.orb(lx, h - .28, lz, .095, .095, .05, active ? col : 0x222830, active ? 'light' : 'stone')
        })
      } else {
        c.box(px, 3.35, pz, .32, .78, .34, ink, 'metal', yaw)
        c.box(px, 3.56, pz, .35, .15, .36, side < 0 ? 0xff4c30 : 0x3cff9e, 'light', yaw)
      }
    }
  })
}

function street(c: City, road: Road, id: number) {
  const { line, width: w, closed } = road, { at, length } = measure(road)
  ribbon(c, line, w + 7.6, .03, 0xd4dae2, false, closed)
  ribbon(c, line, w, .053 + id * .0008, 0xd6dbe4, true, closed)
  for (let i = 4.6; i < length; i += 8.2) {
    if (id === 0) {
      for (const side of [-1, 1]) {
        const lane = at(i, side * 4.35)
        c.flat(lane.x, .091, lane.z, .15, 3.6, 0xebe6da, 'stone', lane.yaw)
      }
      const m = at(i, 0)
      c.box(m.x, .16, m.z, 2.42, .22, 8.23, 0xb7b9be, 'stone', m.yaw)
      c.box(m.x, .27, m.z, 2.05, .12, 8.21, 0x3b6d3c, 'grass', m.yaw)
    } else {
      const center = at(i, 0)
      c.flat(center.x, .091, center.z, .16, 3.9, w >= 13 ? 0xf2bf49 : 0xe3ded2, 'stone', center.yaw)
    }
    c.near(() => {
      for (const side of [-1, 1]) {
        const curb = at(i, side * (w * .5 + .14))
        c.box(curb.x, .086, curb.z, .28, .12, 8.24, 0xbbbcc0, 'stone', curb.yaw)
        const edgeLine = at(i, side * (w * .5 - .32))
        c.flat(edgeLine.x, .084, edgeLine.z, .12, 8.24, 0xd8d6cb, 'stone', edgeLine.yaw)
        if (Math.round(i) % 32 === 0) {
          const drain = at(i, side * (w * .5 - .46))
          c.flat(drain.x, .087, drain.z, .52, .86, 0x1c222b, 'metal', drain.yaw)
        }
      }
    })
  }
  for (let s = 11; s < length - 6; s += 24) {
    if (id === 0 && (s + 23) % (length / 7) < 47) continue
    let p = at(s, -w * .5 - 1.8)
    for (let n = 0; n < 5 && !clearOfRoadNetwork(p.x, p.z, .7); n++) p = at(s, -w * .5 - 3.6 - n * 2.2)
    if (clearOfRoadNetwork(p.x, p.z, .7) && !c.map.solid(p.x, p.z, 0, .6)) streetlight(c, p.x, p.z, 6.5, warm, p.yaw + Math.PI / 2)
    if (id >= 2) {
      if (s % 48 < 24 && w >= 12) {
        let opp = at(s + 12, w * .5 + 1.8)
        for (let n = 0; n < 5 && !clearOfRoadNetwork(opp.x, opp.z, .7); n++) opp = at(s + 12, w * .5 + 3.6 + n * 2.2)
        if (clearOfRoadNetwork(opp.x, opp.z, .7) && !c.map.solid(opp.x, opp.z, 0, .6)) streetlight(c, opp.x, opp.z, 6.2, warm, opp.yaw - Math.PI / 2)
      }
      continue
    }
    let q = at(s, w * .5 + 2.5)
    for (let n = 0; n < 4 && !clearOfRoadNetwork(q.x, q.z, 1.4); n++) q = at(s, w * .5 + 4.5 + n * 2.4)
    if (clearOfRoadNetwork(q.x, q.z, 1.4) && !c.map.solid(q.x, q.z, 0, .8)) {
      if (id === 0 || s % 4 === 0) palm(c, q.x, q.z, 8.6 + c.random() * 1.8)
      else tree(c, q.x, q.z, 6.4 + c.random() * 3.2)
    }
  }
  if (id === 0) {
    for (let i = 0; i < 7; i++) {
      const a = i * stationStep
      crossing(c, ...polar(a, 222), -a + Math.PI / 2, w)
    }
  } else if (!closed) for (const s of [length - 11, 12]) {
    const q = at(s, 0); crossing(c, q.x, q.z, q.yaw, w)
  }
}

function footbridge(c: City, x: number, z: number) {
  const deck = 5.9
  c.box(x, deck, z, 5, .63, 33, silver, 'metal')
  for (const sign of [-1, 1]) {
    c.box(x + sign * 2.35, deck + .9, z, .14, 1.6, 33, ink, 'glass')
    c.box(x + sign * 2.35, deck + 1.74, z, .21, .13, 33, warm, 'light')
    c.box(x, deck / 2, z + sign * 14, 3.4, deck, 3.4, 0x698ea1, 'glass')
    c.map.block(x, z + sign * 14, 3.4, 3.4, deck)
    c.map.entrance(x, z + sign * 17, 'Cross footbridge', 'bridge', String(z - sign * 21))
    for (let j = 0; j <= 8; j++) {
      const t = j / 8, a = x + 2.38 * sign, b = z - 16 + t * 32
      const h = deck + 1.75 + 4 * Math.sin(t * Math.PI)
      c.box(a, (deck + h) * .5, b, .12, h - deck, .12, porcelain, 'metal')
      if (j > 0) c.beam([a, deck + 1.75 + 4 * Math.sin((t - .125) * Math.PI), b - 4], [a, h, b], .26, .26, silver, 'metal')
    }
  }
}

export function constructRoads(c: City) {
  for (let x = -520; x < 520; x += 8) {
    const a = shore(x), b = shore(x + 8)
    // Limit the span of clipped triangles at street-level viewing angles.
    for (let z = -455; z < Math.max(a, b); z += 48) {
      c.face([[x, 0, Math.min(a, z)], [x, 0, Math.min(a, z + 48)], [x + 8, 0, Math.min(b, z + 48)], [x + 8, 0, Math.min(b, z)]], 0xf2f3f6, 'pavement')
    }
    c.quad([x, -5, a], [x + 8, -5, b], [x + 8, 0, b], [x, 0, a], 0x5c666e)
  }
  roads.forEach((r, i) => street(c, r, i))
  footbridge(c, 302, 127); footbridge(c, -252, -115)
  c.background(() => skyline(c))
}
