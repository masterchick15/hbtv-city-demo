import type { Look } from '../online/looks'
import * as T from 'three/webgpu'
import { clamp, districtAt, heading, polar, railHeight, railRadius, stations, wrap, type CameraMode, type Pose } from '../city/plan'
import { hotelRoof } from '../city/hospitality'
import { pitchLevel, roofLevel } from '../city/stadium'
import type { World } from '../city/world'
import type { Controls } from './input'
import { trainAt } from './transit'
import { Avatar } from './avatar'
import { paintSwatches, type DrivableCar } from './vehicles'

export type Level = 'street' | 'drive' | 'platform' | 'ride' | 'tower' | 'stadium' | 'hotel'

export class Explorer {
  position = new T.Vector3()
  camera = new T.PerspectiveCamera(61, 1, .095, 3500)
  yaw = 0
  floor = .096
  level: Level = 'street'
  mode: CameraMode = 'Third person'
  station = -1
  train = -1
  waiting = false
  exitAt = -1
  entry: Pose = [0, 144, 0]
  car?: DrivableCar
  private lookIdle = 2
  private head = new T.Vector3()
  private forward = new T.Vector3()
  private avatar: Avatar
  private fall = 0
  private pitch = -.11
  private modelYaw = 0
  private step = 0
  private height = 0
  private distance = 4.02
  private overview = new T.Vector3(0, 40, 0)
  private orbit = 0
  private tilt = .655
  private boom = 776
  private travelAngle = 0
  /** Update the existing GLB character's material-based appearance. */
  restyle(look: Look) { this.avatar.restyle(look) }
  /** What other players need to draw us. */
  netState() {
    const { x, y, z } = this.position
    return { x, y, z, yaw: this.modelYaw, hidden: this.level === 'drive' || this.aerial }
  }

  constructor(private world: World) { this.avatar = new Avatar(world.city) }

  get aerial() { return this.mode === 'Aerial' }
  get angle() { return this.aerial ? this.orbit : this.yaw }
  get district() {
    if (this.level === 'platform') return this.station
    return districtAt(this.position.x, this.position.z)
  }
  get lift() {
    if (this.level !== 'street') return -1
    const { x, z } = this.position
    return stations.findIndex(({ pose }) => Math.hypot(x - pose[0], z - pose[1]) < 9.6)
  }
  get atExit() { return Math.hypot(this.position.x, this.position.z) > railRadius + 8.12 }

  private setFov(target: number) {
    if (Math.abs(this.camera.fov - target) > .05) {
      this.camera.fov = target
      this.camera.updateProjectionMatrix()
    }
  }

  private place(level: Level, x: number, z: number, y: number, yaw: number) {
    if (this.car && level !== 'drive') {
      this.car.roofGroup.visible = true
      this.car = undefined
    }
    this.level = level; this.floor = y; this.position.set(x, y, z)
    this.height = this.fall = this.step = 0
    this.yaw = this.modelYaw = yaw; this.pitch = -.106
    this.train = this.exitAt = -1; this.waiting = false
    if (level !== 'drive') this.setFov(61)
  }

  teleport([x, z, yaw]: Pose) {
    const p = this.world.city.map.free(x, z)
    this.place('street', p[0], p[1], .096, yaw)
    if (this.aerial) this.mode = 'Third person'
    this.station = -1
  }

  enterCar(car: DrivableCar) {
    if (this.car && this.car !== car) this.car.roofGroup.visible = true
    this.car = car
    this.level = 'drive'
    this.floor = .096
    this.position.set(car.x, .096, car.z)
    this.height = this.fall = this.step = 0
    this.train = this.exitAt = -1; this.waiting = false; this.station = -1
    this.yaw = car.yaw
    this.pitch = this.mode === 'First person' ? -.04 : -.16
    this.lookIdle = 2
    if (this.aerial) this.mode = 'Third person'
  }

  exitCar(): boolean {
    const car = this.car
    if (!car) return false
    car.roofGroup.visible = true
    const cos = Math.cos(car.yaw), sin = Math.sin(car.yaw)
    // Prefer driver's left door, fall back to passenger right door or nearest clear spot
    let ex = car.x - cos * 1.72, ez = car.z - sin * 1.72
    if (this.world.city.map.solid(ex, ez, 0, .55)) {
      ex = car.x + cos * 1.72; ez = car.z + sin * 1.72
      if (this.world.city.map.solid(ex, ez, 0, .55)) [ex, ez] = this.world.city.map.free(car.x, car.z)
    }
    const exitYaw = car.yaw
    this.car = undefined
    this.place('street', ex, ez, .096, exitYaw)
    return true
  }

