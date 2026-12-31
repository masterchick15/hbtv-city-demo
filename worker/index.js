// Cloudflare version of server/room.mjs: one Durable Object holds the online room.
import { DurableObject } from 'cloudflare:workers'

const MAX_PLAYERS = 5
const clean = (text, max) => String(text ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max)
const num = (v, max) => Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : 0
const index = (v, n) => Number.isInteger(v) && v >= 0 && v < n ? v : 0

export class Room extends DurableObject {
  players = new Map() // socket -> player
  nextId = 1

  async fetch() {
    const [client, server] = Object.values(new WebSocketPair())
    server.accept()
    this.handle(server)
    return new Response(null, { status: 101, webSocket: client })
  }

  send(ws, msg) {
    try { ws.send(JSON.stringify(msg)) } catch { this.leave(ws) }
  }

  others(ws, msg) {
    for (const other of this.players.keys()) if (other !== ws) this.send(other, msg)
  }

  leave(ws) {
    const me = this.players.get(ws)
    if (this.players.delete(ws)) this.others(ws, { t: 'leave', id: me.id })
  }

  handle(ws) {
    let lastChat = 0
    ws.addEventListener('message', ({ data }) => {
      if (typeof data !== 'string' || data.length > 1024) return
      let m
      try { m = JSON.parse(data) } catch { return }
      const me = this.players.get(ws)
      if (m?.t === 'join' && !me) {
        if (this.players.size >= MAX_PLAYERS) return this.send(ws, { t: 'full' })
        const look = { outfit: index(m.look?.outfit, 4), color: index(m.look?.color, 8), hair: index(m.look?.hair, 5) }
        const p = { id: this.nextId++, name: clean(m.name, 16) || 'Guest', look, x: 0, y: -100, z: 0, yaw: 0, hidden: true }
        this.send(ws, { t: 'welcome', id: p.id, players: [...this.players.values()] })
        this.players.set(ws, p)
        this.others(ws, { t: 'join', p })
      } else if (m?.t === 'move' && me) {
        Object.assign(me, { x: num(m.x, 2000), y: num(m.y, 500), z: num(m.z, 2000), yaw: num(m.yaw, 100), hidden: !!m.hidden })
        this.others(ws, { t: 'move', p: me })
      } else if (m?.t === 'chat' && me && Date.now() - lastChat > 700) {
        const text = clean(m.text, 120)
        if (!text) return
        lastChat = Date.now()
        for (const other of this.players.keys()) this.send(other, { t: 'chat', id: me.id, name: me.name, text })
      }
    })
    ws.addEventListener('close', () => this.leave(ws))
    ws.addEventListener('error', () => this.leave(ws))
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/ws') return env.ASSETS.fetch(request)
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected WebSocket', { status: 426 })
    return env.ROOM.get(env.ROOM.idFromName('city')).fetch(request)
  },
}
