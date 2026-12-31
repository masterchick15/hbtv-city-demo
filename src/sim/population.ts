import * as T from 'three/webgpu'
import { City, ink, porcelain, silver, warm } from '../city/geometry'
import { clamp, districtAt, fraction, polar, railHeight, railRadius, roads, stations, type Point } from '../city/plan'
import { measure } from '../city/roads'
import { MobileBatch } from './mobile'
import { limbShape, torsoShape, headShape } from './npcMeshes'
import { gesture, type Gesture, type Social } from '../events/poses'
import { dwell, stationStatus } from './transit'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const jackets = [
  [0x162237, 0xbbada0, 0x465267, 0x925d5a], [0xec5149, 0x388be3, 0xe2dfec, 0xe4ad3c],
  [0xfff4db, 0xe7d1c5, 0x387679, 0x273947], [0xf1ce72, 0x56a3b8, 0xec7163, 0xe1e2c2],
  [0x637779, 0x272839, 0x81afa7, 0xa06133], [0x992e65, 0xecccda, 0x35355a, 0x9158b3],
  [0x24405b, 0xa2c7dc, 0xe1dfce, 0x252b38],
]
// NPC bodywork: red, blue, black, yellow, white, dark brown.
const npcColors = [0xb3141c, 0x1747a6, 0x14161b, 0xe8b10e, 0xe9e9e6, 0x3f2416]
// Kenney Car Kit (CC0). Nose at +Z, wheels are separate nodes, body material is `paint`.
const npcModels = ['sedan', 'sedan-sports', 'suv-luxury', 'hatchback-sports']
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
export type EventPedestrian = { x: number; y: number; z: number; yaw: number; dancer: boolean } & Social

