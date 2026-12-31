import { customFor, overlay } from './signs'
import * as T from 'three/webgpu'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Palette, type Finish, type UVRect } from './materials'
import { seeded, TAU, type Point } from './plan'
import { offset, SpatialIndex } from './spatial'

export type V = [number, number, number]
export const golden = 0xe8ad53, champagne = 0xffcf80, ink = 0x162131, porcelain = 0xe8e7e2
export const silver = 0xb9c7d2, cyan = 0x72deff, warm = 0xffc77d
export const xyz = ([x, z]: Point, y: number): V => [x, y, z]
export const ellipse = (x: number, z: number, a: number, b: number, n = 48, yaw = 0) =>
  Array.from({ length: n }, (_, i) => offset(x, z, a * Math.cos(i / n * TAU), b * Math.sin(i / n * TAU), yaw))

export function footprint(x: number, z: number, w: number, d: number, r = 0, yaw = 0, n = 4) {
  if (r < 0) return ellipse(x, z, w / 2, d / 2, Math.max(32, n * 4), yaw)
  r = Math.min(w / 2, d / 2, r)
  const points: Point[] = []
  for (let i = 0; i < 4; i++) {
    const cx = (i === 0 || i === 3 ? 1 : -1) * (w / 2 - r)
    const cz = (i < 2 ? 1 : -1) * (d / 2 - r)
    for (let j = 0; j <= (r ? n : 0); j++) {
      const a = (i + j / n) * Math.PI / 2
      points.push(offset(x, z, cx + r * Math.cos(a), cz + r * Math.sin(a), yaw))
    }
  }
  return points
}

type Shape = 'box' | 'column' | 'orb' | 'leaf' | 'plane' | 'cone'
type Placement = { matrix: T.Matrix4; color: number }
const unitY = new T.Vector3(0, 1, 0)
const uvFull: UVRect = [0, 0, 1, 1]
const tint = new T.Color()

// Surfaces with arbitrary UVs are combined per material. Repeated solids use instances.
class Surface {
  vertices: number[] = []
  uv: number[] = []
  indices: number[] = []
  colors: number[] = []
  face(points: V[], color: number, uv: number[]) {
    tint.set(color)
    const k = this.vertices.length / 3
    for (const v of points) {
      this.vertices.push(...v); this.colors.push(tint.r, tint.g, tint.b)
    }
    this.uv.push(...uv)
    this.indices.push(k, k + 1, k + 2)
    if (points.length === 4) this.indices.push(k, k + 2, k + 3)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
}

function createCanopyGeometry() {
  const raw = new T.IcosahedronGeometry(1, 2)
  const geo = mergeVertices(raw, 1e-4)
  raw.dispose()
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const lobe = 1
      + .16 * Math.sin(x * 4.3 + y * 3.1)
      + .13 * Math.cos(z * 4.7 - y * 2.6)
      + .08 * Math.sin((x + z) * 6.4)
    const flatBottom = y < -.2 ? .82 : 1
    pos.setXYZ(i, x * lobe, y * lobe * flatBottom, z * lobe)
  }
  geo.computeVertexNormals()
  return geo
}

export class City {
  readonly scene = new T.Scene()
  readonly map = new SpatialIndex()
  readonly palette = new Palette()
  readonly random = seeded(2412)
  private shapes: Record<Shape, T.BufferGeometry> = {
    box: new T.BoxGeometry(), column: new T.CylinderGeometry(1, 1, 1, 20),
    orb: new T.SphereGeometry(1, 20, 14), leaf: createCanopyGeometry(),
    plane: new T.PlaneGeometry().rotateX(-Math.PI / 2), cone: new T.ConeGeometry(1, 1, 18),
  }
  private instances = new Map<string, { shape: Shape; kind: Finish; items: Placement[]; tile: string }>()
  private surfaces = new Map<string, { kind: Finish; data: Surface; tile: string }>()
  private materials = new Map<Finish, T.Material>()
  private detail = false
  private distant = false
  private tiles = new Map<string, T.Group>()
  private lod: { group: T.Group; bounds: T.Box3; near: boolean }[] = []
  private cleanups: (() => void)[] = []
  private player = new T.Vector3()
  count = 0

  private tile(x: number, z: number, heavy: boolean) {
    if (this.distant) return 'backdrop'
    if (this.detail) return `n${Math.floor(x / 150)}:${Math.floor(z / 150)}`
    return heavy ? `b${Math.round(x / 350)}:${Math.round(z / 350)}` : ''
  }

  near(create: () => void) {
    const old = this.detail
    this.detail = true
    create()
    this.detail = old
  }