  quickDrive(): DrivableCar | undefined {
    if (this.level === 'drive') {
      this.exitCar()
      return undefined
    }
    if (this.level === 'platform') {
      const [a, b, angle] = stations[this.station].pose
      this.teleport([a, b, angle + Math.PI])
    } else if (this.level !== 'street') {
      this.teleport(this.entry)
    }
    const car = this.world.vehicles.summonNear(this.position.x, this.position.z, this.yaw)
    this.enterCar(car)
    return car
  }

  toggleHeadlights() {
    if (this.car) this.car.highBeam = !this.car.highBeam
  }

  switchCarModel(): DrivableCar | undefined {
    if (this.level !== 'drive' || !this.car) return undefined
    const next = this.world.vehicles.swapModel(this.car)
    this.car = next
    next.roofGroup.visible = !(this.mode === 'First person' && !this.aerial)
    return next
  }

  resprayCar(): string | undefined {
    if (this.level !== 'drive' || !this.car) return undefined
    const curIdx = paintSwatches.findIndex(s => s.hex === this.car!.color)
    const next = paintSwatches[(curIdx + 1) % paintSwatches.length]
    this.car.setPaint(next.hex)
    return next.name
  }

  visit(level: 'tower' | 'stadium' | 'hotel') {
    this.entry = [this.position.x, this.position.z, this.yaw + Math.PI]
    if (level === 'tower') this.place(level, 0, 6, roofLevel + .045, 0)
    if (level === 'stadium') this.place(level, 257, -251, pitchLevel + .037, 0)
    if (level === 'hotel') this.place(level, 293, 3, hotelRoof + .062, 1.75)
  }

  platform(index: number, alighting: boolean) {
    this.station = index
    const a = stations[index].angle
    this.place('platform', ...polar(a + 4.9 / railRadius, railRadius + (alighting ? 8.5 : 6.3)), railHeight + .069, a + (alighting ? -.79 : Math.PI + .63))
  }

  board(id: number, t: number) {
    const a = trainAt(t, id).angle
    this.travelAngle = a
    this.place('ride', ...polar(a, railRadius), railHeight + .092, a + (this.mode === 'First person' ? Math.PI : .79))
    this.pitch = this.mode === 'First person' ? -.07 : -.245
    this.train = id
  }

  changeView(mode?: CameraMode) {
    this.mode = mode ?? (this.mode === 'Aerial' ? 'Third person' : this.mode === 'Third person' ? 'First person' : 'Aerial')
    if (this.aerial) {
      if (this.level === 'drive' && this.car) {
        this.overview.set(this.car.x, 18, this.car.z)
        this.boom = 260
        this.orbit = this.car.yaw
        this.tilt = .76
      } else {
        this.overview.set(0, 20, 49); this.boom = Math.max(776, 946 / Math.max(.71, this.camera.aspect))
        this.orbit = -.06; this.tilt = .655
      }
      this.setFov(61)
    } else if (this.level === 'ride') {
      this.yaw = this.travelAngle + (this.mode === 'First person' ? Math.PI : .79)
      this.pitch = this.mode === 'First person' ? -.07 : -.245
    } else if (this.level === 'drive' && this.car) {
      this.yaw = this.car.yaw
      this.pitch = this.mode === 'First person' ? -.04 : -.16
      this.lookIdle = 2
    }
  }

  look(dx: number, dy: number) {
    this.lookIdle = 0
    if (this.aerial) {
      this.orbit = wrap(this.orbit - dx * .0034)
      this.tilt = clamp(this.tilt + dy * .0034, .14, 1.52)
    } else {
      this.yaw = wrap(this.yaw + dx * .0026)
      const minPitch = this.level === 'drive' && this.mode === 'Third person' ? -.85 : -1.43
      const maxPitch = this.level === 'drive' && this.mode === 'Third person' ? .12 : 1.26
      this.pitch = clamp(this.pitch - dy * .0026, minPitch, maxPitch)
    }
  }

  zoom(d: number) {
    if (this.aerial) this.boom = clamp(this.boom * Math.exp(d * .00112), 94, 1420)
    else this.distance = clamp(this.distance + d * .003, 2.5, 8.6)
  }

  jump() {
    if (this.height <= .001 && !this.aerial && this.level !== 'ride' && this.level !== 'drive' && !this.waiting) {
      this.fall = 5.65
    }
  }

