import * as T from 'three/webgpu'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { City } from '../city/geometry'
import { clamp, envelope, piers, shore, wrap, type Pose } from '../city/plan'
import { MobileBatch } from './mobile'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'

export type VehicleKind = 'supercar' | 'hypercar' | 'cabrio' | 'suv' | 'sedan'

export type VehicleSpec = {
  kind: VehicleKind
  model: string
  maxSpeed: number
  reverseMax: number
  accel: number
  brakeDecel: number
  turnRate: number
  grip: number
  driftGrip: number
  width: number
  length: number
  seatY: number
  seatZ: number
  chaseDist: number
  chaseHeight: number
}

export const specs: Record<VehicleKind, VehicleSpec> = {
  supercar: {
    kind: 'supercar', model: 'HBTV GT Apex',
    maxSpeed: 44, reverseMax: 13, accel: 22, brakeDecel: 33, turnRate: 2.38,
    grip: 10.6, driftGrip: 2.35, width: 2.04, length: 4.68,
    seatY: .66, seatZ: .08, chaseDist: 6.15, chaseHeight: 1.9,
  },
  hypercar: {
    kind: 'hypercar', model: 'Valkyrie Hyperion',
    maxSpeed: 48, reverseMax: 14, accel: 25, brakeDecel: 36, turnRate: 2.48,
    grip: 11.4, driftGrip: 2.45, width: 2.1, length: 4.78,
    seatY: .64, seatZ: .06, chaseDist: 6.25, chaseHeight: 1.86,
  },
  cabrio: {
    kind: 'cabrio', model: 'Riviera Cabrio',
    maxSpeed: 39, reverseMax: 12, accel: 19, brakeDecel: 30, turnRate: 2.46,
    grip: 9.9, driftGrip: 2.2, width: 1.96, length: 4.54,
    seatY: .68, seatZ: .12, chaseDist: 5.95, chaseHeight: 1.94,
  },
  suv: {
    kind: 'suv', model: 'Sovereign G-Lux',
    maxSpeed: 34, reverseMax: 11, accel: 15.8, brakeDecel: 28, turnRate: 2.12,
    grip: 9.3, driftGrip: 2.8, width: 2.12, length: 4.88,
    seatY: 1.51, seatZ: .04, chaseDist: 6.8, chaseHeight: 2.28,
  },
  sedan: {
    kind: 'sedan', model: 'Metro Sport GT',
    maxSpeed: 37, reverseMax: 12, accel: 17.5, brakeDecel: 29, turnRate: 2.28,
    grip: 9.7, driftGrip: 2.45, width: 1.98, length: 4.72,
    seatY: .70, seatZ: .08, chaseDist: 6.25, chaseHeight: 2.0,
  },
}

// Premium vehicle GLBs are loaded once and cloned for each parked/player vehicle.
// The GLB is a visual replacement only: existing vehicle physics remains authoritative.
const vehicleModelPaths: Record<VehicleKind, string> = {
  supercar: '/models/vehicles/player/supercar.glb',
  hypercar: '/models/vehicles/player/hypercar.glb',
  cabrio: '/models/vehicles/player/cabrio.glb',
  suv: '/models/vehicles/player/suv.glb',
  sedan: '/models/vehicles/player/sedan.glb',
}
// Only these authored GLB materials represent exterior body paint. Interior, glass,
// tyres, chrome, carbon fibre and lights are intentionally excluded from recolouring.
const vehiclePaintMaterialNames: Record<VehicleKind, string[]> = {
  supercar: ['Paint_Silver'],
  hypercar: ['body'],
  cabrio: ['paint'],
  suv: ['body'],
  sedan: ['Body_Paint'],
}

// Builds one steering pivot and one spinning pivot per wheel, for the supercar and
// hypercar GLBs. Call while `model` has no parent, so world space is car space.
// three.js removes dots from node names and turns spaces into underscores.
export function rigWheels(kind: VehicleKind, model: T.Object3D) {
  const rig = new T.Group()
  rig.add(model)
  rig.updateMatrixWorld(true)

  // For each wheel: `spin` parts roll and steer, `fixed` parts (brakes) only steer.
  const wheels: { spin: T.Object3D[]; fixed: T.Object3D[] }[] = []
  const find = (...names: string[]) => names.flatMap(name => model.getObjectByName(name) ?? [])

  if (kind === 'supercar') {
    for (const [tyre, rim, brake] of [
      ['Object_4003', 'p918_rim_wei', 'amdb11_brakedisc_FR003'],
      ['Object_4001', 'p918_rim_wei001', 'amdb11_brakedisc_FR001'],
      ['Object_4002', 'p918_rim_wei002', 'amdb11_brakedisc_FR004'],
      ['Object_4004', 'p918_rim_wei003', 'amdb11_brakedisc_FR002'],
    ]) wheels.push({ spin: find(tyre, rim), fixed: find(brake) })
  } else if (kind === 'hypercar') {
    // Each axle group holds separate meshes for its left and right wheel.
    for (const axle of find('JDM_car_wheel_51', 'JDM_car_wheel001_72')) {
      const left = { spin: [] as T.Object3D[], fixed: [] as T.Object3D[] }
      const right = { spin: [] as T.Object3D[], fixed: [] as T.Object3D[] }
      const axleX = new T.Box3().setFromObject(axle).getCenter(new T.Vector3()).x
      axle.traverse(object => {
        if (!(object instanceof T.Mesh)) return
        const x = new T.Box3().setFromObject(object).getCenter(new T.Vector3()).x
        const wheel = x < axleX ? left : right
        const caliper = (object.material as T.Material).name.startsWith('Brake_Caliper')
        ;(caliper ? wheel.fixed : wheel.spin).push(object)
      })
      wheels.push(left, right)
    }
  }

  const pivots: { steer: T.Group; spin: T.Group; front: boolean }[] = []
  for (const wheel of wheels) {
    if (!wheel.spin.length) continue
    const box = new T.Box3()
    for (const part of wheel.spin) box.expandByObject(part)
    const steer = new T.Group(), spin = new T.Group()
    box.getCenter(steer.position)
    steer.add(spin)
    rig.add(steer)
    rig.updateMatrixWorld(true)
    for (const part of wheel.spin) spin.attach(part)
    for (const part of wheel.fixed) steer.attach(part)
    // The simulation drives toward local -Z.
    pivots.push({ steer, spin, front: steer.position.z < 0 })
  }
  return { rig, pivots }
}

const vehicleLoader = new GLTFLoader()
const vehicleModelCache = new Map<VehicleKind, Promise<GLTF>>()
function loadVehicleModel(kind: VehicleKind) {
  let pending = vehicleModelCache.get(kind)
  if (!pending) {
    const url = vehicleModelPaths[kind]
    pending = vehicleLoader.loadAsync(url).catch(error => {
      console.error(`[Vehicle GLB] Failed to load ${kind} from ${url}`, error)
      vehicleModelCache.delete(kind)
      throw error
    })
    vehicleModelCache.set(kind, pending)
  }
  return pending
}

export const paintSwatches: { name: string; hex: number }[] = [
  { name: 'Solar Gold', hex: 0xe6a83a },
  { name: 'Vice Cyan', hex: 0x18c4eb },
  { name: 'Rosso Corsa', hex: 0xd91e2a },
  { name: 'Miami Coral', hex: 0xff5a76 },
  { name: 'Ultraviolet', hex: 0x9b30ff },
  { name: 'Emerald GT', hex: 0x169c6c },
  { name: 'Pearl White', hex: 0xf0f2f7 },
  { name: 'Obsidian', hex: 0x161b24 },
  { name: 'Cobalt Metallic', hex: 0x1b68e8 },
  { name: 'Champagne', hex: 0xdcc49a },
]

// [z, floorHalfW, sillHalfW, beltHalfW, floorY, sillY, beltY, deckY]
// A realistic automotive cross-section: narrow flat floor pan -> wide rocker/sill corner at
// wheel-arch height -> subtly tucked beltline shoulder -> crowned deck (or open cockpit sill).
export type LoftStation = [number, number, number, number, number, number, number, number]

export function loftCarBody(stations: LoftStation[], openCockpit = false, crease = .4): T.BufferGeometry {
  const rings: [number, number, number][][] = stations.map(([z, fh, sh, bh, fy, sy, by, dy]) => {
    const tub = openCockpit && dy < by - .08
    // Counter-clockwise XY perimeter -> outward-facing normals when stitched along +Z
    return tub
      ? [
        [0, fy, z],
        [fh, fy + .02, z],
        [sh, sy, z],
        [bh, by, z],
        [bh * .9, sy + .02, z],
        [0, sy + .035, z],
        [-bh * .9, sy + .02, z],
        [-bh, by, z],
        [-sh, sy, z],
        [-fh, fy + .02, z],
      ]
      : [
        [0, fy, z],
        [fh, fy + .02, z],
        [sh, sy, z],
        [bh, by, z],
        [bh * .74, dy - .07, z],
        [0, dy, z],
        [-bh * .74, dy - .07, z],
        [-bh, by, z],
        [-sh, sy, z],
        [-fh, fy + .02, z],
      ]
  })

  const n = rings[0].length
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []

  for (let i = 0; i < rings.length; i++) {
    const vCoord = i / (rings.length - 1)
    for (let k = 0; k < n; k++) {
      const [x, y, z] = rings[i][k]
      pos.push(x, y, z)
      uv.push(k / n, vCoord)
    }
  }

  for (let i = 0; i < rings.length - 1; i++) {
    const a0 = i * n, a1 = (i + 1) * n
    for (let k = 0; k < n; k++) {
      const kn = (k + 1) % n
      idx.push(a0 + k, a1 + kn, a1 + k)
      idx.push(a0 + k, a0 + kn, a1 + kn)
    }
  }

  const frontCenter = pos.length / 3
  const f0 = stations[0]
  pos.push(0, (f0[4] + f0[7]) * .5, f0[0])
  uv.push(.5, 0)
  for (let k = 0; k < n; k++) {
    idx.push(frontCenter, (k + 1) % n, k)
  }

  const rearCenter = pos.length / 3
  const rLast = stations[stations.length - 1]
  const lastBase = (rings.length - 1) * n
  pos.push(0, (rLast[4] + rLast[7]) * .5, rLast[0])
  uv.push(.5, 1)
  for (let k = 0; k < n; k++) {
    idx.push(rearCenter, lastBase + k, lastBase + ((k + 1) % n))
  }

  const raw = new T.BufferGeometry()
  raw.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  raw.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  raw.setIndex(idx)
  const creased = toCreasedNormals(raw, crease)
  raw.dispose()
  return creased
}