  background(create: () => void) {
    this.distant = true
    create()
    this.distant = false
  }

  private put(shape: Shape, kind: Finish, pos: V, size: V, color: number, rotation: number | T.Quaternion = 0) {
    const tile = this.tile(pos[0], pos[2], shape === 'leaf' || shape === 'column' || kind === 'foliage' || kind === 'bark' || (shape === 'box' && (kind === 'stone' || kind === 'metal')))
    const id = `${kind}-${shape}-${tile}`
    if (!this.instances.has(id)) this.instances.set(id, { shape, kind, items: [], tile })
    const q = typeof rotation === 'number' ? new T.Quaternion().setFromAxisAngle(unitY, rotation) : rotation
    const matrix = new T.Matrix4().compose(new T.Vector3(...pos), q, new T.Vector3(...size))
    this.instances.get(id)!.items.push({ matrix, color })
    this.count++
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, k: Finish = 'stone', yaw = 0) {
    this.put('box', k, [x, y, z], [w, h, d], color, yaw)
  }

  column(x: number, y: number, z: number, r: number, h: number, color: number, k: Finish = 'stone', rz = r, yaw = 0) {
    this.put('column', k, [x, y, z], [r, h, rz], color, yaw)
  }

  cone(x: number, y: number, z: number, r: number, h: number, color: number, k: Finish = 'stone') {
    this.put('cone', k, [x, y, z], [r, h, r], color)
  }

  orb(x: number, y: number, z: number, w: number, h: number, d: number, color: number, k: Finish = 'stone', leaf = false, yaw = 0) {
    const finish: Finish = leaf && k === 'stone' ? 'foliage' : k
    this.put(leaf ? 'leaf' : 'orb', finish, [x, y, z], [w, h, d], color, yaw)
  }

  flat(x: number, y: number, z: number, w: number, d: number, color: number, k: Finish = 'stone', yaw = 0) {
    this.put('plane', k, [x, y, z], [w, 1, d], color, yaw)
  }

  beam(a: V, b: V, width: number, depth: number, color: number, k: Finish = 'stone') {
    const v = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const length = v.length()
    if (length < .0001) return
    const rot = new T.Quaternion().setFromUnitVectors(unitY, v.normalize())
    this.put('box', k, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [width, length, depth], color, rot)
  }

  private surface(kind: Finish, v: V) {
    const tile = this.tile(v[0], v[2], kind === 'stone' || kind === 'metal' || kind === 'office' || kind === 'foliage'), id = kind + tile
    if (!this.surfaces.has(id)) this.surfaces.set(id, { kind, data: new Surface(), tile })
    return this.surfaces.get(id)!.data
  }

  quad(a: V, b: V, c: V, d: V, color: number, k: Finish = 'stone', rect = uvFull) {
    const [l, t, r, u] = rect
    this.surface(k, a).face([a, b, c, d], color, [l, t, r, t, r, u, l, u])
  }

  face(points: V[], color: number, k: Finish = 'stone', repeat = 8) {
    this.surface(k, points[0]).face(points, color, points.flatMap(p => [p[0] / repeat, -p[2] / repeat]))
  }

  // Join two clockwise loops. The UV distance follows the facade, including corners.
  skin(bottom: Point[], top: Point[], y1: number, y2: number, color: number, k: Finish = 'stone', meters = 25.6, floors?: number) {
    const band = y2 > y1 && (k === 'light' || (k === 'metal' && y2 - y1 < .35))
    if (band) {
      const grow = (loop: Point[]) => {
        const cx = loop.reduce((s, p) => s + p[0], 0) / loop.length, cz = loop.reduce((s, p) => s + p[1], 0) / loop.length
        return loop.map(([x, z]): Point => { const l = Math.hypot(x - cx, z - cz) || 1; return [x + (x - cx) / l * .09, z + (z - cz) / l * .09] })
      }
      bottom = grow(bottom); top = grow(top); y2 += .012
    }
    let u = 0
    const v = floors ? floors / (k === 'shop' ? 4 : 8) : (y2 - y1) / (k === 'shop' ? 19 : 30.4)
    for (let i = 0; i < bottom.length; i++) {
      const j = (i + 1) % bottom.length
      const d = Math.hypot(bottom[i][0] - bottom[j][0], bottom[i][1] - bottom[j][1]) / meters
      if (d < .000001) continue
      this.surface(k, xyz(bottom[i], y1)).face([xyz(bottom[i], y1), xyz(top[i], y2), xyz(top[j], y2), xyz(bottom[j], y1)], color, [u, 0, u, v, u + d, v, u + d, 0])
      u += d
    }
  }

