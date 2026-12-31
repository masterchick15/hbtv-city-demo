// Production server: serves the built site (dist) and the online room on one port.
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { attachRoom, MAX_PLAYERS } from './room.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')
const types = { '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' }

const web = http.createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(req.url.split('?')[0])
    const file = path.join(root, url === '/' ? 'index.html' : url)
    if (!file.startsWith(root + path.sep)) throw new Error('outside dist')
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(body)
  } catch { res.writeHead(404).end('Not found') }
})

attachRoom(web)

const port = process.env.PORT || 8787
web.listen(port, () => console.log(`HBTV server on http://localhost:${port} (max ${MAX_PLAYERS} players)`))