export class Population {
  private walkers: Walker[] = []
  private limbs: MobileBatch
  private heads: MobileBatch
  private shirts: MobileBatch
  private shadows: MobileBatch
  private phones: MobileBatch
  private glows: MobileBatch
  private eventPeople: EventPedestrian[] = []
  private eventClock = -Infinity
  private range = 180
  private view = new T.Vector3()
  constructor(c: City) {
    const limb = limbShape(), torso = torsoShape(), head = headShape(), box = new T.BoxGeometry()
    this.limbs = new MobileBatch(c, 80000, 'stone', limb)
    this.heads = new MobileBatch(c, 60000, 'stone', head)
    this.shirts = new MobileBatch(c, 30000, 'stone', torso)
    this.shadows = new MobileBatch(c, 7000, 'shade', new T.PlaneGeometry().rotateX(-Math.PI / 2))
    this.phones = new MobileBatch(c, 6000, 'stone', box)
    this.glows = new MobileBatch(c, 6000, 'light', box)
    c.onDispose(() => { limb.dispose(); torso.dispose(); head.dispose(); box.dispose() })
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

  private person(x: number, y: number, z: number, yaw: number, step: number, district: number, id: number, act?: Gesture, forceVisible = false) {
    const dist = (x - this.view.x) ** 2 + (z - this.view.z) ** 2 + (y - this.view.y) ** 2
    if (!forceVisible && dist > this.range * this.range) return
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
      const a = -swing * .85
      const [upper, fore] = act ? (s < 0 ? act.l : act.r) : [[.05, -Math.cos(a), Math.sin(a)], [0, -Math.cos(a + .28), Math.sin(a + .28)]]
      // Fixed bone lengths: the pose only supplies directions, so arms never stretch.
      const bone = (from: number[], dir: number[], len: number, w: number, tint: number) => {
        const n = Math.hypot(dir[0], dir[1], dir[2]) || 1, dx = s * dir[0] / n, dy = dir[1] / n, dz = dir[2] / n
        const to = [from[0] + dx * len, from[1] + dy * len, from[2] + dz * len]
        this.limbs.add((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2, w, len * 1.14, w, tint, Math.atan2(-dz, -dy), Math.asin(dx))
        return to
      }
      const elbow = bone([(woman ? .215 : .255) * s, Y(1.42), 0], upper, .29 * size, .11, color)
      const hand = bone(elbow, fore, .27 * size, .085, style === 1 ? color : skin)
      this.heads.add(hand[0], hand[1], hand[2], .065, .095, .075, skin)
      if (act?.phone && s > 0) {
        const selfie = act.phone === 'selfie'
        const px = selfie ? hand[0] : 0, py = hand[1] + .06, pz = hand[2] + .03
        this.phones.add(px, py, pz, selfie ? .085 : .17, selfie ? .16 : .09, .015, ink)
        this.glows.add(px, py, pz - .01, selfie ? .07 : .15, selfie ? .14 : .07, .004, 0x9fd4ff)
        if (act.flash) this.glows.add(px, py + .05, pz + (selfie ? -.03 : .03), .09, .09, .01, 0xffffff)
      }
      if (!close) continue
      this.limbs.add(.095 * s, ankle[0] - .015, ankle[1] + .055, .125, .09, .26, woman ? 0xd9d2c4 : ink)
      this.heads.add(.045 * s, Y(1.675), .116, .032, .02, .018, 0x1a1412)
      this.limbs.add(.047 * s, Y(1.708), .113, .058, .012, .016, hair)
      this.heads.add(.105 * s, Y(1.66), 0, .035, .065, .045, skin)
    }
    if (close) {
      this.shadows.add(0, .025, 0, .95, 1, .72, 0x151926)
      this.heads.add(0, Y(1.645), .122, .036, .06, .045, skin)
      this.limbs.add(0, Y(1.6), .11, .07, act?.talking && Math.sin(performance.now() * .018 + id) > 0 ? .038 : .016, .018, 0x8c4a45)
      if (id % 5 === 0) this.shirts.add(0, Y(1.18), -.2, .3, .38 * size, .17, 0x2b3140)
      else if (id % 7 === 0) this.shirts.add(.31, Y(.78), 0, .12, .24, .28, 0x7a4a2c)
      if (id % 6 === 0) this.limbs.add(0, Y(1.678), .128, .17, .024, .012, ink)
      if (district === 1) this.shirts.add(0, Y(1.08), 0, woman ? .39 : .47, .09, .28, porcelain)
    }
  }

  /** Supply event pedestrians to the SAME character builder and MobileBatch buffers as normal city NPCs. */
  setEventCrowd(people: EventPedestrian[], clock = -Infinity) {
    this.eventClock = clock
    this.eventPeople = people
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
    // Event pedestrians use the same person() geometry/material builder as
    // everyday NPCs. They are all rendered at every event step: no distance
    // culling, nearest-NPC cap or deferred/lazy spawn for the celebration.
    for (let index = 0; index < this.eventPeople.length; index++) {
      const person = this.eventPeople[index]
      const eventId = 10000 + index
      const act = gesture(person, t, this.eventClock, eventId)
      this.person(person.x, person.y + act.lift, person.z, person.yaw, 0, districtAt(person.x, person.z), eventId, act, true)
    }

    this.limbs.flush(); this.heads.flush(); this.shirts.flush(); this.shadows.flush(); this.phones.flush(); this.glows.flush()
  }
}


export class Traffic {
  private routes = [0, 1, 9, 10, 14, 15].filter(idx => roads[idx]).map(idx => ({
    ...measure(roads[idx]),
    closed: roads[idx].closed,
    lane: idx === 0 ? 4.35 : Math.min(4.35, Math.max(2.05, roads[idx].width * .27)),
  }))
  private cars = Array.from({ length: 72 }, (_, i) => ({
    distance: (i + .29) / 72,
    road: i < 52 ? (i % 3 ? 1 : 0) : 2 + (i % 4),
    side: i % 2 ? 1 : -1,
    variant: i % 5 === 0 ? 1 : 0,
    model: Math.floor(Math.random() * npcModels.length),
    wheels: [] as T.Object3D[],
    wheelRadius: .5,
    spin: 0,
    speed: 0,
    yaw: 0,
    paint: npcColors[Math.floor(Math.random() * npcColors.length)],
    group: null as T.Group | null,
    radius: 2.45,
  }))
  // One paint material per colour, shared by all cars that use it.
  private paints = new Map<number, T.Material>()
  private loader = new GLTFLoader()

  constructor(private city: City) {
    const paths = npcModels.map(name => `/models/vehicles/npc/${name}.glb`)
    void Promise.all(paths.map(path => this.loader.loadAsync(path))).then(results => {
      this.cars.forEach((car, index) => {
        const model = results[car.model].scene.clone(true)
        model.traverse(object => {
          if (object.name.startsWith('wheel-') && object.name !== 'wheel-back') car.wheels.push(object)
          if (!(object instanceof T.Mesh)) return
          const source = object.material as T.MeshStandardMaterial
          if (source.name === 'paint') {
            let material = this.paints.get(car.paint)
            if (!material) {
              const painted = source.clone()
              painted.color.set(car.paint)
              this.paints.set(car.paint, material = painted)
            }
            object.material = material
          }
          object.castShadow = true
          object.receiveShadow = true
        })
        const bounds = new T.Box3().setFromObject(model)
        const size = bounds.getSize(new T.Vector3())
        const fit = Math.min(4.6 / size.z, 2.2 / size.x)
        model.scale.setScalar(fit)
        model.position.set(0, -bounds.min.y * fit + .052, 0)
        car.wheelRadius = .3 * fit // kit wheels are 0.6 units across
        const group = new T.Group()
        group.name = `HBTV-NPC-${npcModels[car.model]}-${index}`
        group.add(model)
        this.city.scene.add(group)
        car.group = group
      })
      console.info('[Traffic GLB] Loaded NPC fleet', { count: this.cars.length })
    }).catch(error => {
      console.error('[Traffic GLB] Could not load NPC car assets', error)
    })
    this.city.onDispose(() => {
      this.cars.forEach(car => { if (car.group) this.city.scene.remove(car.group) })
      this.paints.forEach(material => material.dispose())
    })
  }

