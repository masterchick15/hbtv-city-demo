import { districts, railRadius, stations } from '../city/plan'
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
      if (stop.boarding) { p.board(stop.id, t); this.say('On board the Circle Line', t) }
    }
    this.near = this.context(t)
  }

  private context(t: number): ContextAction | undefined {
    const p = this.player, { x, z } = p.position
    if (p.aerial) return
    if (p.level === 'drive') {
      if (p.car && Math.abs(p.car.speed) < 3.2) {
        return {
          label: `Exit ${p.car.spec.model}`,
          description: 'WASD Drive  /  Space Drift  /  C Cockpit  /  L Beams',
          invoke: () => { p.exitCar() },
        }
      }
      return undefined
    }
    if (p.level === 'ride') {
      const train = trainAt(t, p.train)
      if (train.doors > .7) return { label: `Exit at ${stations[train.from].name}`, invoke: () => p.platform(train.from, true) }
      if (p.exitAt >= 0) return { label: 'Cancel stop request', description: `Leaving at ${stations[p.exitAt].name}`, invoke: () => { p.exitAt = -1 } }
      return { label: `Exit at ${stations[train.next].name}`, description: 'Request next stop', invoke: () => { p.exitAt = train.next } }
    }
    if (p.level === 'platform') {
      const stop = stationStatus(t, p.station)
      const eta = stop.eta ? `Arrives in ${Math.ceil(stop.eta)}s` : 'At platform'
      if (p.waiting) return { label: 'Cancel boarding', description: `Automatic boarding  /  ${eta}`, invoke: () => { p.waiting = false } }
      if (p.atExit) return { label: 'Lift to street', description: 'Walk to the track to board', invoke: () => {
        const [a, b, angle] = stations[p.station].pose
        p.teleport([a, b, angle + Math.PI])
      } }
      return {
        label: stop.boarding ? 'Board Circle Line' : 'Wait & board', description: `${eta}  /  Next: ${stations[(p.station + 1) % 7].name}  /  Lift behind you`,
        invoke: () => { if (stop.boarding) p.board(stop.id, t); else p.waiting = true },
      }
    }
    if (p.level !== 'street') {
      const floor = { tower: 'Rooftop stadium', hotel: 'Grand Hotel roof terrace', stadium: 'HBTV Stadium' }[p.level]
      return { label: 'Return to street', description: floor, invoke: () => p.teleport(p.entry) }
    }
    const lift = p.lift
    if (lift >= 0) return { label: `Enter ${stations[lift].name}`, description: 'Circle Line  /  Platform lift', invoke: () => p.platform(lift, false) }

    const item = this.world.city.map.nearby(x, z)
    const car = this.world.vehicles.nearest(x, z, 4.9)
    const itemDist = item ? Math.hypot(item.x - x, item.z - z) : Infinity
    const carDist = car ? Math.hypot(car.x - x, car.z - z) : Infinity

    if (car && carDist < itemDist) {
      return {
        label: `Drive ${car.spec.model}`,
        description: 'Clearcoat GT  /  WASD Drive  •  Space Drift  •  C Cockpit',
        invoke: () => {
          p.enterCar(car)
          this.say(`${car.spec.model}  •  Press C for Cockpit, Space to Drift`, t)
        },
      }
    }

    if (!item) return
    const { type, title, text } = item
    if (type === 'hotel' || type === 'stadium' || type === 'tower') return {
      label: type === 'hotel' ? 'Visit the rooftop pool' : type === 'stadium' ? 'Enter HBTV Stadium' : 'Lift to rooftop stadium',
      description: type === 'tower' ? 'HBTV Central Tower' : title, invoke: () => p.visit(type),
    }
    if (type === 'football') return {
      label: 'Shoot', description: 'Look at the goal to aim  /  Avoid the red keeper', invoke: () => this.say(this.world.sports.kick(t, p.yaw), t),
    }
    if (type === 'bridge') return { label: title, invoke: () => p.teleport([item.x, Number(text), p.yaw]) }
    return {
      label: title, description: type === 'museum' ? 'HBTV Museum  /  Exhibition' : type === 'private' ? 'Controlled access' : 'Entrance information',
      invoke: () => this.exhibit(item),
    }
  }

  state(t: number) {
    const p = this.player
    if (p.level === 'ride') {
      const tr = trainAt(t, p.train)
      return tr.stopped ? `At ${stations[tr.from].name}` : `Next: ${stations[tr.next].name}`
    }
    if (p.level === 'platform') return `${stations[p.station].name} / ${p.waiting ? 'Waiting' : 'Platform'}`
    const near = p.lift
    if (near !== -1) return stations[near].name
    const phase = trainAt(t, 0)
    return `01 ${phase.stopped ? 'at' : 'to'} ${districts[phase.stopped ? phase.from : phase.next].short}`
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