// [z, baseHalfW, topHalfW, baseY, topY] - raked windshield, flat roof, raked rear glass.
export function loftGreenhouse(stations: [number, number, number, number, number][], crease = .3): T.BufferGeometry {
  const rings: [number, number, number][][] = stations.map(([z, bhw, thw, by, ty]) => [
    [0, by - .015, z],
    [bhw, by, z],
    [thw * .96, ty - .05, z],
    [0, ty, z],
    [-thw * .96, ty - .05, z],
    [-bhw, by, z],
  ])

  const n = rings[0].length
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []

  for (let i = 0; i < rings.length; i++) {
    const vCoord = i / (rings.length - 1)
    for (let k = 0; k < n; k++) {
      const [x, y, z] = rings[i][k]
      pos.push(x, y, z)
      uv.push(k / n, vCoord)
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const a0 = i * n, a1 = (i + 1) * n
    for (let k = 0; k < n; k++) {
      const kn = (k + 1) % n
      idx.push(a0 + k, a1 + kn, a1 + k)
      idx.push(a0 + k, a0 + kn, a1 + kn)
    }
  }
  const frontCenter = pos.length / 3
  const f0 = stations[0]
  pos.push(0, (f0[3] + f0[4]) * .5, f0[0])
  uv.push(.5, 0)
  for (let k = 0; k < n; k++) idx.push(frontCenter, (k + 1) % n, k)

  const rearCenter = pos.length / 3
  const rl = stations[stations.length - 1]
  const lastBase = (rings.length - 1) * n
  pos.push(0, (rl[3] + rl[4]) * .5, rl[0])
  uv.push(.5, 1)
  for (let k = 0; k < n; k++) idx.push(rearCenter, lastBase + k, lastBase + ((k + 1) % n))

  const raw = new T.BufferGeometry()
  raw.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  raw.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  raw.setIndex(idx)
  const creased = toCreasedNormals(raw, crease)
  raw.dispose()
  return creased
}

export function extrudedProfile(points: [number, number][], width: number, bevel = .11, steps = 4) {
  const shape = new T.Shape()
  shape.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1])
  shape.closePath()
  const depth = Math.max(.1, width - bevel * 2)
  const geo = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * .82,
    bevelSegments: steps,
    curveSegments: 8,
  })
  geo.translate(0, 0, -depth / 2)
  geo.rotateY(-Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

function mergeList(list: T.BufferGeometry[]) {
  const prepared = list.map(g => {
    const ni = g.index ? g.toNonIndexed() : g.clone()
    if (!ni.attributes.uv) {
      const count = ni.attributes.position.count
      ni.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(count * 2), 2))
    }
    return ni
  })
  const merged = mergeGeometries(prepared, false)
  prepared.forEach(g => g.dispose())
  return merged
}

function boxAt(w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  const g = new T.BoxGeometry(w, h, d)
  if (rx) g.rotateX(rx)
  if (ry) g.rotateY(ry)
  if (rz) g.rotateZ(rz)
  g.translate(x, y, z)
  return g
}

