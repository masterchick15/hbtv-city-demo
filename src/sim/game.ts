import { createOnline } from '../online/online'
import { touch } from '../utils/touch'
import { createNewYear } from '../events/newYear'
import { type CameraMode, type Pose, type Settings } from '../city/plan'
import type { Entrance } from '../city/spatial'
import { constructWorld, type World } from '../city/world'
import { Environment } from '../render/environment'
import { errorText, openRenderer, type GPUView } from '../render/gpu'
import { Explorer, type Level } from './explorer'
import { Controls } from './input'
import { Interaction } from './interactions'

export type CarTelemetry = {
  model: string
  colorHex: string
  kmh: number
  rpm: number
  gear: string
  drifting: boolean
  highBeam: boolean
  throttle: number
  slip: number
}

export type Frame = {
  x: number; z: number; y: number; yaw: number; district: number; time: number; level: Level
  backend: string; renderer: string; fps: number; ms: number; triangles: number; calls: number; objects: number; instances: number
  mode: CameraMode; prompt?: string; detail?: string; nearest: { index: number; dist: number }
  message?: string; train: number; stop: number; metro: string; ridingTo: number
  car?: CarTelemetry
  parkedCars: [number, number][]
}

type Events = {
  issue: (message: string) => void
  stats: (next: Frame) => void
  show: (item: Entrance) => void
  load: (stage: string) => void
  horn?: () => void
  radio?: () => string
}

export type Game = ReturnType<typeof startGame>
const nextPaint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))