  cap(points: Point[], y: number, color: number, k: Finish = 'stone') {
    for (let i = 2; i < points.length; i++) this.face([xyz(points[0], y), xyz(points[i], y), xyz(points[i - 1], y)], color, k)
  }

  slab(points: Point[], bottom: number, top: number, color: number, k: Finish = 'stone') {
    this.skin(points, points, bottom, top, color, k)
    this.cap(points, top, color, k)
    this.count++
  }

  ring(x: number, y: number, z: number, a: number, b: number, width: number, color: number, k: Finish = 'stone', n = 48) {
    this.skin(ellipse(x, z, a, b, n), ellipse(x, z, a - width, b - width, n), y, y, color, k)
  }

  plaque(text: string, x: number, y: number, z: number, w: number, h: number, color = 0xffffff, yaw = 0, photo?: UVRect) {
    const custom = text && !photo ? customFor(text, x, z).sign : undefined
    if (custom) {
      const [px, pz] = offset(x, z, 0, .08, yaw)
      overlay(this, custom, px, y, pz, w, h, yaw, 'contain')
    }
    const left = offset(x, z, -w / 2, 0, yaw), right = offset(x, z, w / 2, 0, yaw)
    this.quad(xyz(left, y - h / 2), xyz(right, y - h / 2), xyz(right, y + h / 2), xyz(left, y + h / 2), color,
      photo ? 'photo' : 'sign', photo ?? this.palette.sign(text))
  }

  private mount(mesh: T.Mesh, tile: string, kind: Finish) {
    mesh.castShadow = (!tile || tile.startsWith('b') && tile !== 'backdrop') && !['halo', 'shade', 'sign', 'light', 'pavement', 'road', 'grass', 'pool'].includes(kind)
    mesh.receiveShadow = !(mesh.material instanceof T.MeshBasicMaterial)
    if (tile) {
      if (!this.tiles.has(tile)) {
        const group = new T.Group()
        this.tiles.set(tile, group); this.scene.add(group)
      }
      this.tiles.get(tile)!.add(mesh)
    } else this.scene.add(mesh)
  }

  bake() {
    for (const { shape, kind, items, tile } of this.instances.values()) {
      const mesh = new T.InstancedMesh(this.shapes[shape], this.palette.m[kind], items.length)
      items.forEach((item, i) => { mesh.setMatrixAt(i, item.matrix); mesh.setColorAt(i, tint.set(item.color)) })
      mesh.computeBoundingSphere()
      this.mount(mesh, tile, kind)
    }
    for (const { kind, data, tile } of this.surfaces.values()) {
      if (!this.materials.has(kind)) {
        const mat = this.palette.m[kind].clone()
        mat.vertexColors = true
        this.materials.set(kind, mat)
      }
      this.mount(new T.Mesh(data.geometry(), this.materials.get(kind)), tile, kind)
    }
    for (const [id, group] of this.tiles) {
      if (id !== 'backdrop') this.lod.push({ group, bounds: new T.Box3().setFromObject(group), near: id.startsWith('n') })
    }
    this.instances.clear(); this.surfaces.clear()
  }

  lighting(night: number) {
    this.palette.illuminate(night)
    for (const [name, m] of this.materials) {
      const source = this.palette.m[name]
      if ('emissiveIntensity' in m && 'emissiveIntensity' in source) m.emissiveIntensity = source.emissiveIntensity
      if (m instanceof T.MeshBasicMaterial) m.color.copy(source.color)
    }
  }

  detailAt(x: number, y: number, z: number, distance: number) {
    this.player.set(x, y, z)
    for (const { group, bounds, near } of this.lod) {
      group.visible = near ? bounds.distanceToPoint(this.player) < distance : y > 80 || distance > 100 || bounds.distanceToPoint(this.player) < 465
    }
  }

  onDispose(clean: () => void) { this.cleanups.push(clean) }

  dispose() {
    for (const clean of this.cleanups) clean()
    const geometries = new Set<T.BufferGeometry>(), mats = new Set<T.Material>()
    this.scene.traverse(o => {
      if (o instanceof T.Mesh) {
        geometries.add(o.geometry)
        if (Array.isArray(o.material)) o.material.forEach(m => mats.add(m))
        else mats.add(o.material)
        if (o instanceof T.InstancedMesh) o.dispose()
      }
    })
    geometries.forEach(g => g.dispose()); mats.forEach(m => m.dispose())
    this.palette.dispose(); this.scene.clear()
  }
}