function createDashClusterTexture() {
  const surface = document.createElement('canvas')
  surface.width = 512; surface.height = 192
  const c = surface.getContext('2d')!

  // Left half (0..256): Digital GT Tachometer & Speedometer Cluster
  c.fillStyle = '#070c16'
  c.fillRect(0, 0, 512, 192)

  // Glowing cyan/gold RPM arc
  c.lineWidth = 10
  c.strokeStyle = '#1d324c'
  c.beginPath(); c.arc(128, 126, 78, Math.PI * 1.08, Math.PI * 1.92); c.stroke()
  const grad = c.createLinearGradient(45, 120, 210, 120)
  grad.addColorStop(0, '#3bd8ff')
  grad.addColorStop(.7, '#ffd168')
  grad.addColorStop(1, '#ff3b30')
  c.strokeStyle = grad
  c.beginPath(); c.arc(128, 126, 78, Math.PI * 1.08, Math.PI * 1.72); c.stroke()

  c.fillStyle = '#ffffff'; c.textAlign = 'center'
  c.font = 'bold 46px "Space Grotesk", Arial, sans-serif'
  c.fillText('GT', 128, 118)
  c.fillStyle = '#72deff'; c.font = 'bold 18px Arial, sans-serif'
  c.fillText('SPORT+  •  HBTV', 128, 152)

  // Right half (256..512): Center Infotainment GPS Navigation Map & Media Screen
  c.fillStyle = '#0b1929'
  c.fillRect(268, 14, 232, 164)
  c.strokeStyle = '#3e8ef7'; c.lineWidth = 3
  c.beginPath(); c.arc(384, 96, 52, 0, Math.PI * 2); c.stroke()
  c.strokeStyle = 'rgba(114,222,255,.35)'; c.lineWidth = 1.5
  c.beginPath(); c.moveTo(268, 96); c.lineTo(500, 96); c.moveTo(384, 14); c.lineTo(384, 178); c.stroke()
  // Gold GPS navigation arrow
  c.fillStyle = '#ffd168'
  c.beginPath(); c.moveTo(384, 76); c.lineTo(396, 108); c.lineTo(384, 101); c.lineTo(372, 108); c.closePath(); c.fill()
  c.fillStyle = '#bfe6ff'; c.font = 'bold 15px Arial, sans-serif'
  c.fillText('HBTV MEDIA CITY GPS', 384, 34)

  const tex = new T.CanvasTexture(surface)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

type SharedVehicleGeo = {
  lower: Record<VehicleKind, T.BufferGeometry>
  aero: Record<VehicleKind, T.BufferGeometry>
  chromeTrim: Record<VehicleKind, T.BufferGeometry>
  interior: Record<VehicleKind, T.BufferGeometry>
  screens: Record<VehicleKind, T.BufferGeometry>
  heads: Record<VehicleKind, T.BufferGeometry>
  tails: Record<VehicleKind, T.BufferGeometry>
  revs: Record<VehicleKind, T.BufferGeometry>
  cabin: Record<Exclude<VehicleKind, 'cabrio'>, T.BufferGeometry>
  roofCap: Record<Exclude<VehicleKind, 'cabrio'>, T.BufferGeometry>
  windshield: T.BufferGeometry
  windshieldFrame: T.BufferGeometry
  tire: T.BufferGeometry
  alloy: T.BufferGeometry
  caliper: T.BufferGeometry
  steerWheel: T.BufferGeometry
  steerAccent: T.BufferGeometry
  headPool: T.BufferGeometry
  tailPool: T.BufferGeometry
  disposables: T.BufferGeometry[]
}

function buildSharedGeometries(): SharedVehicleGeo {
  const lower: Record<VehicleKind, T.BufferGeometry> = {
    supercar: loftCarBody([
      [-2.34, .58, .74, .80, .19, .27, .42, .45],
      [-2.14, .68, .87, .92, .17, .24, .56, .59],
      [-1.80, .76, .94, .99, .16, .22, .66, .69],
      [-1.42, .78, .92, .97, .16, .22, .71, .74],
      [-1.06, .80, .95, 1.00, .15, .21, .75, .78],
      [-.70, .82, .96, 1.01, .15, .21, .79, .82],
      [-.36, .82, .95, .99, .15, .21, .81, .84],
      [.36, .83, .96, 1.00, .15, .21, .81, .84],
      [.72, .84, .97, 1.01, .15, .22, .82, .85],
      [1.06, .85, .97, 1.02, .15, .22, .84, .87],
      [1.38, .84, .95, .99, .16, .23, .86, .89],
      [1.72, .82, .93, .97, .17, .24, .85, .88],
      [2.10, .76, .88, .92, .18, .26, .80, .83],
      [2.34, .66, .79, .84, .19, .28, .70, .73],
    ]),
    hypercar: loftCarBody([
      [-2.39, .62, .78, .84, .15, .22, .36, .39],
      [-2.16, .72, .91, .96, .13, .19, .50, .53],
      [-1.82, .80, .98, 1.03, .12, .17, .60, .63],
      [-1.44, .82, .96, 1.01, .12, .17, .67, .70],
      [-1.08, .84, .99, 1.04, .11, .16, .71, .74],
      [-.72, .85, 1.00, 1.05, .11, .16, .74, .77],
      [-.36, .85, .99, 1.04, .11, .16, .76, .79],
      [.36, .86, 1.00, 1.05, .11, .16, .76, .79],
      [.72, .87, 1.01, 1.06, .11, .17, .77, .80],
      [1.10, .88, 1.02, 1.07, .12, .17, .79, .82],
      [1.44, .87, 1.00, 1.04, .13, .18, .81, .84],
      [1.80, .85, .98, 1.02, .14, .20, .79, .82],
      [2.16, .80, .93, .97, .15, .22, .75, .78],
      [2.39, .70, .83, .88, .16, .24, .64, .67],
    ]),
    cabrio: loftCarBody([
      [-2.27, .58, .74, .80, .20, .28, .44, .47],
      [-2.06, .66, .85, .90, .18, .25, .55, .58],
      [-1.72, .73, .92, .97, .17, .23, .63, .66],
      [-1.38, .74, .90, .95, .17, .23, .68, .71],
      [-1.04, .76, .93, .98, .16, .22, .73, .76],
      [-.66, .78, .95, .99, .16, .22, .78, .81],
      [-.34, .78, .94, .98, .16, .22, .80, .55],
      [.40, .79, .95, .99, .16, .22, .80, .55],
      [.76, .80, .96, 1.00, .16, .23, .81, .84],
      [1.14, .80, .97, 1.01, .17, .23, .83, .86],
      [1.50, .79, .96, 1.00, .17, .24, .84, .87],
      [1.84, .77, .94, .98, .18, .25, .82, .85],
      [2.10, .72, .88, .92, .19, .26, .78, .81],
      [2.27, .62, .78, .83, .20, .28, .68, .71],
    ], true),
    suv: loftCarBody([
      [-2.44, .74, .92, .98, .34, .46, .82, .85],
      [-2.20, .84, 1.00, 1.05, .32, .44, .90, .93],
      [-1.84, .92, 1.06, 1.11, .31, .43, .95, .98],
      [-1.44, .93, 1.05, 1.10, .31, .43, .99, 1.02],
      [-1.10, .94, 1.06, 1.11, .30, .42, 1.02, 1.05],
      [-.72, .95, 1.07, 1.12, .30, .42, 1.04, 1.07],
      [-.36, .95, 1.06, 1.11, .30, .42, 1.05, 1.08],
      [.36, .96, 1.07, 1.12, .30, .42, 1.05, 1.08],
      [.76, .96, 1.08, 1.13, .30, .42, 1.05, 1.08],
      [1.14, .97, 1.09, 1.14, .30, .42, 1.06, 1.09],
      [1.46, .97, 1.09, 1.14, .31, .43, 1.06, 1.09],
      [1.84, .94, 1.07, 1.12, .32, .44, 1.04, 1.07],
      [2.18, .88, 1.01, 1.06, .33, .45, 1.00, 1.04],
      [2.44, .78, .93, .98, .35, .47, .92, .95],
    ]),
    sedan: loftCarBody([
      [-2.36, .60, .76, .82, .20, .28, .46, .49],
      [-2.14, .70, .88, .93, .18, .25, .58, .61],
      [-1.80, .77, .95, 1.00, .17, .23, .66, .69],
      [-1.42, .78, .93, .98, .17, .23, .71, .74],
      [-1.08, .80, .96, 1.01, .16, .22, .75, .78],
      [-.70, .82, .97, 1.02, .16, .22, .79, .82],
      [-.34, .82, .96, 1.01, .16, .22, .81, .84],
      [.36, .83, .97, 1.02, .16, .22, .81, .84],
      [.76, .84, .98, 1.03, .16, .23, .82, .85],
      [1.14, .84, .98, 1.03, .17, .23, .84, .87],
      [1.48, .83, .97, 1.02, .17, .24, .85, .88],
      [1.84, .81, .95, 1.00, .18, .25, .83, .86],
      [2.14, .75, .90, .94, .19, .26, .79, .82],
      [2.36, .64, .80, .85, .20, .28, .68, .71],
    ]),
  }

  const aero = {} as Record<VehicleKind, T.BufferGeometry>
  const chromeTrim = {} as Record<VehicleKind, T.BufferGeometry>
  const interior = {} as Record<VehicleKind, T.BufferGeometry>
  const screens = {} as Record<VehicleKind, T.BufferGeometry>
  const heads = {} as Record<VehicleKind, T.BufferGeometry>
  const tails = {} as Record<VehicleKind, T.BufferGeometry>
  const revs = {} as Record<VehicleKind, T.BufferGeometry>

  for (const kind of ['supercar', 'hypercar', 'cabrio', 'suv', 'sedan'] as VehicleKind[]) {
    const sp = specs[kind]
    const halfL = sp.length * .5, halfW = sp.width * .5
    const wheelY = kind === 'suv' ? .4 : .355
    const wheelScale = kind === 'suv' ? 1.14 : 1
    const dashY = kind === 'suv' ? 1.02 : kind === 'hypercar' ? .72 : .76
    const headY = kind === 'suv' ? .82 : kind === 'hypercar' ? .51 : .55
    const tailY = kind === 'suv' ? .96 : .76

    const trimParts: T.BufferGeometry[] = [
      // Front aero splitter, intake mesh grille & rear multi-fin diffuser
      boxAt(sp.width * .72, .055, .26, 0, .19, -halfL + .15),
      boxAt(sp.width * .54, .16, .12, 0, .33, -halfL + .11),
      boxAt(sp.width * .7, .14, .22, 0, .28, halfL - .18),
      // Rear diffuser vertical strakes
      boxAt(.03, .14, .24, -.26, .27, halfL - .16),
      boxAt(.03, .14, .24, 0, .27, halfL - .16),
      boxAt(.03, .14, .24, .26, .27, halfL - .16),
      // Sculpted dashboard top pad, driver gauge binnacle hood & center console
      boxAt(sp.width * .78, .22, .36, 0, dashY + .01, -.66),
      boxAt(.44, .16, .24, -.38, dashY + .15, -.66),
      boxAt(.26, .24, 1.04, 0, dashY - .14, -.02),
      // Interior rear-view mirror housing tucked cleanly below each roofline/header
      boxAt(.22, .048, .035, 0, kind === 'suv' ? 1.5 : kind === 'cabrio' ? 1.3 : kind === 'sedan' ? 1.2 : 1.06, -.26),
      // Body-coloured door shells & flush door handles (both sides)
      boxAt(.035, .05, .22, -(halfW - .012), kind === 'suv' ? .96 : .72, -.18),
      boxAt(.035, .05, .22, halfW - .012, kind === 'suv' ? .96 : .72, -.18),
      // Side rocker extensions
      boxAt(.07, .07, 2.5, -(halfW - .04), .2, 0),
      boxAt(.07, .07, 2.5, halfW - .04, .2, 0),
      // Sharp side character crease along the doors
      boxAt(.02, .022, 1.9, -(halfW - .008), kind === 'suv' ? .74 : .56, .1),
      boxAt(.02, .022, 1.9, halfW - .008, kind === 'suv' ? .74 : .56, .1),
      // Shark-fin radio antenna on the rear deck
      boxAt(.022, .09, .17, 0, (kind === 'suv' ? 1.62 : kind === 'sedan' ? 1.32 : 1.22), .82, 0, 0, -.5),
    ]

    // Horizontal grille slats inside the front intake (ultra-realistic fascia detail)
    for (let slat = 0; slat < 4; slat++) {
      trimParts.push(boxAt(sp.width * .46, .022, .055, 0, .275 + slat * .05, -halfL + .1))
    }
    // Vertical grille strakes framing the intake
    for (const sx of [-.34, 0, .34]) {
      trimParts.push(boxAt(.026, .17, .05, sx * (sp.width * .5), .3, -halfL + .1))
    }
    // Hood vent extracts on performance models
    if (kind === 'supercar' || kind === 'hypercar') {
      trimParts.push(boxAt(.2, .024, .17, -.3, .6, -.72, -.06), boxAt(.2, .024, .17, .3, .6, -.72, -.06))
    }

    const chromeParts: T.BufferGeometry[] = [
      // Center console metallic gear selector
      boxAt(.04, .11, .04, 0, dashY + .03, -.14, -.2),
    ]

    for (const s of [-1, 1]) {
      const mirrorY = kind === 'suv' ? 1.1 : .89
      trimParts.push(
        // Angled aerodynamic wing-mirror stalk & sculpted housing
        boxAt(.22, .028, .04, s * (halfW - .08), mirrorY - .02, -.74, 0, 0, s * .24),
        boxAt(.17, .08, .12, s * (halfW + .02), mirrorY, -.74, 0, s * -.14, 0),
      )
      // Reflective mirror glass face facing the driver
      chromeParts.push(boxAt(.14, .064, .015, s * (halfW + .02), mirrorY, -.678, 0, s * -.14, 0))

      // Quad chrome exhaust tailpipes
      for (const ex of [.42, .56]) {
        const pipe = new T.CylinderGeometry(.042, .042, .16, 12)
        pipe.rotateX(Math.PI / 2)
        pipe.translate(s * ex, .26, halfL - .08)
        chromeParts.push(pipe)
      }

      // Dark wheel-well housings inside fenders
      for (const wz of [-1.42, 1.38]) {
        const arch = new T.CylinderGeometry(.425 * wheelScale, .425 * wheelScale, .28, 18, 1, false, 0, Math.PI)
        arch.rotateZ(Math.PI / 2)
        arch.translate(s * (halfW - .12), wheelY - .01, wz)
        trimParts.push(arch)
      }

      if (kind === 'supercar' || kind === 'hypercar') {
        trimParts.push(
          boxAt(.045, .25, .22, s * .54, 1.0, halfL - .28),
          boxAt(.08, .25, .68, s * (halfW - .03), .55, .36),
        )
      }
      if (kind === 'suv') chromeParts.push(boxAt(.05, .05, 1.95, s * .64, 1.66, .55))
      if (kind === 'cabrio') {
        chromeParts.push(boxAt(.16, .23, .06, s * .38, .97, .52))
      }
    }

    if (kind === 'supercar' || kind === 'hypercar') {
      const wing = extrudedProfile([[-.16, 0], [.22, -.03], [.26, .02], [-.14, .04]], kind === 'hypercar' ? 1.88 : 1.74, .02, 2)
      wing.translate(0, kind === 'hypercar' ? 1.15 : 1.12, halfL - .26)
      trimParts.push(wing)
    }
    if (kind === 'hypercar') {
      // LMP1 / Hypercar central dorsal aero shark-fin + rear engine louvers
      trimParts.push(boxAt(.035, .24, .92, 0, 1.14, 1.48))
      for (let lv = 0; lv < 4; lv++) {
        trimParts.push(boxAt(.76, .025, .11, 0, 1.02 - lv * .03, .88 + lv * .22, .22))
      }
    }

    aero[kind] = mergeList(trimParts)
    trimParts.forEach(g => g.dispose())
    chromeTrim[kind] = mergeList(chromeParts)
    chromeParts.forEach(g => g.dispose())

    const seatParts: T.BufferGeometry[] = []
    for (const s of [-1, 1]) {
      seatParts.push(
        boxAt(.44, .11, .48, s * .38, dashY - .24, .02),
        boxAt(.42, .48, .12, s * .38, dashY - .02, .26, -.22),
        boxAt(.22, .16, .1, s * .38, dashY + .25, .31, -.14),
      )
    }
    interior[kind] = mergeList(seatParts)
    seatParts.forEach(g => g.dispose())

    // UV-mapped Digital Gauge Cluster (left half 0..0.5) & Infotainment GPS Screen (right half 0.5..1.0)
    const gaugePlane = new T.PlaneGeometry(.35, .135)
    const gUv = gaugePlane.attributes.uv
    for (let i = 0; i < gUv.count; i++) gUv.setX(i, gUv.getX(i) * .5)
    gaugePlane.rotateX(-.16)
    gaugePlane.translate(-.38, dashY + .148, -.535)

    const gpsPlane = new T.PlaneGeometry(.28, .155)
    const nUv = gpsPlane.attributes.uv
    for (let i = 0; i < nUv.count; i++) nUv.setX(i, .5 + nUv.getX(i) * .5)
    gpsPlane.rotateX(-.14)
    gpsPlane.rotateY(-.12)
    gpsPlane.translate(.04, dashY + .135, -.51)

    screens[kind] = mergeList([gaugePlane, gpsPlane])
    gaugePlane.dispose(); gpsPlane.dispose()

    // LED headlight housings with recessed projector lenses + slim daytime running strips
    const headParts: T.BufferGeometry[] = [
      boxAt(.38, .075, .15, -(halfW - .36), headY, -halfL + .07, 0, .14),
      boxAt(.38, .075, .15, halfW - .36, headY, -halfL + .07, 0, -.14),
      boxAt(.3, .03, .11, -(halfW - .28), headY - .07, -halfL + .09, 0, .14),
      boxAt(.3, .03, .11, halfW - .28, headY - .07, -halfL + .09, 0, -.14),
    ]
    for (const s of [-1, 1]) {
      // Twin projector lens barrels set back inside each housing
      for (const dz of [-.02, .045]) {
        const lens = new T.CylinderGeometry(.052, .058, .055, 14)
        lens.rotateX(Math.PI / 2)
        lens.translate(s * (halfW - .36), headY, -halfL + .1 + dz)
        headParts.push(lens)
      }
      // Angled DRL signature blade above the projector
      headParts.push(boxAt(.3, .018, .04, s * (halfW - .34), headY + .06, -halfL + .1, -.12, s * .2))
    }
    heads[kind] = mergeList(headParts)
    headParts.forEach(g => g.dispose())

    // Full-width segmented tail-light bar + indicator pods + centre brake strip
    const tailParts: T.BufferGeometry[] = [
      boxAt(sp.width * .72, .062, .12, 0, tailY - .04, halfL - .045),
      boxAt(.06, .1, .11, -sp.width * .35, tailY - .055, halfL - .05),
      boxAt(.06, .1, .11, sp.width * .35, tailY - .055, halfL - .05),
    ]
    for (let seg = 0; seg < 5; seg++) {
      tailParts.push(boxAt(.045, .052, .1, (seg - 2) * sp.width * .13, tailY - .04, halfL - .1))
    }
    tails[kind] = mergeList(tailParts)
    tailParts.forEach(g => g.dispose())

    const revParts = [
      boxAt(.2, .044, .1, -.48, tailY - .125, halfL - .045),
      boxAt(.2, .044, .1, .48, tailY - .125, halfL - .045),
    ]
    revs[kind] = mergeList(revParts)
    revParts.forEach(g => g.dispose())
  }

  // Raked windshield -> flat roof -> raked rear glass, with proper tumblehome (narrower at the roof).
  const cabin = {
    supercar: loftGreenhouse([
      [-.98, .90, .76, .82, .96],
      [-.30, .86, .70, .96, 1.22],
      [.50, .86, .70, .96, 1.23],
      [1.48, .88, .74, .85, .98],
    ]),
    hypercar: loftGreenhouse([
      [-1.02, .92, .78, .76, .90],
      [-.34, .88, .70, .90, 1.16],
      [.44, .88, .70, .90, 1.17],
      [1.42, .90, .76, .79, .92],
    ]),
    suv: loftGreenhouse([
      [-1.12, .98, .88, 1.06, 1.24],
      [-.44, .95, .80, 1.24, 1.60],
      [1.48, .95, .80, 1.24, 1.59],
      [2.16, .96, .84, 1.06, 1.20],
    ]),
    sedan: loftGreenhouse([
      [-1.02, .92, .78, .84, .98],
      [-.32, .88, .72, .98, 1.32],
      [.66, .88, .72, .98, 1.33],
      [1.70, .90, .76, .86, 1.00],
    ]),
  }

  const roofCap = {
    supercar: extrudedProfile([[-.28, 1.215], [.48, 1.225], [.5, 1.25], [-.3, 1.24]], 1.24, .025, 2),
    hypercar: extrudedProfile([[-.3, 1.155], [.44, 1.165], [.46, 1.19], [-.32, 1.18]], 1.16, .025, 2),
    suv: extrudedProfile([[-.42, 1.595], [1.48, 1.585], [1.44, 1.62], [-.4, 1.63]], 1.44, .025, 2),
    sedan: extrudedProfile([[-.28, 1.315], [.66, 1.325], [.6, 1.36], [-.3, 1.35]], 1.28, .025, 2),
  }

  const windshield = extrudedProfile([[-.82, .81], [-.24, 1.43], [-.2, 1.42], [-.76, .79]], 1.44, .01, 1)
  const frameParts: T.BufferGeometry[] = [
    boxAt(1.48, .045, .055, 0, 1.43, -.23, .72),
  ]
  for (const s of [-1, 1]) {
    frameParts.push(boxAt(.048, .86, .055, s * .72, 1.12, -.52, .74))
  }
  const windshieldFrame = mergeList(frameParts)
  frameParts.forEach(g => g.dispose())

  // Tire + recessed dark inner drum + 10-spoke concave alloy wheel + red Brembo caliper
  const tire = mergeList([
    new T.CylinderGeometry(.355, .355, .265, 24).rotateZ(Math.PI / 2),
  ])

  const alloyParts: T.BufferGeometry[] = [
    new T.TorusGeometry(.238, .016, 8, 22).rotateY(Math.PI / 2).translate(-.134, 0, 0),
    new T.TorusGeometry(.238, .016, 8, 22).rotateY(Math.PI / 2).translate(.134, 0, 0),
    new T.CylinderGeometry(.205, .205, .14, 18).rotateZ(Math.PI / 2),
    new T.CylinderGeometry(.066, .066, .282, 14).rotateZ(Math.PI / 2),
  ]
  for (let k = 0; k < 5; k++) {
    const sp1 = new T.BoxGeometry(.278, .44, .026)
    sp1.rotateX((k * Math.PI) / 5 + .085)
    const sp2 = new T.BoxGeometry(.278, .44, .026)
    sp2.rotateX((k * Math.PI) / 5 - .085)
    alloyParts.push(sp1, sp2)
  }
  const alloy = mergeList(alloyParts)
  alloyParts.forEach(g => g.dispose())

  const caliper = boxAt(.15, .17, .1, 0, .06, -.13)

  const steerParts = [
    new T.TorusGeometry(.158, .02, 10, 24),
    new T.CylinderGeometry(.046, .046, .04, 14).rotateX(Math.PI / 2),
  ]
  const steerWheel = mergeList(steerParts)
  steerParts.forEach(g => g.dispose())

  const steerAccentParts = [
    // Sleek T-spokes, slim paddle shifters, 12-o'clock marker & center badge
    boxAt(.28, .018, .018, 0, -.025, 0),
    boxAt(.022, .12, .018, 0, -.09, 0),
    boxAt(.016, .042, .044, 0, .158, 0),
    boxAt(.024, .065, .009, -.105, .025, -.032),
    boxAt(.024, .065, .009, .105, .025, -.032),
    new T.CylinderGeometry(.02, .02, .044, 12).rotateX(Math.PI / 2),
  ]
  const steerAccent = mergeList(steerAccentParts)
  steerAccentParts.forEach(g => g.dispose())

  const headPool = mergeList([
    new T.PlaneGeometry(5.8, 18).rotateX(-Math.PI / 2).translate(0, 0, -11.2),
    new T.PlaneGeometry(2.6, 5.5).rotateX(-Math.PI / 2).translate(-.7, .005, -4.8),
    new T.PlaneGeometry(2.6, 5.5).rotateX(-Math.PI / 2).translate(.7, .005, -4.8),
  ])
  const tailPool = new T.PlaneGeometry(3.8, 4.4).rotateX(-Math.PI / 2).translate(0, 0, 3.6)

  const disposables = [
    ...Object.values(lower), ...Object.values(aero), ...Object.values(chromeTrim),
    ...Object.values(interior), ...Object.values(screens),
    ...Object.values(heads), ...Object.values(tails), ...Object.values(revs),
    ...Object.values(cabin), ...Object.values(roofCap),
    windshield, windshieldFrame, tire, alloy, caliper, steerWheel, steerAccent, headPool, tailPool,
  ]

  return {
    lower, aero, chromeTrim, interior, screens, heads, tails, revs, cabin, roofCap,
    windshield, windshieldFrame, tire, alloy, caliper, steerWheel, steerAccent, headPool, tailPool, disposables,
  }
}

type SharedFleetMaterials = {
  darkMetal: T.Material
  chrome: T.Material
  caliperRed: T.Material
  goldTrim: T.Material
  screenMat: T.Material
  tire: T.Material
  glass: T.Material
  windshieldGlass: T.Material
  tanLeather: T.Material
  blackLeather: T.Material
}

export class DrivableCar {
  readonly group = new T.Group()
  // Keep procedural geometry isolated so a successful GLB load can disable every
  // generated body part (including rear calipers/wheels) in one operation.
  readonly proceduralRoot = new T.Group()
  readonly glbRoot = new T.Group()
  readonly bodyTilt = new T.Group()
  readonly roofGroup = new T.Group()
  readonly steerGroup = new T.Group()
  readonly frontPivots: [T.Group, T.Group] = [new T.Group(), new T.Group()]
  readonly wheelHubs: T.Group[] = []
  readonly paintMat: T.MeshPhysicalMaterial
  private readonly glbPaintMaterials: T.Material[] = []
  private readonly glbWheelNodes: { node: T.Object3D; front: boolean; baseX: number; baseY: number; baseZ: number }[] = []
  private glbWheelPivots: ReturnType<typeof rigWheels>['pivots'] = []
  readonly brakeMat: T.MeshBasicMaterial
  readonly reverseMat: T.MeshBasicMaterial
  readonly headMat: T.MeshBasicMaterial
  readonly headPoolMesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  readonly tailPoolMesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  readonly spec: VehicleSpec

  x: number
  y = .058
  z: number
  yaw: number
  vx = 0
  vz = 0
  speed = 0
  steer = 0
  wheelSpin = 0
  pitchAngle = 0
  rollAngle = 0
  rpm = .18
  gear = 1
  slip = 0
  braking = false
  reversing = false
  highBeam = false

  constructor(
    public readonly id: number,
    public readonly kind: VehicleKind,
    public color: number,
    pose: Pose,
    city: City,
    geo: SharedVehicleGeo,
    sharedMats: SharedFleetMaterials,
  ) {
    this.spec = specs[kind]
    this.x = pose[0]; this.z = pose[1]; this.yaw = pose[2]

    this.paintMat = city.palette.m.carPaint.clone()
    this.paintMat.color.set(color)

    this.headMat = new T.MeshBasicMaterial({ color: 0xf4f8ff })
    this.brakeMat = new T.MeshBasicMaterial({ color: 0x991114 })
    this.reverseMat = new T.MeshBasicMaterial({ color: 0x22262e })

    const headPoolMat = city.palette.m.halo.clone()
    headPoolMat.color.set(0xdbf0ff)
    headPoolMat.opacity = .36
    const tailPoolMat = city.palette.m.halo.clone()
    tailPoolMat.color.set(0xff1e18)
    tailPoolMat.opacity = .18

    city.onDispose(() => {
      this.paintMat.dispose()
      this.headMat.dispose(); this.brakeMat.dispose(); this.reverseMat.dispose()
      headPoolMat.dispose(); tailPoolMat.dispose()
    })

    this.proceduralRoot.name = `HBTV-${kind}-procedural-fallback`
    this.glbRoot.name = `HBTV-${kind}-glb-visual`
    this.group.add(this.proceduralRoot, this.glbRoot)
    this.proceduralRoot.add(this.bodyTilt)

    const chassis = new T.Mesh(geo.lower[kind], this.paintMat)
    chassis.castShadow = chassis.receiveShadow = true
    const aeroMesh = new T.Mesh(geo.aero[kind], sharedMats.darkMetal)
    aeroMesh.castShadow = aeroMesh.receiveShadow = true
    const chromeMesh = new T.Mesh(geo.chromeTrim[kind], sharedMats.chrome)
    const seatsMesh = new T.Mesh(geo.interior[kind], kind === 'cabrio' || kind === 'supercar' ? sharedMats.tanLeather : sharedMats.blackLeather)
    const screenMesh = new T.Mesh(geo.screens[kind], sharedMats.screenMat)
    const headsMesh = new T.Mesh(geo.heads[kind], this.headMat)
    const tailsMesh = new T.Mesh(geo.tails[kind], this.brakeMat)
    const revsMesh = new T.Mesh(geo.revs[kind], this.reverseMat)

    this.bodyTilt.add(chassis, aeroMesh, chromeMesh, seatsMesh, screenMesh, headsMesh, tailsMesh, revsMesh)

    const dashY = kind === 'suv' ? 1.02 : kind === 'hypercar' ? .72 : .76
    this.steerGroup.position.set(-.38, dashY + .17, -.37)
    this.steerGroup.rotation.x = -.35
    this.steerGroup.add(
      new T.Mesh(geo.steerWheel, sharedMats.darkMetal),
      new T.Mesh(geo.steerAccent, sharedMats.goldTrim),
    )
    this.bodyTilt.add(this.steerGroup)

    if (kind === 'cabrio') {
      this.bodyTilt.add(new T.Mesh(geo.windshieldFrame, sharedMats.darkMetal))
      this.roofGroup.add(new T.Mesh(geo.windshield, sharedMats.windshieldGlass))
      this.bodyTilt.add(this.roofGroup)
    } else {
      const cab = new T.Mesh(geo.cabin[kind], sharedMats.glass)
      const cap = new T.Mesh(geo.roofCap[kind], this.paintMat)
      cab.castShadow = cap.castShadow = true
      this.roofGroup.add(cab, cap)
      this.bodyTilt.add(this.roofGroup)
    }

    const wheelZ: [number, number] = [-1.42, 1.38]
    const wheelX = this.spec.width * .5 - .08
    const wheelScale = kind === 'suv' ? 1.13 : 1
    // Exact road contact: car.y (0.058) + pivotY = 0.055 + 0.355 * wheelScale => zero asphalt clipping!
    const pivotY = .352 * wheelScale

    for (let axle = 0; axle < 2; axle++) {
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const s = sideIdx === 0 ? -1 : 1
        const pivot = axle === 0 ? this.frontPivots[sideIdx] : new T.Group()
        pivot.position.set(s * wheelX, pivotY, wheelZ[axle])
        const cal = new T.Mesh(geo.caliper, sharedMats.caliperRed)
        cal.scale.setScalar(wheelScale)
        pivot.add(cal)
        // All generated wheel parts belong to the fallback root and disappear
        // together when the authored GLB becomes active.
        this.proceduralRoot.add(pivot)

        const hub = new T.Group()
        hub.scale.setScalar(wheelScale)
        const tireMesh = new T.Mesh(geo.tire, sharedMats.tire)
        tireMesh.castShadow = true
        const alloyMesh = new T.Mesh(geo.alloy, sharedMats.chrome)
        hub.add(tireMesh, alloyMesh)
        pivot.add(hub)
        this.wheelHubs.push(hub)
      }
    }

    const shadow = new T.Mesh(
      new T.PlaneGeometry(this.spec.width * 1.85, this.spec.length * 1.48).rotateX(-Math.PI / 2),
      city.palette.m.shade,
    )
    shadow.position.y = -.032
    this.headPoolMesh = new T.Mesh(geo.headPool, headPoolMat)
    this.headPoolMesh.position.y = .035
    this.tailPoolMesh = new T.Mesh(geo.tailPool, tailPoolMat)
    this.tailPoolMesh.position.y = .032
    this.group.add(shadow, this.headPoolMesh, this.tailPoolMesh)

    this.syncTransform()
    city.scene.add(this.group)
    void this.loadPremiumVisual(city)
  }

  private async loadPremiumVisual(city: City) {
    try {
      const gltf = await loadVehicleModel(this.kind)
      const model = cloneSkeleton(gltf.scene) as T.Group
      // SkeletonUtils clones the hierarchy but normally shares material instances.
      // Clone materials per vehicle so changing one parked car never recolours every
      // other instance of the same GLB.
      const materialClones = new Map<T.Material, T.Material>()
      const paintNames = new Set(vehiclePaintMaterialNames[this.kind].map(name => name.toLowerCase()))
      model.traverse(object => {
        if (!(object instanceof T.Mesh)) return
        const cloneMaterial = (source: T.Material): T.Material => {
          let cloned = materialClones.get(source)
          if (!cloned) {
            cloned = source.clone()
            materialClones.set(source, cloned)
          }
          const materialName = source.name.trim().toLowerCase()
          if (paintNames.has(materialName) && 'color' in cloned) {
            const paintMaterial = cloned as T.MeshStandardMaterial
            paintMaterial.color.set(this.color)
            if (!this.glbPaintMaterials.includes(paintMaterial)) this.glbPaintMaterials.push(paintMaterial)
          }
          return cloned
        }
        object.material = Array.isArray(object.material)
          ? object.material.map(cloneMaterial)
          : cloneMaterial(object.material)
      })
      // The vehicle simulation's nose points toward local -Z. The supplied GLBs
      // face local +Z, so rotate the asset 180 degrees before measuring/fitting it.
      
      const vehicleModelRotation: Record<VehicleKind, number> = {
        supercar: Math.PI,
        hypercar: Math.PI,
        cabrio: 0, // Corrected: Cabrio has opposite source orientation
        suv: Math.PI,
        sedan: Math.PI,
      }

      model.rotation.y = vehicleModelRotation[this.kind]

      // Only animate complete, independently pivoted wheel assemblies. Some source
      // GLBs merge tyres/rims into the body or expose only partial wheel groups; rotating
      // those meshes by name caused detached-looking wheels and double transforms.
      const wheelPivotNames: Record<VehicleKind, string[]> = {
        supercar: [], // source exports wheel surfaces as separate meshes, not reliable pivots
        hypercar: [], // source exposes only two grouped wheel assemblies; do not guess
        cabrio: [], // wheel meshes are unnamed in this asset
        suv: [], // all tyres are one combined mesh
        sedan: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'],
      }
      const expectedWheelNames = new Set(wheelPivotNames[this.kind].map(name => name.toLowerCase()))
      if (expectedWheelNames.size) {
        model.traverse(object => {
          if (!expectedWheelNames.has(object.name.trim().toLowerCase())) return
          const front = /wheel_f[lr]/i.test(object.name)
          this.glbWheelNodes.push({ node: object, front, baseX: object.rotation.x, baseY: object.rotation.y, baseZ: object.rotation.z })
        })
      }

      // The supercar GLB has a stray flat mesh that shrinks and off-centres the car.
      const stray: T.Object3D[] = []
      model.traverse(object => {
        if (object instanceof T.Mesh && (object.material as T.Material).name === 'diff_wheel.0') stray.push(object)
      })
      stray.forEach(object => object.removeFromParent())

      model.updateMatrixWorld(true)
      // Fit the authored GLB to the existing physics envelope while preserving proportions.
      const bounds = new T.Box3().setFromObject(model)
      const size = bounds.getSize(new T.Vector3())
      const center = bounds.getCenter(new T.Vector3())
      if (size.x < 0.01 || size.y < 0.01 || size.z < 0.01) {
        throw new Error(`Vehicle model ${this.kind} has invalid bounds: ${size.toArray().join(', ')}`)
      }
      // Mirrors widen the supercar and sedan bounds, so a width limit made them
      // too small for the driver. Size those two by length.
      const byLength = this.kind === 'supercar' || this.kind === 'sedan'
      const fit = byLength ? this.spec.length / size.z : Math.min(this.spec.width / size.x, this.spec.length / size.z)
      model.scale.setScalar(fit)
      model.position.set(-center.x * fit, -bounds.min.y * fit, -center.z * fit)
      model.traverse(object => {
        if (object instanceof T.Mesh) {
          object.castShadow = true
          object.receiveShadow = true
          // Preserve GLB materials and textures; do not apply the procedural paint tint.
        }
      })
      model.name = `HBTV-${this.kind}-GLB`
      model.userData.source = vehicleModelPaths[this.kind]
      // Switch visual representations atomically: no procedural body, roof,
      // steering wheel, wheel pivots or calipers remain visible with the GLB.
      this.proceduralRoot.visible = false
      const { rig, pivots } = rigWheels(this.kind, model)
      this.glbWheelPivots = pivots
      this.glbRoot.add(rig)
      console.info(`[Vehicle GLB] ${this.kind} loaded`, { url: vehicleModelPaths[this.kind], scale: fit })
    } catch (error) {
      // Keep the existing procedural car as a safe fallback, and surface the real error.
      console.error(`[Vehicle GLB] Keeping procedural ${this.kind} fallback`, error)
    }
  }

  setPaint(hex: number) {
    this.color = hex
    // Keep the procedural fallback in sync in case its GLB has not loaded yet.
    this.paintMat.color.set(hex)
    // Recolour only the authored exterior-paint materials on the active GLB.
    // Each car owns cloned materials, so parked cars can keep independent colours.
    for (const material of this.glbPaintMaterials) {
      if ('color' in material) (material as T.MeshStandardMaterial).color.set(hex)
    }
  }

  syncTransform(isPlayerCar = false) {
    this.group.position.set(this.x, this.y, this.z)
    this.group.rotation.y = -this.yaw
    this.bodyTilt.rotation.set(this.pitchAngle, 0, this.rollAngle, 'YXZ')
    this.glbRoot.rotation.set(this.pitchAngle, 0, this.rollAngle, 'YXZ')
    this.frontPivots[0].rotation.y = -this.steer
    this.frontPivots[1].rotation.y = -this.steer
    this.steerGroup.rotation.set(-.35, 0, -this.steer * 2.4, 'YXZ')
    for (const hub of this.wheelHubs) hub.rotation.x = -this.wheelSpin
    for (const wheel of this.glbWheelNodes) {
      wheel.node.rotation.set(wheel.baseX - this.wheelSpin, wheel.front ? wheel.baseY - this.steer : wheel.baseY, wheel.baseZ)
    }

    for (const wheel of this.glbWheelPivots) {
      wheel.spin.rotation.x = -this.wheelSpin
      wheel.steer.rotation.y = wheel.front ? -this.steer : 0
    }

    const brakeGlow = this.braking ? 5.4 : 1.4
    this.brakeMat.color.setRGB(brakeGlow, this.braking ? .18 : .06, this.braking ? .16 : .08)
    const revGlow = this.reversing ? 3.2 : .14
    this.reverseMat.color.setRGB(revGlow, revGlow, revGlow * 1.05)
    const beam = this.highBeam ? 5.6 : 2.7
    this.headMat.color.setRGB(beam * .94, beam * .97, beam)

    this.headPoolMesh.visible = isPlayerCar || this.highBeam
    this.headPoolMesh.scale.set(this.highBeam ? 1.35 : 1, 1, this.highBeam ? 1.75 : 1)
    this.headPoolMesh.material.opacity = this.highBeam ? .5 : .3
    this.tailPoolMesh.visible = isPlayerCar
    this.tailPoolMesh.material.opacity = this.braking ? .54 : .16
  }
}