export function startGame(
  canvas: HTMLCanvasElement,
  start: Pose,
  initial: Settings,
  callbacks: Events,
  mode: CameraMode,
  driveImmediate = false,
) {
  let disposed = false, request = 0, playing = false, previous = 0, report = 0, t = 0
  let lastFps = 0, lastFrameTime = 0, frames = 0, intervalStart = 0
  let gpu: GPUView | undefined, world: World | undefined, lighting: Environment | undefined
  let controls: Controls | undefined, actions: Interaction | undefined, player: Explorer | undefined
  let settings = initial
  let newYear: ReturnType<typeof createNewYear> | undefined
  let online: ReturnType<typeof createOnline> | undefined
  const light = () => lighting?.set(newYear?.active ? { ...settings, period: 'night' } : settings)
  let objectCount = 0

  function frame() {
    if (!world || !player || !gpu || !actions || !controls || !lighting) return
    const now = performance.now()
    const elapsed = previous ? Math.min((now - previous) * .001, 1.55) : 0
    const dt = Math.min(elapsed, .25)
    previous = now; t += elapsed

    player.update(dt, t, controls)
    actions.refresh(t)
    world.animate(t, dt)
    newYear ??= createNewYear(world.city.scene, world.city.map, () => queueMicrotask(light))
    newYear.update(dt, player.camera)
    online ??= createOnline(world.city, player, gpu.device)
    online.update(dt)
    world.vehicles.updateEffects(dt, player.car, player.mode === 'First person' && !player.aerial)
    world.metro.update(t, player.train, player.mode === 'First person')
    world.crowd.setEventCrowd(newYear.active ? newYear.people : [], newYear.seconds)
    world.crowd.update(t, player.camera.position, settings.quality === 'Eco')

    const { x, y, z } = player.position
    world.traffic.update(dt, x, z)

    const activeCar = player.level === 'drive' ? player.car : undefined
    lighting.render(player.aerial)

    const stats = gpu.renderer.info.render
    if (playing) frames++
    if (playing && now - intervalStart > 630) {
      lastFrameTime = (now - intervalStart) / frames
      lastFps = 1000 / lastFrameTime; intervalStart = now; frames = 0
    }
    if (now > report) {
      report = now + 90
      const gearLabel = activeCar
        ? (activeCar.gear < 0 ? 'R' : activeCar.gear === 0 ? 'N' : String(activeCar.gear))
        : 'N'
      callbacks.stats({
        x, y, z, yaw: player.level === 'drive' && activeCar && !player.aerial ? activeCar.yaw : player.angle,
        district: player.district, level: player.level, time: t, mode: player.mode,
        backend: gpu.backend, renderer: gpu.renderer.isWebGPURenderer ? 'WebGPU' === gpu.backend ? 'WebGPURenderer' : 'Unknown' : 'Unknown',
        fps: lastFps, ms: lastFrameTime,
        triangles: stats.triangles, calls: stats.drawCalls, objects: objectCount, instances: world.city.count,
        metro: actions.state(t), nearest: actions.nearestStop(),
        train: player.train, stop: player.station, ridingTo: player.exitAt,
        prompt: actions.hint, detail: actions.sub, message: actions.notice?.text,
        car: activeCar ? {
          model: activeCar.spec.model,
          colorHex: `#${activeCar.color.toString(16).padStart(6, '0')}`,
          kmh: Math.round(Math.abs(activeCar.speed) * 3.6),
          rpm: activeCar.rpm,
          gear: gearLabel,
          drifting: activeCar.slip > .36 && Math.abs(activeCar.speed) > 3,
          highBeam: activeCar.highBeam,
          throttle: controls.forward,
          slip: activeCar.slip,
        } : undefined,
        parkedCars: world.vehicles.cars.map(c => [c.x, c.z]),
      })
    }
  }

  function fail(reason: string) {
    if (disposed) return
    dispose()
    callbacks.issue(reason)
  }

  function loop() {
    if (!playing || disposed) return
    try {
      frame(); request = requestAnimationFrame(loop)
    } catch (err) { fail(errorText(err)) }
  }

  function resize() { lighting?.resize() }

  function setPlaying(go: boolean) {
    playing = go
    controls?.enable(go)
    previous = frames = report = 0; intervalStart = performance.now()
    cancelAnimationFrame(request)
    if (go && !disposed) request = requestAnimationFrame(loop)
  }

  function toggleDrive() {
    if (!player || !actions) return
    const car = player.quickDrive()
    if (car) actions.say(touch ? car.spec.model : `${car.spec.model}  •  WASD Lái xe, Space Drift`, t)
    report = 0
  }

  function input(key: string) {
    if (!player || !world || !actions) return
    if (key === 'KeyC') player.changeView()
    if (key === 'Space') player.jump()
    if (key === 'KeyE') actions.use()
    if (key === 'KeyV') toggleDrive()
    if (key === 'KeyF') {
      if (player.level === 'drive') {
        player.exitCar(); report = 0
      } else if (player.level === 'street') {
        const near = world.vehicles.nearest(player.position.x, player.position.z, 8.5)
        if (near) {
          player.enterCar(near)
          actions.say(touch ? near.spec.model : `${near.spec.model}  •  WASD Lái xe, Space Drift`, t)
        } else {
          toggleDrive()
        }
        report = 0
      }
    }
    if (key === 'KeyX' && player.level === 'drive') {
      const next = player.switchCarModel()
      if (next) actions.say(`Đã chuyển sang ${next.spec.model}`, t)
      report = 0
    }
    if (key === 'KeyP' && player.level === 'drive') {
      const shade = player.resprayCar()
      if (shade) actions.say(`Màu sơn mới: ${shade}`, t)
      report = 0
    }
    if (key === 'KeyR' && player.level === 'drive') {
      const station = callbacks.radio?.()
      if (station) actions.say(`Radio: ${station}`, t)
      report = 0
    }
    if (key === 'KeyL' && player.level === 'drive') {
      player.toggleHeadlights()
      actions.say(player.car?.highBeam ? 'Đã bật đèn pha' : 'Đèn chiếu gần', t)
      report = 0
    }
    if (key === 'KeyG' && player.level === 'drive') {
      callbacks.horn?.()
    }
  }

  async function initialize() {
    try {
      callbacks.load('Connecting to WebGPU')
      gpu = await openRenderer(canvas, fail)
      if (disposed) { gpu.dispose(); return }
      callbacks.load('Building realistic 3D city & fleet')
      await nextPaint()
      if (disposed) return
      world = constructWorld()
      player = new Explorer(world)
      player.teleport(start)
      actions = new Interaction(player, world, callbacks.show)
      controls = new Controls(canvas, (dx, dy) => player?.look(dx * settings.sensitivity, dy * settings.sensitivity), d => player?.zoom(d), input)
      lighting = new Environment(world.city, gpu.renderer, player.camera, settings)
      world.city.scene.traverse(() => objectCount++)
      player.changeView(mode)
      if (driveImmediate) {
        const car = player.quickDrive()
        if (car) actions.say(touch ? car.spec.model : `${car.spec.model}  •  WASD Lái xe, Space Drift`, 0)
      }
      window.addEventListener('resize', resize)
      callbacks.load('Compiling PBR shaders & GTAO')
      await nextPaint()
      if (disposed) return
      frame()
      await gpu.device.queue.onSubmittedWorkDone()
      if (!disposed) callbacks.load('')
    } catch (err) { fail(errorText(err)) }
  }

  function dispose() {
    if (disposed) return
    disposed = true
    cancelAnimationFrame(request)
    window.removeEventListener('resize', resize)
    newYear?.dispose()
    online?.dispose()
    controls?.dispose(); lighting?.dispose(); world?.city.dispose(); gpu?.dispose()
  }

  void initialize()
  return {
    setPlaying, dispose, input,
    teleport(pose: Pose, driveMode = false) {
      player?.teleport(pose)
      if (driveMode) toggleDrive()
      report = 0
    },
    drive() { toggleDrive() },
    handbrake(down: boolean) { if (controls) controls.handbrakeTouch = down },
    camera(view: CameraMode) { player?.changeView(view); report = 0 },
    joystick(dx: number, dz: number) { if (controls) { controls.dx = dx; controls.dz = dz } },
    configure(next: Settings) { settings = next; light() },
  }
}
