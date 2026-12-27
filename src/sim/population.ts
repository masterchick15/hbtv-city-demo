import * as T from 'three/webgpu'
import { City, ink, porcelain, silver, warm } from '../city/geometry'
import { clamp, districtAt, fraction, polar, railHeight, railRadius, roads, stations, type Point } from '../city/plan'
import { measure } from '../city/roads'
import { MobileBatch } from './mobile'
import { dwell, stationStatus } from './transit'
import { makeTrafficVariant, type TrafficVariant } from './vehicles'

const jackets = [
  [0x162237, 0xbbada0, 0x465267, 0x925d5a], [0xec5149, 0x388be3, 0xe2dfec, 0xe4ad3c],
  [0xfff4db, 0xe7d1c5, 0x387679, 0x273947], [0xf1ce72, 0x56a3b8, 0xec7163, 0xe1e2c2],
  [0x637779, 0x272839, 0x81afa7, 0xa06133], [0x992e65, 0xecccda, 0x35355a, 0x9158b3],
  [0x24405b, 0xa2c7dc, 0xe1dfce, 0x252b38],
]
const skins = [0xdc996c, 0xf2c399, 0x9b5f43, 0x7f4935, 0xc89269]
const plazas: [number, Point, Point, number][] = [
  [0, [-23, 71], [-23, 177], 12], [0, [23, 171], [23, 66], 13], [0, [-38, 64], [41, 64], 9],
  [0, [-7, 127], [7, 189], 7], [0, [-39, 121], [36, 121], 9], [0, [-182, 24], [-121, 24], 7],
  [1, [239, -199], [239, -135], 12], [1, [217, -183], [288, -183], 13], [1, [468, -238], [403, -238], 6],
  [2, [320, 35], [320, 110], 9], [2, [269, 46], [346, 46], 7], [2, [470, 79], [397, 79], 6],
  [3, [65, 301], [166, 301], 12], [3, [321, 316], [460, 316], 16], [3, [186, 209], [216, 209], 6],
  [3, [145, 265], [29, 265], 11], [3, [117, 204], [208, 160], 5], [3, [364, 209], [461, 209], 9],
  [4, [-68, 345], [-68, 266], 11], [4, [-89, 308], [-117, 332], 8], [4, [-350, 362], [-431, 362], 4],
  [5, [-329, 58], [-329, 103], 13], [5, [-263, -13], [-366, -13], 8], [5, [-249, -26], [-300, -26], 5],
  [6, [-358, -228], [-251, -228], 12], [6, [-221, -299], [-339, -299], 7], [6, [-319, -131], [-246, -131], 6],
]
type Walker = { a: Point; b: Point; district: number; id: number; phase: number; speed: number }

export class Population {
  private walkers: Walker[] = []
  private limbs: MobileBatch
  private heads: MobileBatch
  private shirts: MobileBatch
  private shadows: MobileBatch
  private range = 180
  private view = new T.Vector3()
  constructor(c: City) {
    const capsuleLimb = new T.CapsuleGeometry(.32, .36, 4, 10)
    capsuleLimb.scale(1.56, 1, 1.56)
    const torsoShape = new T.LatheGeometry([[0,-.5],[.37,-.47],[.33,-.18],[.42,.16],[.5,.33],[.42,.44],[.15,.5],[0,.5]].map(([x, y]) => new T.Vector2(x, y)), 14)
    const headShape = new T.SphereGeometry(.5, 16, 12)

    this.limbs = new MobileBatch(c, 8000, 'stone', capsuleLimb)
    this.heads = new MobileBatch(c, 5200, 'stone', headShape)
    this.shirts = new MobileBatch(c, 1900, 'stone', torsoShape)
    this.shadows = new MobileBatch(c, 614, 'shade', new T.PlaneGeometry().rotateX(-Math.PI / 2))
    c.onDispose(() => {
      capsuleLimb.dispose(); torsoShape.dispose(); headShape.dispose()
    })
    const r = c.random
    const add = (a: Point, b: Point, district: number) => {
      const n = this.walkers.length
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      this.walkers.push({ a, b, district, id: n, phase: r(), speed: (1.04 + r() * .62) / (2 * l) })
    }
    for (const [district, a, b, count] of plazas) {
      for (let j = 0; j < count; j++) {
        const dx = r() * 6 - 3, dz = r() * 5 - 2.5
        const start: Point = [a[0] + dx, a[1] + dz], end: Point = [b[0] + dx, b[1] + dz]
        let clear = true
        for (let u = 0; u <= 1; u += .044) {
          if (c.map.solid(start[0] + u * (end[0] - start[0]), start[1] + u * (end[1] - start[1]), .2, .18)) clear = false
        }
        if (clear) add(start, end, district)
      }
    }
    for (const road of roads) {
      const { length, at } = measure(road)
      for (let i = 12; i + 42 < length; i += 50) {
        const axis = (r() > .5 ? 1 : -1) * (road.width / 2 + 1.78)
        const q = at(i, axis), p = at(i + 40, axis)
        if (!c.map.solid(p.x, p.z, 0)) add([q.x, q.z], [p.x, p.z], districtAt(p.x, p.z))
      }
    }
  }