export type TrafficVariant = 'sedan' | 'hatch' | 'suv' | 'van'

// Four distinct AI traffic body styles so the streets read like a real mixed urban fleet.
export function makeTrafficVariant(kind: TrafficVariant): { body: T.BufferGeometry; cabin: T.BufferGeometry; wheelR: number; wheelZ: [number, number]; wheelX: number; height: number } {
  if (kind === 'hatch') {
    return {
      body: loftCarBody([
        [-2.04, .58, .74, .80, .19, .27, .48, .51],
        [-1.84, .68, .86, .91, .17, .24, .60, .63],
        [-1.44, .75, .92, .97, .16, .22, .68, .71],
        [-1.20, .76, .90, .95, .16, .22, .72, .75],
        [-.62, .79, .95, 1.00, .15, .21, .79, .82],
        [-.20, .80, .96, 1.01, .15, .21, .81, .84],
        [.60, .81, .97, 1.02, .15, .21, .81, .86],
        [1.10, .81, .98, 1.03, .16, .22, .83, .90],
        [1.60, .80, .98, 1.03, .17, .23, .84, .94],
        [1.94, .76, .94, .99, .18, .25, .82, .92],
        [2.04, .66, .86, .91, .19, .27, .78, .86],
      ]),
      cabin: loftGreenhouse([
        [-.92, .88, .74, .82, .96],
        [-.26, .85, .68, .96, 1.30],
        [.62, .85, .66, .96, 1.32],
        [1.70, .84, .80, .84, 1.14],
      ]),
      wheelR: .325, wheelZ: [-1.28, 1.24], wheelX: .8, height: 1,
    }
  }
  if (kind === 'suv') {
    return {
      body: loftCarBody([
        [-2.35, .68, .86, .92, .32, .44, .78, .81],
        [-2.12, .78, .94, .99, .30, .42, .86, .89],
        [-1.76, .86, 1.01, 1.06, .29, .41, .92, .95],
        [-1.40, .87, 1.00, 1.05, .29, .41, .96, .99],
        [-.80, .89, 1.02, 1.07, .28, .40, 1.00, 1.03],
        [-.34, .90, 1.03, 1.08, .28, .40, 1.02, 1.05],
        [.40, .91, 1.04, 1.09, .28, .40, 1.02, 1.05],
        [.90, .91, 1.04, 1.09, .28, .40, 1.03, 1.06],
        [1.50, .91, 1.04, 1.09, .29, .41, 1.03, 1.06],
        [2.00, .88, 1.01, 1.06, .30, .42, 1.00, 1.03],
        [2.35, .78, .94, .99, .32, .44, .92, .95],
      ]),
      cabin: loftGreenhouse([
        [-1.06, .94, .84, 1.02, 1.20],
        [-.40, .91, .76, 1.20, 1.56],
        [1.42, .91, .76, 1.20, 1.55],
        [2.10, .92, .80, 1.02, 1.16],
      ]),
      wheelR: .36, wheelZ: [-1.38, 1.34], wheelX: .88, height: 1.08,
    }
  }
  if (kind === 'van') {
    return {
      body: loftCarBody([
        [-2.50, .70, .88, .94, .32, .44, .82, .85],
        [-2.20, .82, .98, 1.04, .30, .42, .88, .91],
        [-1.80, .90, 1.05, 1.11, .29, .41, .94, .97],
        [-1.44, .91, 1.04, 1.10, .29, .41, .98, 1.01],
        [-1.00, .93, 1.06, 1.12, .28, .40, 1.02, 1.05],
        [-.40, .94, 1.08, 1.14, .28, .40, 1.06, 1.09],
        [.40, .94, 1.08, 1.14, .28, .40, 1.08, 1.11],
        [1.20, .94, 1.08, 1.14, .28, .40, 1.10, 1.13],
        [2.00, .94, 1.08, 1.14, .28, .40, 1.10, 1.13],
        [2.50, .82, .98, 1.04, .30, .42, 1.04, 1.07],
      ]),
      cabin: loftGreenhouse([
        [-1.10, .96, .86, 1.06, 1.22],
        [-.30, .94, .82, 1.22, 1.72],
        [1.20, .94, .82, 1.22, 1.74],
        [2.50, .94, .86, 1.10, 1.16],
      ]),
      wheelR: .36, wheelZ: [-1.5, 1.5], wheelX: .86, height: 1,
    }
  }
  return {
    body: loftCarBody([
      [-2.28, .60, .76, .82, .19, .27, .46, .49],
      [-2.02, .70, .88, .93, .17, .24, .58, .61],
      [-1.68, .77, .94, .99, .16, .22, .66, .69],
      [-1.36, .78, .92, .97, .16, .22, .71, .74],
      [-.72, .81, .96, 1.01, .15, .21, .78, .81],
      [-.30, .82, .96, 1.01, .15, .21, .80, .83],
      [.50, .83, .97, 1.02, .15, .21, .81, .84],
      [1.00, .83, .97, 1.02, .16, .22, .83, .86],
      [1.50, .82, .96, 1.01, .17, .23, .84, .87],
      [1.94, .77, .91, .96, .18, .25, .81, .84],
      [2.28, .68, .84, .89, .19, .27, .74, .77],
    ]),
    cabin: loftGreenhouse([
      [-.98, .90, .76, .84, .98],
      [-.28, .86, .70, .98, 1.30],
      [.62, .86, .70, .98, 1.31],
      [1.62, .88, .74, .86, 1.00],
    ]),
    wheelR: .33, wheelZ: [-1.3, 1.32], wheelX: .8, height: 1,
  }
}

