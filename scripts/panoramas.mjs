// Regenerates photographic previews from the actual WebGPU scene. Not needed at runtime.
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const size = 896
const server = await createServer({ server: { port: 5297, hmr: false } })
await server.listen()
const args = process.env.BROWSER_FLAGS?.split(' ') ?? []
const browser = await chromium.launch({ args })
const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
page.on('pageerror', e => console.error(e))
page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text()) })
try {
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle' })
  const photos = await page.evaluate(async () => {
    const { openRenderer } = await import('/src/render/gpu.ts')
    const { constructWorld } = await import('/src/city/world.ts')
    const { Environment } = await import('/src/render/environment.ts')
    const { Explorer } = await import('/src/sim/explorer.ts')
    const { photos } = await import('/src/ui/views.ts')
    const surface = document.createElement('canvas')
    const view = await openRenderer(surface, problem => { throw new Error(problem) })
    const city = constructWorld()
    const player = new Explorer(city)
    player.changeView('First person')
    player.update(0, 4, { keys: new Set(), right: 0, forward: 0 })
    const camera = player.camera
    camera.fov = 90; camera.updateProjectionMatrix()
    const defaults = { quality: 'Balanced', shadows: true, bloom: true, sensitivity: 1, period: 'dusk' }
    const env = new Environment(city.city, view.renderer, camera, defaults)
    city.animate(4, .05); city.metro.update(4, -1, false); city.traffic.update(.06, 0, 0)
    window.capture = async data => {
      env.set({ ...defaults, period: data.period })
      camera.position.set(...data.camera)
      city.crowd.update(4, camera.position, false)
      const sheet = document.createElement('canvas')
      sheet.width = surface.width * 3; sheet.height = surface.height * 2
      const g = sheet.getContext('2d', { willReadFrequently: true })
      for (let i = 0; i < 6; i++) {
        camera.rotation.set(i < 4 ? 0 : (i === 4 ? 1 : -1) * Math.PI / 2, -data.yaw - (i < 4 ? i * Math.PI / 2 : 0), 0, 'YXZ')
        env.render(data.camera[1] > 140)
        g.drawImage(surface, i % 3 * surface.width, Math.floor(i / 3) * surface.height)
        await view.device.queue.onSubmittedWorkDone()
      }
      return sheet.toDataURL('image/webp', .9).split(',')[1]
    }
    return photos
  })
  await mkdir('public/views', { recursive: true })
  for (const photo of photos) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(photo.id)) continue
    const image = await page.evaluate(d => window.capture(d), photo)
    await writeFile(`public/views/${photo.id}.webp`, Buffer.from(image, 'base64'))
    console.log(`Captured ${photo.id}: ${Math.round(image.length * .75 / 1024)} KiB`)
  }
} finally {
  await browser.close()
  await server.close()
}