  private person(x: number, y: number, z: number, yaw: number, step: number, district: number, id: number) {
    const dist = (x - this.view.x) ** 2 + (z - this.view.z) ** 2 + (y - this.view.y) ** 2
    if (dist > this.range * this.range) return
    const color = jackets[district][id % 4], skin = skins[id % skins.length]
    const size = .9 + (id % 9) * .024, woman = id % 2 === 0
    const pants = [0x2a3242, 0x8b7d69, 0x1c1d22, 0x46607f, 0x5b5148][(id * 3) % 5]
    const bob = Math.abs(step) * .03, close = dist < 75 * 75
    const hair = [0x171214, 0x5a3822, 0x241a16, 0x0f0d0e, 0x8a5a30, 0x77737a][(id * 5) % 6]
    const skirt = woman && id % 3 === 0, style = id % 4
    for (const b of [this.limbs, this.heads, this.shirts, this.shadows]) b.origin(x, y, z, yaw)
    const Y = (v: number) => v * size + bob
    // One body segment hanging from a joint; returns the next joint.
    const seg = (sx: number, top: number, tz: number, angle: number, len: number, w: number, c: number) => {
      const dy = Math.cos(angle) * len, dz = Math.sin(angle) * len
      this.limbs.add(sx, top - dy / 2, tz + dz / 2, w, len * 1.14, w, c, -angle)
      return [top - dy, tz + dz] as const
    }
    this.shirts.add(0, Y(1.2), 0, woman ? .38 : .46, .58 * size, woman ? .235 : .265, color)
    this.shirts.add(0, Y(.92), 0, woman ? .35 : .34, .2 * size, .23, skirt ? color : pants)
    if (skirt) this.shirts.add(0, Y(.76), 0, .42, .34 * size, .32, pants)
    this.limbs.add(0, Y(1.5), 0, .095, .14, .095, skin)
    this.heads.add(0, Y(1.66), .012, .205, .265, .22, skin)
    this.heads.add(0, Y(1.745), -.018, .228, .15, .245, hair)
    this.heads.add(0, Y(1.68), -.055, .222, .2, .15, hair)
    if (woman && style < 2) this.heads.add(0, Y(1.56), -.085, .235, .34, .12, hair)
    else if (style === 2) this.heads.add(0, Y(1.79), -.08, .11, .11, .11, hair)
    for (const s of [-1, 1]) {
      const swing = step * s * .48
      const knee = seg(.095 * s, Y(.9), 0, swing, .42 * size, .15, skirt ? skin : pants)
      const ankle = seg(.095 * s, knee[0], knee[1], swing - Math.max(0, -step * s) * .75, .42 * size, .115, skirt ? skin : pants)
      const elbow = seg((woman ? .225 : .265) * s, Y(1.42), 0, -swing * .85, .29 * size, .1, color)
      const hand = seg((woman ? .24 : .28) * s, elbow[0], elbow[1], -swing * .85 + .28, .27 * size, .08, style === 1 ? color : skin)
      if (!close) continue
      this.limbs.add(.095 * s, ankle[0] - .015, ankle[1] + .055, .125, .09, .26, woman ? 0xd9d2c4 : ink)
      this.heads.add((woman ? .24 : .28) * s, hand[0] - .03, hand[1], .07, .1, .08, skin)
      this.heads.add(.045 * s, Y(1.675), .116, .032, .02, .018, 0x1a1412)
      this.limbs.add(.047 * s, Y(1.708), .113, .058, .012, .016, hair)
      this.heads.add(.105 * s, Y(1.66), 0, .035, .065, .045, skin)
    }
    if (close) {
      this.shadows.add(0, .025, 0, .95, 1, .72, 0x151926)
      this.heads.add(0, Y(1.645), .122, .036, .06, .045, skin)
      this.limbs.add(0, Y(1.6), .11, .07, .016, .018, 0x8c4a45)
      if (id % 5 === 0) this.shirts.add(0, Y(1.18), -.2, .3, .38 * size, .17, 0x2b3140)
      else if (id % 7 === 0) this.shirts.add(.31, Y(.78), 0, .12, .24, .28, 0x7a4a2c)
      if (id % 6 === 0) this.limbs.add(0, Y(1.678), .128, .17, .024, .012, ink)
      if (district === 1) this.shirts.add(0, Y(1.08), 0, woman ? .39 : .47, .09, .28, porcelain)
    }
  }