const initialParkedCars: { kind: VehicleKind; color: number; pose: Pose }[] = [
  // 01 Central District (Gold GT Apex, Cyan Riviera Cabrio & Executive SUV)
  { kind: 'supercar', color: 0xe6a83a, pose: [-11.5, 130.5, .36] },
  { kind: 'cabrio', color: 0x18c4eb, pose: [11.5, 130.5, -.36] },
  { kind: 'suv', color: 0x161b24, pose: [-137, 24, 0] },
  // 02 Sports District (Crimson Valkyrie Hyperion & Pearl Sport GT)
  { kind: 'hypercar', color: 0xd91e2a, pose: [234, -152, .32] },
  { kind: 'sedan', color: 0xebeef4, pose: [389, -247, 1.57] },
  // 03 Hospitality District
  { kind: 'cabrio', color: 0xff6b57, pose: [314, 58, .18] },
  { kind: 'suv', color: 0xdcc49a, pose: [428, 76, -.35] },
  // 04 Leisure & Lifestyle District (Marina Coral Cabrio & Nightlife Ultraviolet Hypercar)
  { kind: 'cabrio', color: 0xff5a76, pose: [106, 289, 1.52] },
  { kind: 'hypercar', color: 0x9b30ff, pose: [371, 316, 1.57] },
  // 05 Talent District
  { kind: 'suv', color: 0x5c6b7a, pose: [-81, 332, -.28] },
  { kind: 'cabrio', color: 0x169c6c, pose: [-348, 359, 1.57] },
  // 06 Entertainment District
  { kind: 'supercar', color: 0x1b68e8, pose: [-321, 86, -.32] },
  { kind: 'sedan', color: 0x9fb0c4, pose: [-265, -16, .18] },
  // 07 Media District
  { kind: 'suv', color: 0x22599e, pose: [-298, -216, 1.57] },
]

