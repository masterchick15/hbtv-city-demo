import * as T from 'three/webgpu'
import type { City } from '../city/geometry'
import type { Finish } from '../city/materials'

// A movable batch shares geometry, GPU buffers and draw calls across the whole fleet.
export class MobileBatch {
  private mesh: T.InstancedMesh
  private next = 0
  private dummy = new T.Object3D()
  private tint = new T.Color()
  private x = 0
  private y = 0
  private z = 0
  private s = 0
  private c = 1
  private yaw = 0
  constructor(city: City, max: number, kind: Finish, shape = new T.BoxGeometry() as T.BufferGeometry) {
    const m = this.mesh = new T.InstancedMesh(shape, city.palette.m[kind], max)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.castShadow = kind === 'stone' || kind === 'carPaint' || kind === 'rubber' || kind === 'metal'
    m.receiveShadow = kind !== 'light' && kind !== 'halo'
    m.frustumCulled = false
    m.setColorAt(0, this.tint)
    city.scene.add(m)
  }
  origin(x: number, y: number, z: number, yaw: number) {
    this.x = x; this.y = y; this.z = z; this.yaw = yaw
    this.c = Math.cos(yaw); this.s = Math.sin(yaw)
  }
  add(x: number, y: number, z: number, w: number, h: number, d: number, color: number, pitch = 0, roll = 0, localYaw = 0) {
    const obj = this.dummy
    obj.position.set(this.x + x * this.c + z * this.s, this.y + y, this.z - x * this.s + z * this.c)
    obj.rotation.set(pitch, this.yaw + localYaw, roll, 'YXZ')
    obj.scale.set(w, h, d); obj.updateMatrix()
    this.mesh.setMatrixAt(this.next, obj.matrix)
    this.mesh.setColorAt(this.next++, this.tint.set(color))
  }
  flush() {
    this.mesh.count = this.next
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
    this.next = 0
  }
}
