import { districts, railRadius, stations } from '../city/plan'
import { touch } from '../utils/touch'
import type { World } from '../city/world'
import type { Entrance } from '../city/spatial'
import { stationStatus, trainAt } from './transit'
import type { Explorer } from './explorer'

export type ContextAction = { label: string; description?: string; invoke: () => void }
export type Notice = { text: string; until: number }

export class Interaction {
  notice?: Notice
  private near?: ContextAction
  get hint() { return this.near?.label }
  get sub() { return this.near?.description }
  constructor(private player: Explorer, private world: World, private exhibit: (item: Entrance) => void) {}

  say(text: string, t: number) { this.notice = { text, until: t + 3.4 } }

  use() {
    if (this.near) {
      this.near.invoke()
      this.near = undefined
    } else if (this.player.level === 'drive') {
      this.player.exitCar()
    }
  }

  refresh(t: number) {
    const p = this.player
    if (this.notice && t > this.notice.until) this.notice = undefined
    if (p.level === 'ride') {
      const train = trainAt(t, p.train)
      if (train.doors > .72 && p.exitAt === train.from) p.platform(train.from, true)
    }
    if (p.waiting && p.station !== -1) {
      const stop = stationStatus(t, p.station)
      if (stop.boarding) { p.board(stop.id, t); this.say('Đã lên tàu tuyến vòng tròn', t) }
    }
    this.near = this.context(t)
  }

  private context(t: number): ContextAction | undefined {
    const p = this.player, { x, z } = p.position
    if (p.aerial) return
    if (p.level === 'drive') {
      if (p.car && Math.abs(p.car.speed) < 3.2) {
        return {
          label: `Xuống xe ${p.car.spec.model}`,
          description: touch ? '' : 'WASD Lái xe  /  Space Drift  /  C Buồng lái  /  L Đèn pha',
          invoke: () => { p.exitCar() },
        }
      }
      return undefined
    }
    if (p.level === 'ride') {
      const train = trainAt(t, p.train)
      if (train.doors > .7) return { label: `Xuống tàu tại ${stations[train.from].name}`, invoke: () => p.platform(train.from, true) }
      if (p.exitAt >= 0) return { label: 'Hủy yêu cầu dừng', description: `Sẽ xuống tại ${stations[p.exitAt].name}`, invoke: () => { p.exitAt = -1 } }
      return { label: `Xuống tại ${stations[train.next].name}`, description: 'Yêu cầu dừng tại ga tiếp theo', invoke: () => { p.exitAt = train.next } }
    }
    if (p.level === 'platform') {
      const stop = stationStatus(t, p.station)
      const eta = stop.eta ? `Tàu đến sau ${Math.ceil(stop.eta)} giây` : 'Tàu đang ở sân ga'
      if (p.waiting) return { label: 'Hủy chờ lên tàu', description: `Tự động lên tàu  /  ${eta}`, invoke: () => { p.waiting = false } }
      if (p.atExit) return { label: 'Thang máy lên mặt đất', description: 'Đi đến đường ray để lên tàu', invoke: () => {
        const [a, b, angle] = stations[p.station].pose
        p.teleport([a, b, angle + Math.PI])
      } }
      return {
        label: stop.boarding ? 'Lên tàu tuyến vòng tròn' : 'Chờ tàu', description: `${eta}  /  Ga tiếp theo: ${stations[(p.station + 1) % 7].name}  /  Thang máy ở phía sau`,
        invoke: () => { if (stop.boarding) p.board(stop.id, t); else p.waiting = true },
      }
    }
    if (p.level !== 'street') {
      const floor = { tower: 'Sân vận động trên sân thượng', hotel: 'Sân hiên trên mái Grand Hotel', stadium: 'HBTV Stadium' }[p.level]
      return { label: 'Trở về mặt đất', description: floor, invoke: () => p.teleport(p.entry) }
    }
    const lift = p.lift
    if (lift >= 0) return { label: `Vào ${stations[lift].name}`, description: 'Tuyến vòng tròn  /  Thang máy xuống sân ga', invoke: () => p.platform(lift, false) }

    const item = this.world.city.map.nearby(x, z)
    const car = this.world.vehicles.nearest(x, z, 4.9)
    const itemDist = item ? Math.hypot(item.x - x, item.z - z) : Infinity
    const carDist = car ? Math.hypot(car.x - x, car.z - z) : Infinity

    if (car && carDist < itemDist) {
      return {
        label: `Lái xe ${car.spec.model}`,
        description: touch ? 'Xe GT sơn bóng' : 'Xe GT sơn bóng  /  WASD Lái xe  •  Space Drift  •  C Buồng lái',
        invoke: () => {
          p.enterCar(car)
          this.say(touch ? car.spec.model : `${car.spec.model}  •  Nhấn C để xem buồng lái, Space để drift`, t)
        },
      }
    }

    if (!item) return
    const { type, title, text } = item
    if (type === 'hotel' || type === 'stadium' || type === 'tower') return {
      label: type === 'hotel' ? 'Tham quan hồ bơi trên sân thượng' : type === 'stadium' ? 'Vào HBTV Stadium' : 'Đi thang máy lên sân vận động trên sân thượng',
      description: type === 'tower' ? 'HBTV Central Tower' : title, invoke: () => p.visit(type),
    }
    if (type === 'football') return {
      label: 'Sút bóng', description: 'Nhìn vào khung thành để ngắm  /  Tránh thủ môn màu đỏ', invoke: () => this.say(this.world.sports.kick(t, p.yaw), t),
    }
    if (type === 'bridge') return { label: title, invoke: () => p.teleport([item.x, Number(text), p.yaw]) }
    return {
      label: title, description: type === 'museum' ? 'HBTV Museum  /  Khu trưng bày' : type === 'private' ? 'Khu vực hạn chế ra vào' : 'Thông tin lối vào',
      invoke: () => this.exhibit(item),
    }
  }

  state(t: number) {
    const p = this.player
    if (p.level === 'ride') {
      const tr = trainAt(t, p.train)
      return tr.stopped ? `Đang ở ${stations[tr.from].name}` : `Tiếp theo: ${stations[tr.next].name}`
    }
    if (p.level === 'platform') return `${stations[p.station].name} / ${p.waiting ? 'Đang chờ' : 'Sân ga'}`
    const near = p.lift
    if (near !== -1) return stations[near].name
    const phase = trainAt(t, 0)
    return `01 ${phase.stopped ? 'tại' : 'đến'} ${districts[phase.stopped ? phase.from : phase.next].short}`
  }

  nearestStop() {
    const { x, z } = this.player.position
    let index = 0, dist = railRadius * 5
    for (const [i, { pose }] of stations.entries()) {
      const d = Math.hypot(x - pose[0], z - pose[1])
      if (d < dist) { index = i; dist = d }
    }
    return { index, dist }
  }
}