  private allowed(x: number, z: number) {
    if (this.level === 'tower') return (x / 58) ** 2 + ((z + 19) / 38) ** 2 < 1
    if (this.level === 'stadium') return ((x - 257) / 72) ** 2 + ((z + 289) / 50) ** 2 < 1
    if (this.level === 'hotel') {
      const dx = Math.abs(x - 326), dz = Math.abs(z + 9)
      if (Math.hypot(Math.max(dx - 39.5, 0), Math.max(dz - 14, 0)) > 12.14) return false
      if (z < -18.3 && dx > 10 && dx < 39) return false
      if (z > -1 && Math.abs(x - 324) < 27.86) return false
      if (z > -8.16 && z < -1.3 && dx < 27.4 && Math.abs(((x - 296) % 8) - 4) < 3.1) return false
      return true
    }
    if (this.level === 'platform') {
      const relative = wrap(heading(x, z) - stations[this.station].angle)
      const side = Math.sin(relative) * Math.hypot(x, z)
      const d = Math.cos(relative) * Math.hypot(x, z) - railRadius
      return Math.abs(side) < 21.37 && d > 2.71 && d < 9.43
    }
    return !this.world.city.map.solid(x, z, this.position.y)
  }

  private move(dx: number, dz: number) {
    const p = this.position
    if (this.allowed(p.x + dx, p.z)) p.x += dx
    if (this.allowed(p.x, p.z + dz)) p.z += dz
  }

  update(dt: number, t: number, controls: Controls) {
    const p = this.position, cam = this.camera
    const ride = this.level === 'ride', driving = this.level === 'drive' && !!this.car
    this.lookIdle += dt

    const arrows = controls.keys
    const ax = Number(arrows.has('ArrowRight')) - Number(arrows.has('ArrowLeft'))
    const ay = Number(arrows.has('ArrowDown')) - Number(arrows.has('ArrowUp'))
    if (ax || ay) this.look(ax * dt * 660, ay * dt * 440)

    if (driving && this.car) {
      const car = this.car
      const first = this.mode === 'First person'
      this.world.vehicles.drive(car, dt, controls.forward, controls.right, controls.handbrake, controls.sprint, first && !this.aerial)
      this.world.traffic.resolvePlayerCollision(car)
      p.set(car.x, .096, car.z)
      // Keep the player attached to the driver's seat in third-person view.
      // First-person hides the body to avoid obstructing the cockpit camera.
      this.avatar.updateDriving(dt, car, !first && !this.aerial)

      if (this.aerial) {
        this.setFov(61)
        this.overview.x = T.MathUtils.damp(this.overview.x, car.x, 5, dt)
        this.overview.z = T.MathUtils.damp(this.overview.z, car.z, 5, dt)
        const a = this.orbit
        cam.position.set(-Math.sin(a) * Math.cos(this.tilt), Math.sin(this.tilt), Math.cos(a) * Math.cos(this.tilt)).multiplyScalar(this.boom).add(this.overview)
        cam.lookAt(this.overview)
        return
      }

      const speedNorm = clamp(Math.abs(car.speed) / car.spec.maxSpeed, 0, 1)
      const targetFov = 61 + speedNorm * (first ? 8 : 13.5) + (controls.sprint && car.speed > 5 ? 3 : 0)
      this.setFov(T.MathUtils.damp(cam.fov, targetFov, 7, dt))

      if (first) {
        // CAMERA: position = where the eye is, lookAt = what it looks at.
        // damp() / 1 - exp(-k * dt) ease toward a target smoothly at any frame rate. Bigger k = snappier.
        // If the mouse has been idle, the view swings back behind the car by itself.
        // Driver's cockpit view inside the vehicle, rotating naturally with steering & chassis roll
        if (this.lookIdle > 1.1) {
          this.yaw += wrap(car.yaw - this.yaw) * (1 - Math.exp(-9 * dt))
          this.pitch = T.MathUtils.damp(this.pitch, -.035 + car.pitchAngle * .5, 8, dt)
        }
        const sin = Math.sin(car.yaw), cos = Math.cos(car.yaw)
        const seatLocalX = -.38, seatLocalZ = car.spec.seatZ
        const wx = car.x + cos * seatLocalX - sin * seatLocalZ
        const wz = car.z + sin * seatLocalX + cos * seatLocalZ
        this.head.set(wx, car.y + car.spec.seatY, wz)
        this.forward.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch))
        cam.position.copy(this.head)
        cam.lookAt(this.head.clone().add(this.forward))
        return
      }