export class VehicleFleet {
  readonly cars: DrivableCar[] = []
  private geo: SharedVehicleGeo
  private skids: MobileBatch
  private smoke: MobileBatch
  private skidRing: { x: number; z: number; yaw: number; life: number }[] = []
  private smokePuffs: { x: number; y: number; z: number; age: number }[] = []
  private skidCursor = 0

  constructor(private city: City) {
    this.geo = buildSharedGeometries()
    this.skids = new MobileBatch(city, 220, 'shade', new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2))
    this.smoke = new MobileBatch(city, 72, 'halo', new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2))

    const darkMetal = city.palette.m.metal.clone(); darkMetal.color.set(0x161c26)
    const chrome = city.palette.m.metal.clone(); chrome.color.set(0xe2e8f0)
    const caliperRed = new T.MeshStandardMaterial({ color: 0xd92027, roughness: .32, metalness: .55 })
    const goldTrim = city.palette.m.metal.clone(); goldTrim.color.set(0xe8b458)
    const dashTex = createDashClusterTexture()
    const screenMat = new T.MeshBasicMaterial({ map: dashTex })
    const tire = city.palette.m.rubber.clone(); tire.color.set(0x15181f)
    const glass = city.palette.m.glass.clone(); glass.color.set(0x0f1d2c)
    const windshieldGlass = city.palette.m.glass.clone()
    windshieldGlass.color.set(0x6e9bc2)
    windshieldGlass.transparent = true
    windshieldGlass.opacity = .32
    const tanLeather = new T.MeshStandardMaterial({ color: 0xc28758, roughness: .48 })
    const blackLeather = new T.MeshStandardMaterial({ color: 0x1c2029, roughness: .48 })
    const sharedMats: SharedFleetMaterials = {
      darkMetal, chrome, caliperRed, goldTrim, screenMat, tire, glass, windshieldGlass, tanLeather, blackLeather,
    }

    initialParkedCars.forEach((entry, idx) => {
      const [fx, fz] = city.map.free(entry.pose[0], entry.pose[1])
      this.cars.push(new DrivableCar(idx, entry.kind, entry.color, [fx, fz, entry.pose[2]], city, this.geo, sharedMats))
    })

    city.onDispose(() => {
      this.geo.disposables.forEach(g => g.dispose())
      dashTex.dispose(); screenMat.dispose()
      darkMetal.dispose(); chrome.dispose(); caliperRed.dispose(); goldTrim.dispose()
      tire.dispose(); glass.dispose(); windshieldGlass.dispose()
      tanLeather.dispose(); blackLeather.dispose()
    })
  }

  nearest(x: number, z: number, maxDist = 5.6): DrivableCar | undefined {
    let found: DrivableCar | undefined
    let best = maxDist
    for (const car of this.cars) {
      const d = Math.hypot(car.x - x, car.z - z)
      if (d < best) { best = d; found = car }
    }
    return found
  }

  summonNear(px: number, pz: number, pyaw: number): DrivableCar {
    const near = this.nearest(px, pz, 9)
    if (near) return near
    const car = this.cars[0]
    const targetX = px + Math.sin(pyaw) * 3.8
    const targetZ = pz - Math.cos(pyaw) * 3.8
    const [fx, fz] = this.carBlocked(targetX, targetZ, pyaw) ? this.freeCarSpot(px, pz) : [targetX, targetZ]
    car.x = fx; car.z = fz; car.yaw = pyaw
    car.vx = car.vz = car.speed = car.steer = car.slip = 0
    car.syncTransform(true)
    return car
  }

  // Swap current driven car seamlessly with the next distinct vehicle class!
  swapModel(current: DrivableCar): DrivableCar {
    const order: VehicleKind[] = ['supercar', 'hypercar', 'cabrio', 'suv', 'sedan']
    const nextKind = order[(order.indexOf(current.kind) + 1) % order.length]
    const nextCar = this.cars.find(c => c.kind === nextKind) ?? this.cars[(current.id + 1) % this.cars.length]
    if (nextCar === current) return current

    const { x, z, yaw, vx, vz, speed, steer, highBeam } = current
    // Park previous car cleanly at nextCar's former spot
    current.x = nextCar.x; current.z = nextCar.z; current.yaw = nextCar.yaw
    current.vx = current.vz = current.speed = current.steer = current.slip = 0
    current.roofGroup.visible = true
    current.headPoolMesh.visible = current.tailPoolMesh.visible = false
    current.syncTransform(false)

    // Place new vehicle right under the driver preserving momentum!
    nextCar.x = x; nextCar.z = z; nextCar.yaw = yaw
    nextCar.vx = vx; nextCar.vz = vz; nextCar.speed = speed
    nextCar.steer = steer; nextCar.highBeam = highBeam
    nextCar.syncTransform(true)
    return nextCar
  }

  private carBlocked(x: number, z: number, yaw: number) {
    if (Math.abs(x) > envelope.halfWidth - 4.5 || z < -envelope.halfDepth + 4.5) return true
    if (z > shore(x) - 3.2 && !piers.some(p => Math.abs(x - p.x) < 1.1 && z < p.start + p.length - 2)) return true
    const sin = Math.sin(yaw), cos = Math.cos(yaw)
    for (const dz of [-1.85, 0, 1.85]) {
      const cx = x + sin * dz, cz = z - cos * dz
      if (this.city.map.solid(cx, cz, .28, .86, 1.4)) return true
    }
    return false
  }

  freeCarSpot(x: number, z: number): [number, number] {
    if (!this.carBlocked(x, z, 0)) return [x, z]
    for (let r = 2; r < 90; r += 2) {
      for (let a = 0; a < Math.PI * 2; a += .4) {
        const tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r
        if (!this.carBlocked(tx, tz, 0)) return [tx, tz]
      }
    }
    return [0, 136]
  }

  drive(
    car: DrivableCar,
    dt: number,
    throttleInput: number,
    steerInput: number,
    handbrake: boolean,
    boost: boolean,
    cockpitView: boolean,
  ) {
    const s = car.spec
    const sin = Math.sin(car.yaw), cos = Math.cos(car.yaw)
    const fwdX = sin, fwdZ = -cos
    const rightX = cos, rightZ = sin

    const forwardSpeed = car.vx * fwdX + car.vz * fwdZ
    const lateralSpeed = car.vx * rightX + car.vz * rightZ

    let accelForce = 0
    car.braking = false
    car.reversing = false

    const topSpeed = s.maxSpeed * (boost ? 1.24 : 1)
    const boostAccel = s.accel * (boost ? 1.32 : 1)

    if (handbrake) {
      car.braking = true
      const brakeSign = Math.sign(forwardSpeed)
      accelForce = throttleInput > .1
        ? -brakeSign * s.brakeDecel * .16
        : -brakeSign * s.brakeDecel * .64
    } else if (throttleInput > .05) {
      if (forwardSpeed < -1.2) {
        car.braking = true
        accelForce = s.brakeDecel * throttleInput
      } else {
        const ratio = clamp(forwardSpeed / topSpeed, 0, 1)
        accelForce = boostAccel * throttleInput * (1 - ratio * ratio * .85)
      }
    } else if (throttleInput < -.05) {
      if (forwardSpeed > 1.4) {
        car.braking = true
        accelForce = s.brakeDecel * throttleInput
      } else {
        car.reversing = true
        const revRatio = clamp(-forwardSpeed / s.reverseMax, 0, 1)
        accelForce = s.accel * .68 * throttleInput * (1 - revRatio * revRatio)
      }
    }

    const drag = -forwardSpeed * (.42 + Math.abs(forwardSpeed) * .011)
    let nextFwd = forwardSpeed + (accelForce + drag) * dt
    if (!handbrake && Math.abs(throttleInput) < .05 && Math.abs(nextFwd) < .28) nextFwd = 0
    nextFwd = clamp(nextFwd, -s.reverseMax, topSpeed)

    const speedNorm = clamp(Math.abs(nextFwd) / s.maxSpeed, 0, 1)
    const maxSteer = .54 - speedNorm * .28
    const targetSteer = clamp(steerInput, -1, 1) * maxSteer
    car.steer = T.MathUtils.damp(car.steer, targetSteer, 11, dt)

    const turnFactor = clamp(Math.abs(nextFwd) / 2.6, 0, 1) * (1 - speedNorm * .32)
    const dirSign = nextFwd >= -.1 ? 1 : -1
    const angularVel = car.steer * s.turnRate * turnFactor * dirSign * (handbrake ? 1.28 : 1)
    car.yaw = wrap(car.yaw + angularVel * dt)

    const gripRate = handbrake ? s.driftGrip : s.grip
    const nextLat = lateralSpeed * Math.exp(-gripRate * dt)

    const nSin = Math.sin(car.yaw), nCos = Math.cos(car.yaw)
    car.vx = nSin * nextFwd + nCos * nextLat
    car.vz = -nCos * nextFwd + nSin * nextLat

    const totalMove = Math.hypot(car.vx, car.vz) * dt
    const steps = Math.max(1, Math.ceil(totalMove / .45))
    const stepDt = dt / steps
    for (let i = 0; i < steps; i++) {
      const nx = car.x + car.vx * stepDt
      const nz = car.z + car.vz * stepDt
      if (!this.carBlocked(nx, nz, car.yaw)) {
        car.x = nx; car.z = nz
      } else if (!this.carBlocked(nx, car.z, car.yaw)) {
        car.x = nx; car.vz *= -.22; car.vx *= .78
      } else if (!this.carBlocked(car.x, nz, car.yaw)) {
        car.z = nz; car.vx *= -.22; car.vz *= .78
      } else {
        car.vx *= -.28; car.vz *= -.28
        break
      }
    }

    for (const other of this.cars) {
      if (other === car) continue
      const dx = car.x - other.x, dz = car.z - other.z
      const dist = Math.hypot(dx, dz)
      if (dist > .01 && dist < 3.1) {
        const push = (3.1 - dist) * .5
        const ux = dx / dist, uz = dz / dist
        if (!this.carBlocked(car.x + ux * push, car.z + uz * push, car.yaw)) {
          car.x += ux * push; car.z += uz * push
        }
        car.vx += ux * 2.5; car.vz += uz * 2.5
      }
    }

    car.speed = car.vx * nSin - car.vz * nCos
    car.wheelSpin += (car.speed * dt) / .355
    car.slip = clamp(Math.abs(nextLat) / 5.5 + (handbrake && Math.abs(car.speed) > 4.5 ? .55 : 0), 0, 1)

    const absKmh = Math.abs(car.speed) * 3.6
    if (car.reversing && car.speed < -.4) {
      car.gear = -1
      car.rpm = clamp(.28 + Math.abs(car.speed) / s.reverseMax * .68, .2, .96)
    } else if (absKmh < 1.5 && Math.abs(throttleInput) < .05) {
      car.gear = 0
      car.rpm = T.MathUtils.damp(car.rpm, .18, 6, dt)
    } else {
      const thresholds = [0, 26, 52, 82, 112, 138, 190]
      let g = 1
      while (g < 6 && absKmh > thresholds[g]) g++
      car.gear = g
      const low = thresholds[g - 1] * .72, high = thresholds[g]
      const gearRpm = .28 + clamp((absKmh - low) / Math.max(12, high - low), 0, 1) * .68
      car.rpm = T.MathUtils.damp(car.rpm, clamp(gearRpm + Math.max(0, throttleInput) * .08, .2, .99), 10, dt)
    }

    const targetPitch = clamp(-accelForce * .0024, -.045, .048)
    const latG = angularVel * car.speed
    const targetRoll = clamp(latG * .0032, -.068, .068)
    car.pitchAngle = T.MathUtils.damp(car.pitchAngle, targetPitch, 9, dt)
    car.rollAngle = T.MathUtils.damp(car.rollAngle, targetRoll, 9, dt)

    car.roofGroup.visible = !cockpitView
    car.syncTransform(true)

    if (car.slip > .34 && Math.abs(car.speed) > 3.2) {
      for (const side of [-.84, .84]) {
        const rx = car.x + nCos * side - nSin * 1.38
        const rz = car.z + nSin * side + nCos * 1.38
        this.skidRing[this.skidCursor % 210] = { x: rx, z: rz, yaw: -car.yaw, life: 14 }
        this.skidCursor++
        if (Math.random() < .55 && this.smokePuffs.length < 68) {
          this.smokePuffs.push({ x: rx + (Math.random() - .5) * .25, y: .18, z: rz + (Math.random() - .5) * .25, age: 0 })
        }
      }
    }
  }

  updateEffects(dt: number, activeCar?: DrivableCar, cockpitView = false) {
    for (const car of this.cars) {
      if (car !== activeCar) {
        car.roofGroup.visible = true
        car.headPoolMesh.visible = false
        car.tailPoolMesh.visible = false
        if (Math.abs(car.vx) + Math.abs(car.vz) > .02) {
          car.vx *= Math.exp(-5 * dt)
          car.vz *= Math.exp(-5 * dt)
          const nx = car.x + car.vx * dt, nz = car.z + car.vz * dt
          if (!this.carBlocked(nx, nz, car.yaw)) { car.x = nx; car.z = nz }
          car.pitchAngle = T.MathUtils.damp(car.pitchAngle, 0, 8, dt)
          car.rollAngle = T.MathUtils.damp(car.rollAngle, 0, 8, dt)
          car.braking = false; car.reversing = false
          car.syncTransform(false)
        }
      } else {
        car.roofGroup.visible = !cockpitView
      }
    }

    for (const mark of this.skidRing) {
      if (!mark || mark.life <= 0) continue
      mark.life -= dt
      this.skids.origin(mark.x, .088, mark.z, mark.yaw)
      this.skids.add(0, 0, 0, .28, 1, .75, 0x0a0c10)
    }
    this.skids.flush()

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i]
      p.age += dt
      p.y += dt * .85
      if (p.age > .95) { this.smokePuffs.splice(i, 1); continue }
      const s = .35 + p.age * 1.45
      this.smoke.origin(p.x, p.y, p.z, 0)
      this.smoke.add(0, 0, 0, s, s * .72, s, 0xcfd6e0)
    }
    this.smoke.flush()
  }
}
