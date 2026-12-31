// The online room, shared by `npm run dev`, `npm run preview` and the production server.
import { WebSocketServer } from 'ws'

export const MAX_PLAYERS = 5

/** Adds the multiplayer room to a web server, at the address /ws. */
export function attachRoom(web) {
const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 })
// Only take /ws, so Vite's own live-reload socket keeps working.
web.on('upgrade', (req, socket, head) => {
  if (req.url === '/ws') wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req))
})
const players = new Map() // socket -> player
let nextId = 1
const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg))
const others = (ws, msg) => players.forEach((_, other) => other !== ws && send(other, msg))
const clean = (text, max) => String(text ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max)
const num = (v, max) => Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : 0
const index = (v, n, fallback) => Number.isInteger(v) && v >= 0 && v < n ? v : fallback

wss.on('connection', ws => {
  ws.alive = true; ws.lastChat = 0
  ws.on('pong', () => { ws.alive = true })
  ws.on('error', () => {})
  ws.on('message', raw => {
    let m
    try { m = JSON.parse(raw) } catch { return }
    const me = players.get(ws)
    if (m?.t === 'join' && !me) {
      if (players.size >= MAX_PLAYERS) return send(ws, { t: 'full' })
      const colors = ['black', 'white', 'red', 'blue', 'yellow', 'darkBrown']
      const look = {}
      for (const [part, color, style, shade] of [['upper', 'upperColor', 0, 'black'], ['lower', 'lowerColor', 0, 'blue'], ['shoes', 'shoesColor', 5, 'darkBrown'], ['hairstyle', 'hairColor', 0, 'darkBrown']]) {
        look[part] = index(m.look?.[part], 6, style)
        look[color] = colors.includes(m.look?.[color]) ? m.look[color] : shade
      }
      const p = { id: nextId++, name: clean(m.name, 16) || 'Guest', look, x: 0, y: -100, z: 0, yaw: 0, hidden: true }
      send(ws, { t: 'welcome', id: p.id, players: [...players.values()] })
      players.set(ws, p)
      others(ws, { t: 'join', p })
    } else if (m?.t === 'move' && me) {
      Object.assign(me, { x: num(m.x, 2000), y: num(m.y, 500), z: num(m.z, 2000), yaw: num(m.yaw, 100), hidden: !!m.hidden })
      others(ws, { t: 'move', p: me })
    } else if (m?.t === 'chat' && me && Date.now() - ws.lastChat > 700) {
      const text = clean(m.text, 120)
      if (!text) return
      ws.lastChat = Date.now()
      players.forEach((_, other) => send(other, { t: 'chat', id: me.id, name: me.name, text }))
    }
  })
  ws.on('close', () => {
    const me = players.get(ws)
    if (players.delete(ws)) others(ws, { t: 'leave', id: me.id })
  })
})
// Free the seat of anyone whose connection silently died.
const heartbeat = setInterval(() => wss.clients.forEach(ws => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping() }), 15000)
web.on('close', () => clearInterval(heartbeat))
}