      // GTA-style spring-arm Third-Person Chase Camera
      if (this.lookIdle > 1.25 && Math.abs(car.speed) > 1.1) {
        const travelHeading = car.speed < -2.2 ? wrap(car.yaw + Math.PI) : car.yaw + car.steer * .18
        this.yaw += wrap(travelHeading - this.yaw) * (1 - Math.exp(-4.6 * dt))
        this.pitch = T.MathUtils.damp(this.pitch, -.165, 4.2, dt)
      }
      this.head.set(car.x, car.y + car.spec.chaseHeight * .72, car.z)
      this.forward.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch))
      const desiredDist = car.spec.chaseDist * (this.distance / 4.02) + speedNorm * .85
      let limit = desiredDist
      for (let d = 1.2; d <= desiredDist; d += .32) {
        const cx = this.head.x - d * this.forward.x
        const cy = this.head.y - d * this.forward.y
        const cz = this.head.z - d * this.forward.z
        if (cy < .32 || this.world.city.map.solid(cx, cz, cy, .25, .2)) { limit = Math.max(1.8, d - .32); break }
      }
      cam.position.copy(this.head).addScaledVector(this.forward, -limit)
      cam.lookAt(this.head.x + this.forward.x * 4, this.head.y + .18, this.head.z + this.forward.z * 4)
      return
    }

    const a = this.angle
    if (ride) {
      const angle = trainAt(t, this.train).angle
      this.yaw = wrap(this.yaw + angle - this.travelAngle)
      this.travelAngle = angle
      const [x, z] = polar(angle, railRadius)
      p.set(x, this.floor, z)
    }
    const f = controls.forward, r = controls.right
    const dx = Math.sin(a) * f + Math.cos(a) * r, dz = -Math.cos(a) * f + Math.sin(a) * r
    const length = Math.hypot(dx, dz)
    const velocity = (controls.sprint ? 10.4 : 4.32) / Math.max(1, length)
    const moving = !ride && !this.waiting && !this.aerial && length > .07
    this.step = moving ? velocity * length : 0
    if (moving) {
      const steps = Math.max(1, Math.ceil(dt * this.step / .24))
      for (let i = 0; i < steps; i++) this.move(dx * velocity * dt / steps, dz * velocity * dt / steps)
      this.modelYaw += wrap(heading(dx, dz) - this.modelYaw) * (1 - Math.exp(-18 * dt))
    }
    this.height = Math.max(0, this.height + this.fall * dt - 7.8 * dt * dt); this.fall -= 15.6 * dt
    if (!this.height) this.fall = 0
    p.y = this.floor + this.height
    this.avatar.update(dt, p, this.floor, this.modelYaw, this.step, !ride && this.mode === 'Third person')
    if (this.aerial) {
      const stride = dt * this.boom * .34
      this.overview.x = clamp(this.overview.x + dx * stride, -512, 512)
      this.overview.z = clamp(this.overview.z + dz * stride, -451, 451)
      cam.position.set(-Math.sin(a) * Math.cos(this.tilt), Math.sin(this.tilt), Math.cos(a) * Math.cos(this.tilt)).multiplyScalar(this.boom).add(this.overview)
      cam.lookAt(this.overview)
      return
    }
    const first = this.mode === 'First person'
    this.head.copy(p); this.head.y += first ? 1.686 : 1.53
    this.forward.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch))
    if (!first) {
      const distance = ride ? 18 : this.level === 'platform' ? Math.min(this.distance, 3.43) : this.distance
      this.head.y += Math.max(0, this.forward.y * distance - 1.14)
      if (ride) this.head.y += 1.2
      let limit = distance
      if (this.level === 'street' || this.level === 'platform') {
        for (let d = .41; d <= distance; d += .22) {
          const { x, y, z } = this.head, v = this.forward
          if (this.world.city.map.solid(x - d * v.x, z - d * v.z, y - d * v.y, .22, .18) || (this.level === 'platform' && Math.hypot(x - d * v.x, z - d * v.z) < railRadius + 2.1)) { limit = d - .22; break }
        }
        if (limit < 1) this.avatar.root.visible = false
      }
      cam.position.copy(this.head).addScaledVector(this.forward, -limit)
    } else cam.position.copy(this.head)
    cam.lookAt(this.head.add(this.forward))
  }
}