  update(t: number, camera: T.Vector3, eco: boolean) {
    this.view.copy(camera); this.range = eco ? 104 : 204
    for (const { a, b, phase, speed, id, district } of this.walkers) {
      const k = fraction(phase + speed * t) * 2
      const u = clamp((1 - Math.abs(1 - k)) * 1.14 - .07, 0, 1)
      const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + (k < 1 ? 0 : Math.PI)
      this.person(a[0] + u * (b[0] - a[0]), .092, a[1] + u * (b[1] - a[1]), yaw, u === 0 || u === 1 ? 0 : Math.sin(t * 7.4 + id), district, id)
    }
    for (const [i, { angle }] of stations.entries()) {
      const { phase } = stationStatus(t, i)
      for (let j = 0; j < 12; j++) {
        const boarding = j % 2 === 0
        if (boarding && phase > dwell) {
          // The next passengers arrive via the lift in small, staggered groups.
          const u = clamp((phase - dwell - j * .92) / 5, 0, 1)
          if (u === 0) continue
          const dx = ((j % 3 - 1) * 12.71 + (j * 1.56) % 5 - 2.5) * u
          const [x, z] = polar(angle + dx / railRadius, railRadius + 9.4 - 3.63 * u)
          this.person(x, railHeight, z, -angle - (1 - u) * Math.sign(dx) * 1.27, u < 1 ? Math.sin(t * 9) : 0, i, j)
          continue
        }
        const progress = boarding ? clamp((phase - 4 - (j % 3) * .42) / 3.28, 0, 1) : 1 - clamp((phase - .5 - (j % 3) * .54) / 3.05, 0, 1)
        if (progress >= 1 || (!boarding && phase > 13)) continue
        const u = boarding ? 1 - progress : 1 - progress + Math.max(0, phase - 5) * .071
        const dx = (j % 3 - 1) * 12.71 + u * ((j * 1.56) % 5 - 2.5)
        const [x, z] = polar(angle + dx / railRadius, railRadius + 1.53 + u * (4.24 + j % 2))
        this.person(x, railHeight, z, -angle + (boarding ? 0 : Math.PI), u > 0 && u < 1 ? Math.sin(t * 9) : 0, i, j)
      }
    }
    this.limbs.flush(); this.heads.flush(); this.shirts.flush(); this.shadows.flush()
  }
}