  update(dt: number, x: number, z: number) {
    const resolved = new Map<number, number>()
    // Lanes are regrouped every frame because cars change sides at the end of open roads.
    const lanes = new Map<string, number[]>()
    this.cars.forEach((car, i) => {
      const key = `${car.road % this.routes.length}:${car.side}`
      if (!lanes.has(key)) lanes.set(key, [])
      lanes.get(key)!.push(i)
    })
    for (const [, members] of lanes) {
      if (members.length < 2) {
        members.forEach(i => resolved.set(i, 12.4))
        continue
      }
      // Sort in the direction of travel, so "ahead" really is the car in front.
      const direction = this.cars[members[0]].side < 0 ? 1 : -1
      const ordered = [...members].sort((a, b) => (this.cars[a].distance - this.cars[b].distance) * direction)
      ordered.forEach((idx, pos) => {
        const ahead = ordered[(pos + 1) % ordered.length]
        const car = this.cars[idx], front = this.cars[ahead]
        const gap = fraction((front.distance - car.distance) * direction) * this.routes[car.road % this.routes.length].length
        const safe = car.variant === 1 ? 15 : 11.5
        resolved.set(idx, gap < 3.2 ? 0 : gap < safe ? Math.max(2.6, 12.4 * (gap - 3.2) / (safe - 3.2)) : 12.4)
      })
    }
    this.cars.forEach((car, i) => {
      const path = this.routes[car.road % this.routes.length]
      const forward = car.side < 0
      const p = path.at(car.distance * path.length, car.side * path.lane)
      car.yaw = p.yaw + (forward ? Math.PI : 0)
      const dist = Math.hypot(x - p.x, z - p.z)
      const cruise = dist < 6.6 ? 0 : (resolved.get(i) ?? 12.4) * (car.road === 1 ? 1.09 : 1)
      car.speed = T.MathUtils.damp(car.speed, cruise, 5.5, dt)
      if (Math.abs(car.speed) > .12) {
        const next = car.distance + (forward ? 1 : -1) * dt * car.speed / path.length
        if (!path.closed && (forward ? next > .94 : next < .06)) {
          car.side *= -1
          car.distance = clamp(next > .94 ? .935 : .065, .065, .935)
        } else car.distance = fraction(next)
        car.spin += car.speed * dt / car.wheelRadius
      }
      const pos = path.at(car.distance * path.length, car.side * path.lane)
      if (car.group) {
        car.group.position.set(pos.x, 0, pos.z)
        // Point the +Z nose along the direction of travel.
        car.group.rotation.y = pos.yaw + (car.side < 0 ? 0 : Math.PI)
        for (const wheel of car.wheels) wheel.rotation.x = car.spin
      }
    })
  }

  // Called after player vehicle integration. NPC traffic is treated as a solid
  // oriented-vehicle footprint rather than a visual-only object.
  resolvePlayerCollision(car: { x: number; z: number; vx: number; vz: number; yaw: number; speed: number; syncTransform: (isPlayerCar?: boolean) => void }) {
    let hit = false
    for (const npc of this.cars) {
      const path = this.routes[npc.road % this.routes.length]
      const pos = path.at(npc.distance * path.length, npc.side * path.lane)
      const dx = car.x - pos.x, dz = car.z - pos.z
      const distance = Math.hypot(dx, dz)
      const minDistance = npc.variant === 1 ? 3.0 : 2.75
      if (distance < minDistance && distance > .001) {
        const nx = dx / distance, nz = dz / distance
        const push = (minDistance - distance) + .025
        car.x += nx * push
        car.z += nz * push
        const closing = car.vx * nx + car.vz * nz
        if (closing < 0) {
          car.vx -= nx * closing * 1.45
          car.vz -= nz * closing * 1.45
        }
        car.vx *= .72
        car.vz *= .72
        hit = true
      }
    }
    if (hit) {
      car.speed = Math.hypot(car.vx, car.vz) * Math.sign(car.speed || 1)
      car.syncTransform(true)
    }
  }
}

