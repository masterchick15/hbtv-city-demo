import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { port: 5299, hmr: false } })
await server.listen()
const args = process.env.BROWSER_FLAGS?.split(' ') ?? []
const browser = await chromium.launch({ args })
const page = await browser.newPage({ viewport: { width: 1240, height: 760 } })
const failures = []
page.on('pageerror', error => failures.push(error.message))
page.on('console', message => { if (message.type() === 'error') failures.push(message.text()) })
try {
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle' })
  const report = await page.evaluate(async () => {
    const { constructWorld } = await import('/src/city/world.ts')
    const { districts, stations, stadiums, railRadius, polar, stationStep, roads } = await import('/src/city/plan.ts')
    const { Explorer } = await import('/src/sim/explorer.ts')
    const { Interaction } = await import('/src/sim/interactions.ts')
    const { trainAt, cycle, interval, fleetSize } = await import('/src/sim/transit.ts')
    function assert(ok, message) { if (!ok) throw new Error(message) }
    const w = constructWorld()
    const p = new Explorer(w)
    let exhibit = '', clock = 0, points = 0
    const interaction = new Interaction(p,w,item => { exhibit = item.type })
    const controls = { forward: 0, right: 0, keys: new Set(), sprint: true, handbrake: false }
    function tick(frames = 1) {
      for (let i = 0; i < frames; i++) {
        clock += 1 / 20
        p.update(1/20, clock, controls); interaction.refresh(clock)
      }
    }
    const use = () => { interaction.use(); tick() }
    assert(stadiums.length === 2 && districts.length === 7 && stations.length === 7, 'Masterplan counts')
    assert(districts.reduce((sum,d) => sum + d.area, 0) === 77.5, 'Parcel targets')

    // RIGHT-HAND TRAFFIC: every AI car must place the road centreline on its own LEFT.
    const { measure: measureRoad } = await import('/src/city/roads.ts')
    const laneOf = idx => idx === 0 ? 4.35 : Math.min(4.35, Math.max(2.05, roads[idx].width * .27))
    const routeIdxs = [0, 1, 9, 10, 14, 15].filter(idx => roads[idx])
    let keptRight = 0, wrongSide = 0
    for (let i = 0; i < 116; i++) {
      const pick = i < 84 ? (i % 3 ? 1 : 0) : 2 + (i % 4)
      const rIdx = routeIdxs[Math.min(pick, routeIdxs.length - 1)]
      const road = roads[rIdx]
      const side = i % 2 ? 1 : -1
      const travellingForward = side < 0
      const { at } = measureRoad(road)
      const s = .5 * road.width * 4
      const p = at(s, side * laneOf(rIdx))
      const yaw = p.yaw + (travellingForward ? Math.PI : 0)
      const heading = [-Math.sin(yaw), -Math.cos(yaw)]
      const rightVec = [-heading[1], heading[0]]
      const c = at(s, 0)
      if (rightVec[0] * (c.x - p.x) + rightVec[1] * (c.z - p.z) < 0) keptRight++; else wrongSide++
    }
    assert(wrongSide === 0, `Keep-right traffic: ${keptRight} correct, ${wrongSide} violations`)
    for (let id = 0; id < fleetSize; id++) {
      const start = trainAt(1,id)
      assert(Math.abs(start.angle - trainAt(1 + cycle,id).angle) < 1e-6, 'Cycle closure')
    }
    for (const [i, district] of districts.entries()) {
      const station = stations[i]
      const at = trainAt(i * interval + 1, 0)
      const target = polar(i * stationStep,railRadius)
      assert(Math.abs(at.angle - station.angle) < .001 && at.stopped && at.from === i, 'Stop alignment')
      assert(station.at.every((v,j) => Math.abs(v - target[j]) < .001), 'Station centerline')
      for (const { name, pose } of district.places) {
        p.teleport(pose); tick(); points++
        assert(p.position.x === pose[0] && p.position.z === pose[1], `Obstructed spawn: ${name}`)
        assert(p.district === i, `Misplaced: ${name}`)
        if (name.includes('lift') || name.includes('gate') || name.includes('Museum')) {
          use()
          if (name.includes('Museum')) assert(exhibit === 'museum', name)
          else {
            const level = name.includes('Tower') ? 'tower' : name.includes('pool') ? 'hotel' : 'stadium'
            assert(p.level === level, `Access: ${name}`)
            use(); assert(p.level === 'street', `Return: ${name}`)
          }
        }
      }
      p.teleport(station.pose); tick()
      assert(p.lift === i, `Unreachable: ${station.name}`)
      use(); assert(p.level === 'platform', `Platform: ${station.name}`)
      use()
      for (let j = 0; j < 720 && p.level !== 'ride'; j++) tick()
      assert(p.level === 'ride' && trainAt(clock,p.train).from === i, `Boarding: ${station.name}`)
      for (let j = 0; j < 200 && trainAt(clock,p.train).stopped; j++) tick()
      use()
      for (let j = 0; j < 440 && p.level === 'ride'; j++) tick()
      assert(p.station === (i+1) % 7 && p.level === 'platform', `Alighting from ${station.name}`)
      use(); assert(p.level === 'street', `Street lift: ${station.name}`)
    }
    p.teleport([0,59,0]); tick(); p.jump(); tick(4); assert(p.position.y > .5,'Jump')
    tick(25); assert(p.position.y === p.floor,'Landing')
    controls.forward = 1; tick(30); assert(p.position.z >= 48,'Mall collision')
    p.teleport([0,140,0]); tick(160); assert(p.position.z >= 112 && p.position.z < 114,'Fountain collision')
    p.teleport([118,296,Math.PI]); tick(160); assert(p.position.z < 309,'Water edge')
    p.teleport([-361,360,0]); tick(160); assert(p.position.z >= 351,'VIP gate')
    p.teleport([-199,309,0]); tick(160); assert(p.position.z >= 297,'Production gate')

    // Validate open-world vehicle fleet, summoning, driving, drifting, cameras & clean exit
    assert(w.vehicles.cars.length === 14, 'Parked vehicle fleet count')
    p.teleport([0, -425, 1.57]); tick()
    const summoned = p.quickDrive()
    assert(summoned && p.level === 'drive' && p.car === summoned, 'Summon & enter vehicle')
    controls.forward = 1; controls.right = .35; tick(40)
    assert(summoned.speed > 12 && summoned.gear >= 2, `Vehicle acceleration & shifting: ${summoned.speed}`)
    controls.handbrake = true; tick(12)
    assert(summoned.slip > .3, 'Handbrake drift slip')
    controls.handbrake = false; controls.forward = 0; controls.right = 0
    p.changeView('First person'); tick(2)
    assert(!summoned.roofGroup.visible, 'Cockpit view hides roof shell')
    p.changeView('Third person'); tick(2)
    assert(summoned.roofGroup.visible, 'Chase view restores roof shell')
    const swapped = p.switchCarModel()
    assert(swapped && swapped !== summoned && p.car === swapped, 'Switch vehicle model while driving')
    const newPaint = p.resprayCar()
    assert(typeof newPaint === 'string' && newPaint.length > 0, 'Respray vehicle paint')
    assert(p.exitCar() && p.level === 'street' && !p.car, 'Exit vehicle to street')

    w.city.dispose()
    return { points, journeys: stations.length, vehicles: w.vehicles.cars.length, seconds: clock.toFixed(1), entrances: w.city.map.entrances.length }
  })
  console.log('Layout and simulation tests passed', report)
  if (process.argv.includes('--gpu')) {
    await page.getByRole('button', { name: 'Explore District' }).click()
    await page.waitForSelector('.city-canvas.show', { timeout: 90000 })
    await page.keyboard.press('F3')
    const debug = page.getByLabel('Developer diagnostics')
    await debug.getByText('WebGPURenderer', { exact: true }).waitFor()
    const backend = await debug.locator('dt').filter({ hasText: 'Backend' }).locator('+ dd').innerText()
    if (backend !== 'WebGPU') throw new Error(`Incorrect backend: ${backend}`)
    console.log(await debug.innerText())
    await page.keyboard.press('F3')

    // Test summoning & driving sports car in live WebGPU HUD
    await page.keyboard.press('v')
    await page.locator('.speedometer').waitFor()
    await page.keyboard.press('c')
    await page.getByText('Cockpit', { exact: true }).first().waitFor()
    await page.keyboard.press('f')
    await page.getByText('Drive Car', { exact: true }).first().waitFor()

    await page.keyboard.press('c') // Aerial
    await page.getByText('Aerial', { exact: true }).first().waitFor()
    await page.keyboard.press('m'); await page.getByRole('button', { name: 'Metro', exact: true }).click()
    await page.getByRole('button', { name: 'Travel to station' }).click()
    await page.locator('.interact').waitFor(); await page.keyboard.press('e')
    await page.locator('.route-hud').waitFor()
    console.log('WebGPU interactive smoke test passed')
  }
  // Simulate a browser with no API, independently of the host's adapter.
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  await page.reload({ waitUntil: 'networkidle' })
  await page.locator('.compact-status').waitFor()
  await page.getByRole('button', { name: 'Explore District' }).click()
  await page.getByRole('button', { name: /360/ }).click()
  await page.locator('.pano-stage canvas').waitFor()
  if (await page.locator('.city-canvas.show').count()) throw new Error('Unexpected live viewer')
  await page.getByRole('button', { name: 'Next panorama' }).click()
  await page.locator('canvas[aria-label="Panorama: Rooftop Stadium"]').waitFor()
  console.log('No-WebGPU compatibility test passed')
  if (failures.length) throw new Error(failures.join('\n'))
} finally {
  await browser.close()
  await server.close()
}