export class Traffic {
  private chassis: MobileBatch[] = []
  private cabins: MobileBatch[] = []
  private tires: MobileBatch
  private rims: MobileBatch
  private lamps: MobileBatch
  private beams: MobileBatch
  private shadows: MobileBatch
  // Right-hand traffic (keep right, as in the USA & Vietnam).
  private routes = [0, 1, 9, 10, 14, 15].filter(idx => roads[idx]).map(idx => ({
    ...measure(roads[idx]),
    closed: roads[idx].closed,
    // Keep the AI cars centred inside their own travel lane, clear of the painted lines.
    lane: idx === 0 ? 4.35 : Math.min(4.35, Math.max(2.05, roads[idx].width * .27)),
  }))
  private variants: ReturnType<typeof makeTrafficVariant>[] = []
  private cars = Array.from({ length: 116 }, (_, i) => ({
    distance: (i + .29) / 116,
    road: i < 84 ? (i % 3 ? 1 : 0) : 2 + (i % 4),
    // side +1 offsets to the LEFT of the path, side -1 to the RIGHT.
    side: i % 2 ? 1 : -1,
    variant: i % 4,
    spin: 0,
    speed: 0,
    yaw: 0,
  }))
  private laneIndex = new Map<string, number[]>()
  constructor(c: City) {
    const variantKeys: TrafficVariant[] = ['sedan', 'hatch', 'suv', 'van']
    for (const key of variantKeys) {
      const v = makeTrafficVariant(key)
      this.variants.push(v)
      this.chassis.push(new MobileBatch(c, 46, 'carPaint', v.body))
      this.cabins.push(new MobileBatch(c, 46, 'glass', v.cabin))
    }

    const tireGeo = new T.CylinderGeometry(1, 1, .255, 18).rotateZ(Math.PI / 2)
    const rimGeo = new T.CylinderGeometry(.66, .66, .262, 14).rotateZ(Math.PI / 2)
    const planeGeo = new T.PlaneGeometry().rotateX(-Math.PI / 2)
    this.tires = new MobileBatch(c, 560, 'rubber', tireGeo)
    this.rims = new MobileBatch(c, 560, 'metal', rimGeo)
    this.lamps = new MobileBatch(c, 460, 'light')
    this.beams = new MobileBatch(c, 132, 'halo', planeGeo)
    this.shadows = new MobileBatch(c, 132, 'shade', planeGeo)

    // Pre-bucket every car into its (road, side) lane so they can follow one another.
    this.cars.forEach((car, i) => {
      const key = `${car.road}:${car.side}`
      if (!this.laneIndex.has(key)) this.laneIndex.set(key, [])
      this.laneIndex.get(key)!.push(i)
    })

    c.onDispose(() => {
      this.variants.forEach(v => { v.body.dispose(); v.cabin.dispose() })
      tireGeo.dispose(); rimGeo.dispose(); planeGeo.dispose()
    })
  }

