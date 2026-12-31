/** Grand-finale stage, giant countdown screens, light beams, confetti and the broadcast camera. */
import * as T from 'three/webgpu'

export function createStage(scene: T.Scene) {
  const root = new T.Group(); root.visible = false; scene.add(root)
  const add = (geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, yaw = 0) => {
    const mesh = new T.Mesh(geo, mat); mesh.position.set(x, y, z); mesh.rotation.y = yaw; root.add(mesh); return mesh
  }
  const solid = (color: number) => new T.MeshStandardMaterial({ color, roughness: .4, metalness: .6 })
  const neon = new T.MeshBasicMaterial({ color: 0xff3fa4, toneMapped: false })

  // Every screen shares one canvas, so the countdown is painted only once.
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 512
  const g = canvas.getContext('2d')!
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace
  const led = new T.MeshBasicMaterial({ map: texture, toneMapped: false, side: T.DoubleSide })
  const screen = (w: number, h: number, x: number, y: number, z: number, yaw = 0) => {
    add(new T.BoxGeometry(w + .8, h + .8, .3), solid(0x0b0d12), x, y, z, yaw)
    add(new T.PlaneGeometry(w, h), led, x + Math.sin(yaw) * .2, y, z + Math.cos(yaw) * .2, yaw)
  }
  // Stage: deck, neon edge, steel truss and main screen.
  add(new T.BoxGeometry(44, 1.6, 12), solid(0x12151d), 0, .8, 75)
  add(new T.BoxGeometry(44, .2, .2), neon, 0, 1.6, 81.1)
  for (const s of [-1, 1]) { add(new T.BoxGeometry(.8, 24, .8), solid(0x8a93a3), s * 22, 12, 71); add(new T.BoxGeometry(2, 3.4, 2), solid(0x050506), s * 19, 3.3, 79) }
  add(new T.BoxGeometry(45, .8, .8), solid(0x8a93a3), 0, 24, 71)
  screen(34, 17, 0, 11, 70.5)
  for (const s of [-1, 1]) for (const z of [100, 142]) { screen(22, 11, s * 42, 19, z, -s * Math.PI / 2); add(new T.BoxGeometry(.6, 14, .6), solid(0x222833), s * 43, 7, z) }

  // Light beams: see-through cones with additive blending read as light in hazy air.
  const beams = Array.from({ length: 14 }, (_, i) => {
    const mat = new T.MeshBasicMaterial({ transparent: true, opacity: .09, vertexColors: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false })
    const x = i < 8 ? -21 + i * 6 : (i % 2 ? 40 : -40)
    const cone = new T.ConeGeometry(5, 80, 16, 8, true).rotateX(Math.PI).translate(0, 40, 0)
    // Fade to black towards the far end: with additive blending black is invisible, so there is no hard rim.
    const at = cone.attributes.position, fade = new Float32Array(at.count * 3)
    for (let v = 0; v < at.count; v++) fade.fill(Math.pow(1 - at.getY(v) / 80, 2), v * 3, v * 3 + 3)
    cone.setAttribute('color', new T.BufferAttribute(fade, 3))
    return add(cone, mat, x, 2, i < 8 ? 72 : 95 + (i - 8) * 13)
  })

  // Confetti
  const N = 5000
  const confetti = new T.InstancedMesh(new T.PlaneGeometry(.24, .14), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), N)
  const bits = Array.from({ length: N }, () => [(Math.random() - .5) * 84, Math.random() * 40, 70 + Math.random() * 110, Math.random() * 6.3])
  bits.forEach((_, i) => confetti.setColorAt(i, new T.Color([0xffd36b, 0xff3fa4, 0x3fd0ff, 0x6dff9a, 0xffffff][i % 5])))
  confetti.frustumCulled = false; root.add(confetti)
  const dummy = new T.Object3D()
  let painted = ''

  function paint(t: number, hue: number) {
    const big = t < 0 ? (t > -60 ? String(Math.ceil(-t)) : `${Math.floor(-t / 60)}:${String(Math.ceil(-t) % 60).padStart(2, '0')}`) : '2027'
    const line = t < 0 ? 'HBTV NEW YEAR COUNTDOWN' : 'HAPPY NEW YEAR!'
    if (painted === big + line) return
    painted = big + line
    const fill = g.createLinearGradient(0, 0, 1024, 512)
    fill.addColorStop(0, `hsl(${hue},80%,22%)`); fill.addColorStop(1, `hsl(${hue + 90},80%,12%)`)
    g.fillStyle = fill; g.fillRect(0, 0, 1024, 512)
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe6a3'
    g.font = '900 300px system-ui, sans-serif'; g.fillText(big, 512, 235, 960)
    g.fillStyle = '#fff'; g.font = '700 58px system-ui, sans-serif'; g.fillText(line, 512, 445, 960)
    texture.needsUpdate = true
  }

  function update(on: boolean, t: number, clock: number, dt: number) {
    root.visible = on
    if (!on) return
    const climax = t > -10 && t < 30, beat = 1 - (((t % 1) + 1) % 1) // flash once per second
    const hue = (Math.floor(clock / 2) * 47) % 360
    paint(t, hue)
    neon.color.setHSL(hue / 360, 1, .4 + beat * .3)
    beams.forEach((b, i) => {
      const speed = climax ? 2.4 : .7
      b.rotation.set(Math.sin(clock * speed + i) * .5 - .2, 0, Math.cos(clock * speed * .8 + i * 1.7) * .6)
      ;(b.material as T.MeshBasicMaterial).color.setHSL(((hue + i * 25) % 360) / 360, 1, .55)
      ;(b.material as T.MeshBasicMaterial).opacity = climax ? .1 + beat * .14 : .1
    })
    confetti.count = t < -60 ? 0 : t < 0 ? 900 : t < 90 ? N : 1500
    for (let i = 0; i < confetti.count; i++) {
      const b = bits[i]
      b[1] -= dt * (2 + (i % 5) * .5); if (b[1] < .4) b[1] += 40
      dummy.position.set(b[0] + Math.sin(clock + b[3]), b[1], b[2]); dummy.rotation.set(clock * 3 + b[3], b[3], clock * 2)
      dummy.updateMatrix(); confetti.setMatrixAt(i, dummy.matrix)
    }
    confetti.instanceMatrix.needsUpdate = true
  }

  // Broadcast camera: push through the crowd, crane up at zero, then rotate between shots.
  const eye = new T.Vector3(), look = new T.Vector3()
  function film(camera: T.Camera, t: number, clock: number) {
    const push = T.MathUtils.smoothstep(t, -30, 0)
    if (t < 0) { eye.set(Math.sin(clock * .3) * 4, 3.2 + push * 4, 176 - push * 62); look.set(0, 8 + push * 5, 70) }
    else {
      const shot = t < 20 ? 0 : 1 + Math.floor((t - 20) / 12) % 3
      if (shot === 0) { const up = Math.min(1, t / 8); eye.set(0, 7 + up * 40, 114 + up * 230); look.set(0, 13 + up * 180, -19) }
      else if (shot === 1) { eye.set(Math.sin(clock * .12) * 50, 25, 270); look.set(0, 180, -19) }
      else if (shot === 2) { eye.set(Math.sin(clock * .25) * 16, 4.5, 96); look.set(0, 7, 72) }
      else { eye.set(-150, 70, 290); look.set(0, 200, -19) }
    }
    camera.position.copy(eye); camera.lookAt(look)
  }
  return { update, film }
}
