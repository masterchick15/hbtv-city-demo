import * as T from 'three/webgpu'
import { golden, ink, porcelain, type City } from '../city/geometry'

// Smooth anatomical third-person player character with capsule limbs & tailored HBTV jacket.
export class Avatar {
  root = new T.Group()
  private torso = new T.Group()
  private arms: T.Group[] = []
  private legs: T.Group[] = []
  private feet: T.Group[] = []
  private phase = 0
  private stride = 0
  private shadow: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>

  constructor(c: City) {
    const oval = new T.SphereGeometry(1, 20, 14)
    const capsule = new T.CapsuleGeometry(.32, .36, 5, 12)
    capsule.scale(1.56, 1, 1.56) // normalized 1x1x1 bounds with smooth rounded ends

    const colors = new Map<number, T.MeshStandardMaterial>()
    const matFor = (color: number, rough = .65, metal = .04) => {
      const key = color * 100 + Math.round(rough * 100)
      if (!colors.has(key)) colors.set(key, new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal }))
      return colors.get(key)!
    }

    const part = (parent: T.Object3D, geo: T.BufferGeometry, color: number, x: number, y: number, z: number, w: number, h: number, d: number, rough = .65, metal = .04) => {
      const mesh = new T.Mesh(geo, matFor(color, rough, metal))
      mesh.scale.set(w, h, d); mesh.position.set(x, y, z)
      mesh.castShadow = mesh.receiveShadow = true
      parent.add(mesh); return mesh
    }
    const taper = (parent: T.Object3D, color: number, x: number, y: number, z: number, top: number, base: number, h: number, ratio = 1, rough = .62, metal = .04) =>
      part(parent, new T.CylinderGeometry(top, base, h, 18), color, x, y, z, 1, 1, ratio, rough, metal)
    const joint = (parent: T.Group, x: number, y: number) => {
      const g = new T.Group(); g.position.set(x, y, 0); parent.add(g); return g
    }

    const skin = 0xb87852, black = 0x161822, suit = 0x1f2433, jeans = 0x223047
    this.torso.position.y = .93; this.root.add(this.torso)
    const t = this.torso

    // Pelvis, sculpted torso & jacket collar
    part(t, oval, jeans, 0, .03, 0, .205, .165, .14, .74)
    taper(t, suit, 0, .306, 0, .225, .19, .54, .69, .58)
    part(t, oval, suit, 0, .53, 0, .25, .11, .148, .58)
    taper(t, black, 0, .045, 0, .2, .19, .079, .73, .45)
    taper(t, golden, 0, .043, 0, .202, .202, .015, .74, .22, .85)
    taper(t, skin, 0, .668, 0, .072, .082, .14, 1, .56)
    taper(t, black, 0, .617, 0, .13, .145, .09, .92, .52)

    // Smooth head, nose, sunglasses & hair
    part(t, oval, skin, 0, .807, -.018, .118, .156, .122, .54)
    part(t, oval, 0x201c20, 0, .876, -.003, .13, .118, .144, .78)
    part(t, oval, 0x201c20, 0, .926, -.062, .126, .078, .125, .78)
    part(t, oval, 0x201c20, 0, .82, .058, .114, .106, .068, .78)
    part(t, oval, skin, 0, .794, -.136, .021, .031, .025, .54)
    part(t, capsule, 0x12151d, 0, .828, -.126, .22, .048, .032, .12, .75)
    part(t, capsule, golden, 0, .31, -.146, .016, .5, .02, .22, .85)

    // Back HBTV Media City logo
    const canvas = document.createElement('canvas')
    canvas.width = 512; canvas.height = 180
    const g = canvas.getContext('2d')!
    g.fillStyle = '#ffce6a'; g.textAlign = 'center'; g.font = 'italic 900 145px Arial'; g.fillText('HBTV', 256, 119)
    g.font = 'bold 38px Arial'; g.fillText('M E D I A   C I T Y', 256, 166)
    const logo = new T.CanvasTexture(canvas); logo.colorSpace = T.SRGBColorSpace
    const lettering = new T.Mesh(new T.PlaneGeometry(.338, .12), new T.MeshBasicMaterial({ transparent: true, map: logo }))
    lettering.position.set(0, .414, .153); t.add(lettering)
    c.onDispose(() => {
      logo.dispose()
      oval.dispose(); capsule.dispose()
      colors.forEach(m => m.dispose())
    })

    for (const s of [-1, 1]) {
      part(t, oval, skin, s * .116, .795, -.002, .028, .046, .026, .54)
      const arm = joint(t, s * .243, .524)
      this.arms.push(arm)
      part(arm, oval, suit, 0, -.042, 0, .096, .12, .098, .58)
      taper(arm, suit, 0, -.172, 0, .092, .076, .266, 1, .58)
      taper(arm, golden, 0, -.168, 0, .091, .09, .035, 1, .22, .85)
      const elbow = joint(arm, 0, -.295)
      elbow.rotation.x = .34
      taper(elbow, suit, 0, -.123, 0, .082, .054, .32, 1, .58)
      taper(elbow, golden, 0, -.256, 0, .063, .062, .028, 1, .22, .85)
      part(elbow, oval, skin, 0, -.341, -.021, .051, .088, .06, .54)

      const leg = joint(this.root, s * .106, .941)
      this.legs.push(leg)
      taper(leg, jeans, 0, -.188, 0, .112, .084, .46, 1.08, .74)
      const knee = joint(leg, 0, -.402)
      this.feet.push(knee)
      part(knee, oval, jeans, 0, 0, 0, .084, .096, .087, .74)
      taper(knee, jeans, 0, -.2, 0, .084, .056, .416, 1, .74)
      // Sculpted rounded sneaker + midsole + gold heel tab
      part(knee, oval, porcelain, 0, -.43, -.048, .084, .074, .155, .48)
      part(knee, capsule, black, 0, -.472, -.045, .17, .055, .285, .62)
      part(knee, capsule, golden, 0, -.43, .082, .125, .042, .035, .24, .82)
    }

    this.shadow = new T.Mesh(new T.PlaneGeometry(1.54, 1.05).rotateX(-Math.PI / 2), c.palette.m.shade.clone())
    this.shadow.material.color.set(ink)
    c.scene.add(this.root, this.shadow)
  }

  update(dt: number, position: T.Vector3, floor: number, yaw: number, speed: number, active: boolean) {
    this.root.visible = this.shadow.visible = active
    if (!active) return
    this.root.position.copy(position); this.root.rotation.y = -yaw
    this.shadow.position.copy(position); this.shadow.position.y = floor + .023
    const air = position.y - floor > .04
    this.stride = T.MathUtils.damp(this.stride, Math.min(speed * .18, 1), 13, dt)
    this.phase += dt * (speed * .98 + 4)
    const swing = Math.sin(this.phase) * this.stride
    this.torso.position.y = .92 + Math.abs(swing) * .076 + (air ? .04 : 0)
    this.torso.rotation.x = -this.stride * .124
    this.torso.rotation.y = -.122 * swing
    for (let i = 0; i < 2; i++) {
      const f = i ? 1 : -1
      this.legs[i].rotation.x = air ? .3 + f * .51 : swing * f * .82
      this.feet[i].rotation.x = air ? -.52 : Math.min(0, -Math.cos(this.phase) * this.stride * f) * .85
      this.arms[i].rotation.x = air ? -f * .98 : -swing * f * .73
      this.arms[i].rotation.z = f * (air ? .66 : .112)
    }
  }
}
