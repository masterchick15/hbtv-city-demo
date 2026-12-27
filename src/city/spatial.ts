import { envelope, piers, shore, type Point } from './plan'

export type ActionType = 'door' | 'private' | 'museum' | 'football' | 'tower' | 'hotel' | 'stadium' | 'bridge'
export type Entrance = { x: number; z: number; title: string; type: ActionType; text?: string }
export type Obstacle = {
  x: number; z: number; w: number; d: number; c: number; s: number;
  radius: number; base: number; top: number
}

const cell = 24
const cellKey = (x: number, z: number) => Math.floor(x / cell) * 256 + Math.floor(z / cell)

export const offset = (x: number, z: number, dx: number, dz: number, yaw = 0): Point => [
  x + Math.cos(yaw) * dx + Math.sin(yaw) * dz,
  z - Math.sin(yaw) * dx + Math.cos(yaw) * dz,
]

export function hit(ob: Obstacle, x: number, z: number, margin: number) {
  const ax = Math.abs(ob.c * (x - ob.x) - ob.s * (z - ob.z))
  const az = Math.abs(ob.s * (x - ob.x) + ob.c * (z - ob.z))
  if (ax >= ob.w + margin || az >= ob.d + margin) return false
  if (ob.radius < 0) return (ax / (ob.w + margin)) ** 2 + (az / (ob.d + margin)) ** 2 < 1
  if (ob.radius === 0) return true
  return Math.hypot(Math.max(ax - ob.w + ob.radius, 0), Math.max(az - ob.d + ob.radius, 0)) < ob.radius + margin
}

export class SpatialIndex {
  cells = new Map<number, Obstacle[]>()
  obstacles: Obstacle[] = []
  entrances: Entrance[] = []

  block(x: number, z: number, w: number, d: number, height: number, yaw = 0, radius = 0, base = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw)
    const ob = { x, z, w: w / 2, d: d / 2, c, s, radius, base, top: base + height }
    const a = (Math.abs(c * w) + Math.abs(s * d)) * .5 + 3
    const b = (Math.abs(s * w) + Math.abs(c * d)) * .5 + 3
    this.obstacles.push(ob)
    for (let i = Math.floor((x - a) / cell); i <= Math.floor((x + a) / cell); i++) {
      for (let j = Math.floor((z - b) / cell); j <= Math.floor((z + b) / cell); j++) {
        const k = i * 256 + j
        if (!this.cells.has(k)) this.cells.set(k, [])
        this.cells.get(k)!.push(ob)
      }
    }
  }

  solid(x: number, z: number, y: number, margin = .44, h = 1.7) {
    if (Math.abs(x) > envelope.halfWidth - 3 || z < -envelope.halfDepth + 3) return true
    if (z > shore(x) - 1.2 && !piers.some(p => Math.abs(x - p.x) < 1.45 && z < p.start + p.length - .7)) return true
    const local = this.cells.get(cellKey(x, z))
    if (local) for (const ob of local) {
      if (ob.top > y && ob.base < y + h && hit(ob, x, z, margin)) return true
    }
    return false
  }

  entrance(x: number, z: number, title: string, type: ActionType = 'door', text?: string) {
    this.entrances.push({ x, z, title, type, text })
  }

  nearby(x: number, z: number, within = 6) {
    let result: Entrance | undefined
    for (const item of this.entrances) {
      const dist = Math.hypot(item.x - x, item.z - z)
      if (dist < within) { result = item; within = dist }
    }
    return result
  }

  free(x: number, z: number): Point {
    if (!this.solid(x, z, 0, .85)) return [x, z]
    for (let r = 1; r < 105; r++) for (let t = 0; t < Math.PI * 2; t += .35) {
      const a = x + Math.cos(t) * r, b = z + Math.sin(t) * r
      if (!this.solid(a, b, 0, .85)) return [a, b]
    }
    return [0, 144]
  }
}