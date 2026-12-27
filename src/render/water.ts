import * as T from 'three/webgpu'
import { normalMap, positionWorld, texture, time, vec2 } from 'three/tsl'
import { WaterMesh } from 'three/addons/objects/WaterMesh.js'
import { seeded, TAU, type Period } from '../city/plan'
import { skies, sunVector } from './sky'

function normalTexture() {
  const n = 512, dst = new Uint8Array(n * n * 4), rand = seeded(661)
  const waves = Array.from({ length: 34 }, (_, idx) => {
    const angle = rand() * TAU
    const speed = idx < 18 ? (2 + rand() ** 2 * 18) : (16 + rand() * 54)
    return [Math.round(Math.cos(angle) * speed), Math.round(Math.sin(angle) * speed), rand() * TAU]
  })
  for (let i = 0, index = 0; i < n; i++) for (let j = 0; j < n; j++) {
    let x = 0, y = 0
    for (const [a, b, phase] of waves) {
      const f = Math.cos((i * a + j * b) * TAU / n + phase) / Math.max(1, Math.hypot(a, b))
      x += a * f; y += b * f
    }
    dst[index++] = 127 + x * 4.5
    dst[index++] = 127 + y * 5.8
    dst[index++] = 248
    dst[index++] = 255
  }
  const t = new T.DataTexture(dst, n, n)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 8
  t.generateMipmaps = true; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true
  return t
}

export class Harbor {
  private geometry = new T.PlaneGeometry(8600, 4200, 32, 20)
  private normals = normalTexture()
  private mirror = new WaterMesh(this.geometry, { waterNormals: this.normals, size: 6.4, waterColor: 0x06435e, distortionScale: 2.35, resolutionScale: .5, fog: true })
  private simple: T.Mesh
  private simpleMat: T.MeshPhysicalNodeMaterial
  constructor(scene: T.Scene) {
    const mat = this.simpleMat = new T.MeshPhysicalNodeMaterial({
      color: 0x093e58,
      metalness: .45,
      roughness: .09,
      clearcoat: 1,
      clearcoatRoughness: .04,
      reflectivity: 1,
    })
    const flowA = positionWorld.xz.mul(.048).add(time.mul(vec2(.022, -.013)))
    const flowB = positionWorld.xz.mul(.125).sub(time.mul(vec2(.017, .024)))
    mat.normalNode = normalMap(texture(this.normals, flowA).add(texture(this.normals, flowB)).mul(.5), vec2(.95))
    this.simple = new T.Mesh(this.geometry, mat)
    for (const water of [this.mirror, this.simple]) {
      water.rotation.x = -Math.PI / 2
      water.position.set(0, -1.27, 2325)
      scene.add(water)
    }
  }
  light(period: Period) {
    this.mirror.sunDirection.value.copy(sunVector(period))
    this.mirror.sunColor.value.set(skies[period].sun).multiplyScalar(period === 'night' ? .26 : .76)
    this.mirror.waterColor.value.set(period === 'night' ? 0x052038 : 0x064463)
    this.simpleMat.color.set(period === 'night' ? 0x062036 : 0x094461)
  }
  reflect(useMirror: boolean) {
    this.mirror.visible = useMirror; this.simple.visible = !useMirror
  }
  dispose() { this.normals.dispose(); this.simpleMat.dispose() }
}