  update(dt: number, x: number, z: number) {
    // Resolve the cruise speed of each car, respecting the vehicle ahead in the same lane.
    const resolved = new Map<number, number>()
    for (const [, members] of this.laneIndex) {
      if (members.length < 2) {
        members.forEach(i => resolved.set(i, 12.4))
        continue
      }
      const ordered = [...members].sort((a, b) => this.cars[a].distance - this.cars[b].distance)
      ordered.forEach((idx, pos) => {
        const ahead = ordered[(pos + 1) % ordered.length]
        const car = this.cars[idx], front = this.cars[ahead]
        const gap = fraction(front.distance - car.distance) * this.routes[car.road % this.routes.length].length
        // Realistic safe following distance: slow smoothly as the gap closes.
        const safe = car.variant === 3 ? 15 : 11.5
        resolved.set(idx, gap < 3.2 ? 0 : gap < safe ? Math.max(2.6, 12.4 * (gap - 3.2) / (safe - 3.2)) : 12.4)
      })
    }

    this.cars.forEach((car, i) => {
      const path = this.routes[car.road % this.routes.length]
      const variant = this.variants[car.variant]
      // RIGHT-HAND TRAFFIC (keep right, as in the USA & Vietnam).
      // The AI meshes are modelled nose-toward local -Z, so a body with yaw phi points
      // along (-sin phi, -cos phi). Travelling WITH the path therefore needs yaw = pathYaw + PI,
      // and it sits on the path's right (side -1). Travelling AGAINST the path needs
      // yaw = pathYaw and sits on the path's left (side +1) - which is that car's own right.
      // Both cases therefore place the centreline on the car's LEFT: exact keep-right driving.
      const travellingForward = car.side < 0
      const p = path.at(car.distance * path.length, car.side * path.lane)
      const yaw = p.yaw + (travellingForward ? Math.PI : 0)
      car.yaw = yaw
      const distToPlayer = Math.hypot(x - p.x, z - p.z)
      const braking = distToPlayer < 6.6
      const cruise = braking ? 0 : (resolved.get(i) ?? 12.4) * (car.road === 1 ? 1.09 : 1)
      car.speed = T.MathUtils.damp(car.speed, cruise, 5.5, dt)
      if (Math.abs(car.speed) > .12) {
        const nextDist = car.distance + (travellingForward ? 1 : -1) * dt * Math.abs(car.speed) / path.length
        if (!path.closed && (nextDist > .94 || nextDist < .06)) {
          car.side *= -1
          car.distance = clamp(nextDist > .94 ? .935 : .065, .065, .935)
        } else {
          car.distance = fraction(nextDist)
        }
        car.spin += (Math.abs(car.speed) * dt) / variant.wheelR
      }
      const pos = path.at(car.distance * path.length, car.side * path.lane)
      for (const batch of [this.chassis[car.variant], this.cabins[car.variant], this.tires, this.rims, this.lamps, this.beams, this.shadows]) {
        batch.origin(pos.x, .052, pos.z, car.yaw)
      }
      const wheelR = variant.wheelR
      for (const sx of [-variant.wheelX, variant.wheelX]) {
        for (const sz of variant.wheelZ) {
          this.tires.add(sx, wheelR, sz, wheelR, wheelR, wheelR, 0x15181e, car.spin)
          this.rims.add(sx, wheelR, sz, wheelR * .66, wheelR * .66, wheelR * .66, silver, car.spin)
        }
        // Headlamps sit at the nose (local -Z); the tail bar sits at the rear (local +Z).
        this.lamps.add(sx * .58, .5 * variant.height, -2.02, .34, .075, .08, warm)
      }
      this.lamps.add(0, .68 * variant.height, 2.06, 1.36, .07, .08, braking ? 0xff3b30 : 0xa5161a)
      this.beams.add(0, .03, -5.6, 3.6, 1, 8.4, 0xffe8c2)
      this.shadows.add(0, .016, 0, 3.6, 1, 6.9, 0x05080f)
    })

    // Draw the mixed fleet: each variant batch carries its own sculpted silhouette.
    const paintOf = (i: number) => {
      const palette = [0xe8dfd0, 0xb8c4d0, 0x223854, 0x101824, 0xa81f24, 0xe89c2c, 0x232730, 0x1f729c, 0xd85842, 0x246b56, 0xf2f4f8, 0x3c3f45]
      return palette[i % palette.length]
    }
    for (let v = 0; v < this.variants.length; v++) {
      const bodyBatch = this.chassis[v], cabinBatch = this.cabins[v]
      this.cars.forEach((car, i) => {
        if (car.variant !== v) return
        const path = this.routes[car.road % this.routes.length]
        const pos = path.at(car.distance * path.length, car.side * path.lane)
        bodyBatch.origin(pos.x, .052, pos.z, car.yaw)
        cabinBatch.origin(pos.x, .052, pos.z, car.yaw)
        bodyBatch.add(0, 0, 0, 1, 1, 1, paintOf(i))
        cabinBatch.add(0, 0, 0, 1, 1, 1, 0x142436)
      })
      bodyBatch.flush(); cabinBatch.flush()
    }

    this.tires.flush(); this.rims.flush(); this.lamps.flush()
    this.beams.flush(); this.shadows.flush()
  }
}