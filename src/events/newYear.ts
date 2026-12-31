/** New Year's Eve 2027: crowds from 22:00 and a 20-minute firework show from 00:00, Vietnam time (GMT+7). */
import * as T from 'three/webgpu'
import type { City } from '../city/geometry'
import { createStage } from './stage'
import type { Act } from './poses'
import type { EventPedestrian } from '../sim/population'

const MIDNIGHT = Date.UTC(2026, 11, 31, 17) // 01/01/2027 00:00 GMT+7, the same instant on every computer
const GATHER = -7200, END = 1200 // seconds relative to midnight
const COLORS = [0xff3b3b, 0xffc447, 0x45ff8a, 0x3fb8ff, 0xc46bff, 0xff6ad5, 0xffffff].map(c => new T.Color(c))
// Where people gather: [x, z, half width, half depth, how many]
const ZONES = [[257, -180, 100, 28, 1500], [385, 335, 80, 42, 600], [326, 45, 42, 12, 100]]
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

export function createNewYear(scene: T.Scene, map: City['map'], night: (on: boolean) => void) {
  // ---------- CLOCK ----------
  let serverOffset = 0, simulated: number | undefined, fast = false, active = false
  // Trust the web server's clock over a wrong PC clock.
  fetch(location.href, { method: 'HEAD', cache: 'no-store' }).then(r => {
    const date = Date.parse(r.headers.get('date') ?? '')
    if (Math.abs(date - Date.now()) > 3000) serverOffset = date - Date.now()
  }).catch(() => {})

  // ---------- SOUND (synthesised, no files needed) ----------
  let audio: AudioContext | undefined, noise: AudioBuffer
  const unlock = () => { // browsers only allow sound after a click or key press
    if (!audio) {
      audio = new AudioContext()
      noise = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    void audio.resume()
  }
  window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock)
  function sound(type: BiquadFilterType, freq: number, volume: number, attack: number, length: number, delay = 0) {
    if (!audio || volume < .005) return
    const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain(), at = audio.currentTime + delay
    src.buffer = noise; src.loop = true; filter.type = type; filter.frequency.value = freq
    gain.gain.setValueAtTime(.0001, at); gain.gain.exponentialRampToValueAtTime(volume, at + attack)
    gain.gain.exponentialRampToValueAtTime(.0001, at + length)
    src.connect(filter).connect(gain).connect(audio.destination)
    src.start(at, rnd(0, 3)); src.stop(at + length)
  }
  const cheer = (v: number) => { for (const f of [600, 950, 1500]) sound('bandpass', f, v, rnd(.6, 1.4), rnd(3, 5), rnd(0, .5)) }

  // ---------- FIREWORKS: one instanced mesh holds every spark ----------
  const MAX = 26000
  type Spark = { p: T.Vector3; v: T.Vector3; c: T.Color; life: number; age: number; drag: number; g: number; size: number; trail: boolean; shell?: number }
  const sparks: Spark[] = []
  const mesh = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({ blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }), MAX)
  mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh)
  mesh.setColorAt(0, COLORS[0])
  const add = (p: T.Vector3, v: T.Vector3, c: T.Color, life: number, size: number, drag = 1.3, g = 9, trail = false, shell?: number) => {
    if (sparks.length < MAX) sparks.push({ p: p.clone(), v, c, life, age: 0, drag, g, size, trail, shell })
  }
  let listener = new T.Vector3()
  function burst(at: T.Vector3) {
    const kind = Math.floor(rnd(0, 4)) // 0 peony, 1 willow, 2 ring, 3 two-colour chrysanthemum
    const a = COLORS[Math.floor(rnd(0, 7))], b = COLORS[Math.floor(rnd(0, 7))]
    const count = kind === 2 ? 130 : 320, power = rnd(70, 110), tilt = new T.Euler(rnd(-1, 1), rnd(-1, 1), 0)
    for (let i = 0; i < count; i++) {
      const dir = new T.Vector3().randomDirection()
      if (kind === 2) dir.set(Math.cos(i / count * 6.283), 0, Math.sin(i / count * 6.283)).applyEuler(tilt)
      const speed = power * (kind === 3 && i % 2 ? .55 : 1) * rnd(.92, 1.05)
      if (kind === 1) add(at, dir.multiplyScalar(speed * .7), COLORS[1], rnd(4, 5.5), 1.4, 1, 7, true)
      else add(at, dir.multiplyScalar(speed), kind === 3 && i % 2 ? b : a, rnd(2.2, 3.4), 2, 1.4, 8, kind === 3)
    }
    const d = at.distanceTo(listener), wait = Math.min(d / 340, 1.5), loud = Math.min(1, 140 / d)
    sound('lowpass', 260, loud, .01, 1.8, wait)
    if (kind === 1 || kind === 3) for (let i = 0; i < 14; i++) sound('highpass', 3500, loud * .15, .002, .05, wait + rnd(.5, 1.8))
  }
  /** Where Central Mall shells explode: [centre x, half width, lowest y, highest y]. Edit to reshape the sky. */
  const SKY = [[0, 90, 225, 295], [-160, 60, 205, 290], [160, 60, 205, 290]] // above the roof, left, right
  function launch() {
    let from: T.Vector3, to: T.Vector3
    if (Math.random() < .8) { // Central Mall: fired from the rim of the roof (height 181)
      const [x, half, low, high] = SKY[Math.floor(rnd(0, SKY.length))]
      to = new T.Vector3(x + rnd(-half, half), rnd(low, high), rnd(-20, 25))
      const a = Math.acos(Math.max(-.95, Math.min(.95, to.x / 180))) // point on the roof ellipse facing the target
      from = new T.Vector3(Math.cos(a) * 70, 183, -19 + Math.sin(a) * 52)
    } else { // HBTV Stadium
      from = new T.Vector3(257 + rnd(-70, 70), 30, -289); to = from.clone().add(new T.Vector3(rnd(-20, 20), rnd(130, 190), 0))
    }
    const rise = rnd(1.1, 1.6)
    add(from, to.sub(from).divideScalar(rise), COLORS[1], rise, 1.8, 0, 0, true, 1)
    sound('bandpass', 1400, Math.min(.12, 15 / from.distanceTo(listener)), .3, rise)
  }
  /** Writes "2027" in the sky by drawing it on a small canvas and launching a spark per pixel. */
  function skyText() {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 20
    const g = cv.getContext('2d')!; g.font = 'bold 22px sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('2027', 32, 18)
    const data = g.getImageData(0, 0, 64, 20).data
    for (let y = 0; y < 20; y++) for (let x = 0; x < 64; x++) if (data[(y * 64 + x) * 4 + 3] > 120)
      add(new T.Vector3(0, 300, 10), new T.Vector3((x - 32) * 5, (10 - y) * 5, 0), COLORS[1], 7, 2.6, 1.2, .6)
  }

  // ---------- CROWD AND STAGE ----------
  // Prebuild the full event population once. Visibility is controlled by the
  // 10-minute schedule below, not by proximity-based lazy loading.
  const centralPeople: EventPedestrian[] = []
  const stadiumPeople: EventPedestrian[] = []
  const performers: EventPedestrian[] = []
  let destination = centralPeople
  let groups = 0
  const person = (x: number, y: number, z: number, yaw: number, dancer = false, act: Act = dancer ? 'dance' : 'crowd', slot = 0, size = 1) =>
    destination.push({ x, y, z, yaw, dancer, act, slot, size, group: groups, phase: rnd(0, 6.3) })
  const free = (x: number, z: number) => !(Math.abs(x) < 24 && z > 66 && z < 84) && !map.solid(x, z, .5, .5)

  // Create natural small groups while preserving exact population targets.
  function fillZone(target: number, x: number, z: number, w: number, d: number) {
    const before = destination.length
    let attempts = 0
    while (destination.length - before < target && attempts < target * 12) {
      attempts++
      const px = x + rnd(-w, w), pz = z + rnd(-d, d)
      if (!free(px, pz)) continue
      const stageYaw = Math.atan2(-px, 75 - pz) + rnd(-.4, .4)
      const roll = Math.random()
      groups++
      if (roll < .08 && destination.length - before + 3 <= target) {
        const count = 2 + Math.floor(rnd(0, 3))
        for (let i = 0; i < count && destination.length - before < target; i++) {
          const a = i / count * Math.PI * 2
          const gx = px + Math.sin(a) * .65, gz = pz + Math.cos(a) * .65
          if (free(gx, gz)) person(gx, .092, gz, a + Math.PI, false, 'talk', i, count)
        }
      } else if (roll < .12 && destination.length - before + 3 <= target) {
        person(px, .092, pz, stageYaw, false, 'photo')
        for (const side of [-.4, .4]) {
          const gx = px + Math.sin(stageYaw) * 1.8 + Math.cos(stageYaw) * side
          const gz = pz + Math.cos(stageYaw) * 1.8 - Math.sin(stageYaw) * side
          if (free(gx, gz) && destination.length - before < target) person(gx, .092, gz, stageYaw + Math.PI, false, 'pose')
        }
      } else if (roll < .15 && destination.length - before + 2 <= target) {
        person(px, .092, pz, stageYaw, false, 'selfie')
        person(px + Math.cos(stageYaw) * .55, .092, pz - Math.sin(stageYaw) * .55, stageYaw, false, 'pose')
      } else {
        person(px, .092, pz, stageYaw)
      }
    }
    // In a congested zone, top up remaining places with safe single pedestrians.
    while (destination.length - before < target && attempts < target * 20) {
      attempts++
      const px = x + rnd(-w, w), pz = z + rnd(-d, d)
      if (free(px, pz)) person(px, .092, pz, Math.atan2(-px, 75 - pz) + rnd(-.4, .4))
    }
  }

  // Central District: 5,000 maximum. Use both plaza areas around the mall.
  destination = centralPeople
  fillZone(2500, 0, 125, 44, 50)
  fillZone(2500, 0, 68, 95, 14)

  // Stadium: 1,000 maximum, gathered outside the stadium concourse.
  destination = stadiumPeople
  fillZone(1000, 257, -180, 100, 28)

  // Keep the event performers in the same normal NPC population renderer too.
  destination = performers
  for (let i = 0; i < 9; i++) person(-14 + i * 3.5, .092, i % 2 ? 77 : 79, 0, true)

  const people: EventPedestrian[] = []
  let activeCentral = 0, activeStadium = 0, lastCentral = -1, lastStadium = -1, seconds = -Infinity
  function updateCrowdCount(t: number) {
    // 22:00 = 1,000 Central + 50 Stadium; 23:30 = 5,000 + 1,000.
    // Counts increase in discrete 10-minute steps and remain capped thereafter.
    const elapsed = Math.max(0, Math.min(90, (t + 7200) / 60))
    const step = Math.floor(elapsed / 10)
    const progress = Math.min(1, step / 9)
    activeCentral = Math.round(1000 + 4000 * progress)
    activeStadium = Math.round(50 + 950 * progress)
    if (activeCentral === lastCentral && activeStadium === lastStadium) return
    lastCentral = activeCentral; lastStadium = activeStadium
    people.length = 0
    people.push(...centralPeople.slice(0, activeCentral), ...stadiumPeople.slice(0, activeStadium), ...performers)
  }

  const stage = createStage(scene)
  let filming = false

  // ---------- TEST PANEL AND COUNTDOWN ----------
  const ui = document.createElement('div')
  ui.style.cssText = 'position:fixed;right:16px;top:90px;z-index:50;display:flex;flex-direction:column;gap:4px;font:12px system-ui'
  const title = document.createElement('div')
  title.style.cssText = 'position:fixed;left:0;right:0;top:22%;z-index:40;text-align:center;font:800 64px system-ui;color:#ffe6a3;text-shadow:0 0 24px #000;pointer-events:none'
  const button = (label: string, at?: number, speedUp = false) => {
    const b = document.createElement('button')
    b.textContent = label
    b.style.cssText = 'padding:6px 10px;border-radius:8px;border:1px solid #c9a45c;background:#10141ccc;color:#fff;cursor:pointer'
    b.onclick = () => { unlock(); simulated = at; fast = speedUp; reset(); b.blur() }
    ui.append(b)
  }
  button('TEST 22:00 → 00:20', GATHER, true); button('TEST 23:59:30', -30); button('TEST 00:00 show', 0); button('TEST 00:18 finale', 1080); button('Live time')
  const film = document.createElement('button')
  film.textContent = '🎥 Broadcast camera'; film.style.cssText = 'padding:6px 10px;border-radius:8px;border:0;background:#ffd36b;cursor:pointer'
  film.onclick = () => { filming = !filming; film.blur() }
  ui.append(film)
  const flash = document.createElement('div')
  flash.style.cssText = 'position:fixed;inset:0;z-index:30;background:#ffe9b0;opacity:0;pointer-events:none'
  document.body.append(flash, ui, title)

  let clock = 0, next = 0, previous = -Infinity, nextCheer = 0
  function reset() { sparks.length = 0; mesh.count = 0; previous = -Infinity; title.textContent = '' }
  const dummy = new T.Object3D(), forward = new T.Vector3(0, 0, 1), color = new T.Color()

  function update(dt: number, camera: T.Camera) {
    listener = camera.position; clock += dt
    if (simulated !== undefined) simulated = Math.min(END + 1, simulated + dt * (fast && simulated < -30 ? 120 : 1))
    const t = simulated ?? (Date.now() + serverOffset - MIDNIGHT) / 1000
    seconds = t
    const on = t >= GATHER && t <= END
    if (on !== active) { active = on; night(on); film.style.display = on ? '' : 'none'; if (!on) reset() }
    if (on) updateCrowdCount(t)
    stage.update(on, t, clock, dt)
    if (!on) { flash.style.opacity = '0'; return }
    if (filming) stage.film(camera, t, clock)
    flash.style.opacity = String(t >= 0 && t < 1.5 ? .7 * (1 - t / 1.5) : 0)

    const show = t >= 0
    title.textContent = t >= -10 && t < 0 ? String(Math.ceil(-t)) : show && t < 12 ? 'HAPPY NEW YEAR 2027!' : ''
    if (t < 0 && t >= -10 && Math.ceil(-t) !== Math.ceil(-previous)) sound('bandpass', 800, .2, .05, .5) // crowd shouts each number
    if (show) {
      if (previous < 0 && t < 5) { skyText(); cheer(.6); for (let i = 0; i < 14; i++) launch()
        // Golden wall of fireworks over the skyline at zero.
        for (let i = -4; i <= 4; i++) burst(new T.Vector3(i * 50, 230 + (i & 1) * 45, 0)) }
      const finale = t > END - 90, wave = t % 60 > 48 // a bigger volley each minute
      next -= dt
      if (next <= 0 && t < END - 6) { launch(); if (finale || wave) { launch(); launch() } next = finale ? .18 : wave ? .25 : rnd(.3, .6) }
      nextCheer -= dt
      if (nextCheer <= 0) { cheer(finale ? .35 : .15); nextCheer = rnd(5, 11) }
    }
    previous = t

    let n = 0
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]
      s.age += dt
      if (s.age >= s.life) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); if (s.shell) burst(s.p); continue }
      s.v.multiplyScalar(Math.exp(-s.drag * dt)); s.v.y -= s.g * dt; s.p.addScaledVector(s.v, dt)
      if (s.trail && Math.random() < dt * 9) add(s.p, new T.Vector3(rnd(-1, 1), rnd(-2, 0), rnd(-1, 1)), s.c, rnd(.4, .9), .8, 1, 3)
      const speed = s.v.length()
      dummy.position.copy(s.p)
      dummy.quaternion.setFromUnitVectors(forward, dummy.scale.copy(s.v).divideScalar(speed || 1))
      dummy.scale.set(s.size * .45, s.size * .45, s.size * (.5 + speed * .07)) // stretched along travel = light streak
      dummy.updateMatrix(); mesh.setMatrixAt(n, dummy.matrix)
      const fade = 1 - (s.age / s.life) ** 3
      const twinkle = s.age > s.life * .65 ? rnd(.3, 1.4) : 1
      mesh.setColorAt(n++, color.copy(s.c).multiplyScalar(2.2 * fade * twinkle))
    }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true

  }

  return {
    update,
    get active() { return active },
    get people() { return people },
    get crowdCounts() { return { central: activeCentral, stadium: activeStadium, total: activeCentral + activeStadium } },
    get seconds() { return seconds },
    dispose() {
      ui.remove(); title.remove(); flash.remove(); void audio?.close()
      window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock)
    },
  }
}
