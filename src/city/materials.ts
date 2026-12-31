import * as T from 'three/webgpu'
import {
  Fn, dFdx, dFdy, clamp as tClamp, cameraPosition, dot, float, fract, mix, mx_fractal_noise_float,
  normalMap, normalWorld, normalize, positionLocal, positionWorld,
  sin, smoothstep, texture as sample, time, uniform, uv, vec2, vec3,
} from 'three/tsl'
import { seeded } from './plan'
import { sunFacing, sunTint } from '../render/atmosphere'

function canvas(w: number, h = w) {
  const surface = document.createElement('canvas')
  surface.width = w
  surface.height = h
  return surface.getContext('2d')!
}

function texture(ctx: CanvasRenderingContext2D, repeat = true) {
  const t = new T.CanvasTexture(ctx.canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  t.generateMipmaps = true
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}

function dataMap(bytes: Uint8Array, w: number, h: number, repeat = true) {
  const t = new T.DataTexture(bytes, w, h, T.RGBAFormat)
  t.colorSpace = T.NoColorSpace
  t.anisotropy = 8
  t.generateMipmaps = true
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
  t.needsUpdate = true
  return t
}

function heightToNormal(heights: Float32Array, w: number, h: number, strength: number) {
  const out = new Uint8Array(w * h * 4)
  const at = (x: number, y: number) => heights[((y + h) % h) * w + ((x + w) % w)]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength
      const inv = 1 / Math.hypot(dx, dy, 1)
      const i = (y * w + x) * 4
      out[i] = Math.round((-dx * inv * .5 + .5) * 255)
      out[i + 1] = Math.round((-dy * inv * .5 + .5) * 255)
      out[i + 2] = Math.round((inv * .5 + .5) * 255)
      out[i + 3] = 255
    }
  }
  return dataMap(out, w, h)
}

function scalarMap(values: Float32Array, w: number, h: number) {
  const out = new Uint8Array(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)))
    const k = i * 4
    out[k] = out[k + 1] = out[k + 2] = v
    out[k + 3] = 255
  }
  return dataMap(out, w, h)
}

function createRoadMaterial() {
  const size = 1024
  const ctx = canvas(size)
  const rand = seeded(8131)
  const heights = new Float32Array(size * size)
  const rough = new Float32Array(size * size)

  ctx.fillStyle = '#161920'
  ctx.fillRect(0, 0, size, size)

  // Subtle dual-lane tire polish bands & crown shading
  for (let x = 0; x < size; x++) {
    const track = Math.exp(-(((x - size * .27) / 86) ** 2)) + Math.exp(-(((x - size * .73) / 86) ** 2))
    const edge = Math.exp(-((Math.min(x, size - x) / 44) ** 2))
    ctx.fillStyle = `rgba(8,10,14,${track * .3 + edge * .22})`
    ctx.fillRect(x, 0, 1, size)
  }

  for (let i = 0; i < size * size; i++) {
    const g = rand()
    heights[i] = g * .62 + (g > .9 ? .38 : 0)
    const x = i % size
    const track = Math.exp(-(((x - size * .27) / 92) ** 2)) + Math.exp(-(((x - size * .73) / 92) ** 2))
    rough[i] = .76 - track * .24 + (rand() - .5) * .1
  }

  // Fine mineral aggregate granite/basalt flecks
  for (let i = 0; i < 240000; i++) {
    const x = rand() * size, y = rand() * size
    const bright = rand() > .54
    ctx.fillStyle = bright ? `rgba(155,164,178,${.05 + rand() * .11})` : `rgba(6,8,12,${.14 + rand() * .18})`
    ctx.fillRect(x, y, 1.4, 1.4)
  }

  // Realistic bitumen tar-sealed micro-seams
  ctx.strokeStyle = 'rgba(7,9,13,.52)'
  ctx.lineWidth = 1.3
  for (let c = 0; c < 22; c++) {
    let cx = rand() * size, cy = rand() * size
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    for (let s = 0; s < 14; s++) {
      cx += (rand() - .5) * 28
      cy += 14 + rand() * 24
      ctx.lineTo(cx, cy)
    }
    ctx.stroke()
  }

  const albedo = texture(ctx)
  const norm = heightToNormal(heights, size, size, 2.4)
  const rMap = scalarMap(rough, size, size)

  const mat = new T.MeshPhysicalNodeMaterial({
    map: albedo,
    metalness: .025,
    clearcoat: .16,
    clearcoatRoughness: .24,
    reflectivity: .42,
  })
  const wetness = uniform(.46)
  const worldUV = positionWorld.xz.mul(.024)
  const dampNoise = mx_fractal_noise_float(vec3(worldUV.x, worldUV.y, float(1.7)), 4, 2.05, .52)
  const puddle = smoothstep(.46, .72, dampNoise).mul(wetness)
  const baseRough = sample(rMap, uv()).r
  mat.roughnessNode = mix(baseRough, float(.19), puddle)
  mat.clearcoatNode = mix(float(.04), float(.42), puddle)
  mat.clearcoatRoughnessNode = mix(float(.34), float(.14), puddle)
  mat.colorNode = sample(albedo, uv()).rgb.mul(mix(float(1), float(.84), puddle))
  mat.normalNode = normalMap(sample(norm, uv()), vec2(mix(float(.95), float(.07), puddle)))
  mat.addEventListener('dispose', () => { norm.dispose(); rMap.dispose() })
  return { mat, wetness }
}

function createPavementMaterial() {
  const size = 1024
  const ctx = canvas(size)
  const rand = seeded(4419)
  const heights = new Float32Array(size * size)
  const rough = new Float32Array(size * size)

  ctx.fillStyle = '#797773'
  ctx.fillRect(0, 0, size, size)
  heights.fill(.6)
  rough.fill(.42)

  const tileW = 128, tileH = 64
  for (let row = 0; row < size / tileH; row++) {
    const shift = (row % 2) * (tileW / 2)
    for (let col = -1; col <= size / tileW; col++) {
      const x0 = col * tileW + shift, y0 = row * tileH
      const tone = 128 + Math.floor((rand() - .5) * 22)
      const warmShift = Math.floor((rand() - .4) * 8)
      const slabRough = .58 + rand() * .2
      ctx.fillStyle = `rgb(${tone + warmShift},${tone},${tone - warmShift})`
      ctx.fillRect(x0 + 2, y0 + 2, tileW - 3, tileH - 3)
      ctx.fillStyle = 'rgba(255,252,244,.19)'
      ctx.fillRect(x0 + 2, y0 + 2, tileW - 3, 1.4)
      ctx.fillStyle = 'rgba(15,18,24,.3)'
      ctx.fillRect(x0, y0, tileW, 2.1)
      ctx.fillRect(x0, y0, 2.1, tileH)

      for (let py = Math.max(0, y0); py < Math.min(size, y0 + tileH); py++) {
        for (let px = Math.max(0, x0); px < Math.min(size, x0 + tileW); px++) {
          const idx = py * size + px
          const edge = px - x0 < 2 || py - y0 < 2 || x0 + tileW - px < 2 || y0 + tileH - py < 2
          heights[idx] = edge ? .08 : .66 + (rand() - .5) * .07
          rough[idx] = edge ? .86 : slabRough + (rand() - .5) * .05
        }
      }
    }
  }

  for (let i = 0; i < 105000; i++) {
    ctx.fillStyle = rand() < .5 ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.07)'
    ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5)
  }

  const norm = heightToNormal(heights, size, size, 3.4)
  const rMap = scalarMap(rough, size, size)
  const mat = new T.MeshStandardMaterial({
    map: texture(ctx),
    normalMap: norm,
    normalScale: new T.Vector2(.42, .42),
    roughnessMap: rMap,
    roughness: .88,
    metalness: .025,
  })
  mat.addEventListener('dispose', () => { norm.dispose(); rMap.dispose() })
  return mat
}

function createStoneMaterial() {
  const size = 256
  const rand = seeded(9102)
  const heights = new Float32Array(size * size)
  const rough = new Float32Array(size * size)
  for (let y = 0; y < size; y++) {
    const seamY = y % 64 < 2
    for (let x = 0; x < size; x++) {
      const seamX = ((x + Math.floor(y / 64) * 64) % 128) < 2
      const grain = (rand() - .5) * .2 + Math.sin(x * .16) * .05
      const idx = y * size + x
      heights[idx] = (seamX || seamY ? .16 : .64) + grain
      rough[idx] = (seamX || seamY ? .88 : .58) + (rand() - .5) * .12
    }
  }
  const norm = heightToNormal(heights, size, size, 2.1)
  const rMap = scalarMap(rough, size, size)
  const mat = new T.MeshStandardNodeMaterial({ roughness: .79, metalness: .025 })
  const wuv = positionWorld.xz.add(positionWorld.y).mul(.18)
  mat.normalNode = normalMap(sample(norm, wuv), vec2(.30))
  mat.roughnessNode = sample(rMap, wuv).r
  mat.addEventListener('dispose', () => { norm.dispose(); rMap.dispose() })
  return mat
}

function createMetalMaterial() {
  const size = 256
  const rand = seeded(3104)
  const heights = new Float32Array(size * size)
  for (let y = 0; y < size; y++) {
    const brush = (rand() - .5) * .22
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = .5 + brush + (rand() - .5) * .05
    }
  }
  const norm = heightToNormal(heights, size, size, 1.45)
  const mat = new T.MeshPhysicalNodeMaterial({
    roughness: .18,
    metalness: .89,
    clearcoat: .35,
    clearcoatRoughness: .16,
  })
  const wuv = positionWorld.xz.add(positionWorld.y.mul(1.7)).mul(.35)
  mat.normalNode = normalMap(sample(norm, wuv), vec2(.24))
  mat.addEventListener('dispose', () => norm.dispose())
  return mat
}

function createCarPaintMaterial() {
  const size = 128
  const rand = seeded(7077)
  const out = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const nx = (rand() - .5) * .18
    const ny = (rand() - .5) * .18
    const k = i * 4
    out[k] = Math.round((nx * .5 + .5) * 255)
    out[k + 1] = Math.round((ny * .5 + .5) * 255)
    out[k + 2] = 252
    out[k + 3] = 255
  }
  const flakeMap = dataMap(out, size, size)
  const mat = new T.MeshPhysicalMaterial({
    roughness: .26,
    metalness: .48,
    normalMap: flakeMap,
    normalScale: new T.Vector2(.14, .14),
    clearcoat: 1,
    clearcoatRoughness: .12,
    reflectivity: .72,
    iridescence: .07,
    iridescenceIOR: 1.35,
  })
  mat.addEventListener('dispose', () => flakeMap.dispose())
  return mat
}

function createBarkMaterial() {
  const w = 256, h = 512
  const ctx = canvas(w, h)
  const rand = seeded(4812)
  const heights = new Float32Array(w * h)
  ctx.fillStyle = '#5c4b3d'
  ctx.fillRect(0, 0, w, h)

  for (let i = 0; i < 650; i++) {
    const x = rand() * w, y = rand() * h
    const len = 24 + rand() * 72
    const bright = rand() > .45
    ctx.strokeStyle = bright ? `rgba(155,134,114,${.16 + rand() * .18})` : `rgba(34,25,18,${.24 + rand() * .28})`
    ctx.lineWidth = 1.2 + rand() * 2.4
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + (rand() - .5) * 6, y + len)
    ctx.stroke()
  }
  for (let y = 0; y < h; y += 22) {
    ctx.fillStyle = 'rgba(28,22,16,.24)'
    ctx.fillRect(0, y, w, 2.2)
  }

  for (let y = 0; y < h; y++) {
    const ring = y % 22 < 2 ? -.18 : 0
    for (let x = 0; x < w; x++) {
      const furrow = Math.sin(x * .24 + Math.sin(y * .04) * 2.1) * .28 + (rand() - .5) * .24
      heights[y * w + x] = .5 + furrow + ring
    }
  }
  const norm = heightToNormal(heights, w, h, 3.1)
  const albedo = texture(ctx)
  const mat = new T.MeshStandardNodeMaterial({ roughness: .9, metalness: .02 })
  const barkUV = vec2(positionWorld.x.add(positionWorld.z).mul(.65), positionWorld.y.mul(.35))
  mat.colorNode = sample(albedo, barkUV).rgb
  mat.normalNode = normalMap(sample(norm, barkUV), vec2(.78))
  mat.addEventListener('dispose', () => { albedo.dispose(); norm.dispose() })
  return mat
}

function createGrassMaterial() {
  const size = 512
  const ctx = canvas(size)
  const rand = seeded(5512)
  const heights = new Float32Array(size * size)
  ctx.fillStyle = '#33642f'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 120000; i++) {
    const x = rand() * size, y = rand() * size
    const shade = ['#275325', '#427936', '#548d3f', '#2f5f2d', '#629845'][Math.floor(rand() * 5)]
    ctx.fillStyle = shade
    ctx.fillRect(x, y, 1.5, 4.8)
  }
  for (let i = 0; i < size * size; i++) heights[i] = rand()
  const norm = heightToNormal(heights, size, size, 2.5)
  const mat = new T.MeshStandardMaterial({
    map: texture(ctx),
    normalMap: norm,
    normalScale: new T.Vector2(.8, .8),
    roughness: .86,
    metalness: .02,
  })
  mat.addEventListener('dispose', () => norm.dispose())
  return mat
}

function createTeakMaterial() {
  const size = 512
  const ctx = canvas(size)
  const rand = seeded(7721)
  const heights = new Float32Array(size * size)
  ctx.fillStyle = '#7e5539'
  ctx.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y += 24) {
    for (let x = 0; x < size; x += 128) {
      const shift = (Math.floor(y / 24) % 2) * 64
      const tone = 118 + Math.floor((rand() - .5) * 26)
      ctx.fillStyle = `rgb(${tone + 22},${Math.round(tone * .76)},${Math.round(tone * .52)})`
      ctx.fillRect((x + shift) % size, y + 2, 125, 21)
      ctx.fillStyle = 'rgba(20,12,8,.55)'
      ctx.fillRect(0, y, size, 2)
    }
  }
  for (let y = 0; y < size; y++) {
    const groove = y % 24 < 2 ? .1 : .65
    for (let x = 0; x < size; x++) heights[y * size + x] = groove + (rand() - .5) * .08
  }
  const norm = heightToNormal(heights, size, size, 2.5)
  const mat = new T.MeshStandardMaterial({
    map: texture(ctx),
    normalMap: norm,
    normalScale: new T.Vector2(.55, .55),
    roughness: .48,
    metalness: .06,
  })
  mat.addEventListener('dispose', () => norm.dispose())
  return mat
}

function createFoliageMaterial() {
  const size = 512
  const ctx = canvas(size)
  const rand = seeded(6190)
  const heights = new Float32Array(size * size)

  ctx.fillStyle = '#193a1e'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 4200; i++) {
    const lx = rand() * size, ly = rand() * size
    const angle = rand() * Math.PI * 2
    const rx = 5.5 + rand() * 7.5, ry = 2.8 + rand() * 3.6
    const tone = rand()
    ctx.save()
    ctx.translate(lx, ly)
    ctx.rotate(angle)
    ctx.fillStyle = tone > .74
      ? '#6ea644'
      : tone > .42
        ? '#4b8639'
        : tone > .17
          ? '#31642a'
          : '#1f441e'
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(178,218,120,.24)'
    ctx.lineWidth = .7
    ctx.beginPath()
    ctx.moveTo(-rx * .75, 0)
    ctx.lineTo(rx * .75, 0)
    ctx.stroke()
    ctx.restore()
  }

  const pxData = ctx.getImageData(0, 0, size, size).data
  for (let i = 0; i < size * size; i++) {
    heights[i] = pxData[i * 4 + 1] / 255
  }
  const leafAlbedo = texture(ctx)
  const leafNorm = heightToNormal(heights, size, size, 3.6)

  const mat = new T.MeshStandardNodeMaterial({
    roughness: .58,
    metalness: .02,
  })
  const sway = sin(time.mul(1.65).add(positionWorld.x.mul(.17)).add(positionWorld.z.mul(.13)))
  const heightMask = smoothstep(.1, 2.5, positionWorld.y)
  mat.positionNode = positionLocal.add(vec3(sway.mul(.08).mul(heightMask), float(0), sway.mul(.06).mul(heightMask)))

  const patch = mx_fractal_noise_float(positionWorld.mul(.32), 2, 2.0, .5)
  const sunLift = tClamp(normalWorld.y.mul(.5).add(.5), 0, 1)
  const leafUV = positionWorld.xz.mul(.24).add(positionWorld.y.mul(.18))
  const leafDetail = sample(leafAlbedo, leafUV).rgb
  const macroTint = mix(vec3(.76, .84, .72), vec3(1.24, 1.25, .94), patch.mul(.5).add(sunLift.mul(.42)))
  mat.colorNode = leafDetail.mul(macroTint).mul(1.3)
  mat.normalNode = normalMap(sample(leafNorm, leafUV), vec2(.74))
  // Sunlight bleeding through the leaves when backlit.
  mat.emissiveNode = leafDetail.mul(sunTint).mul(sunFacing.pow(4)).mul(.55)
  mat.addEventListener('dispose', () => { leafAlbedo.dispose(); leafNorm.dispose() })
  return mat
}

function createRubberMaterial() {
  const size = 256
  const rand = seeded(9931)
  const heights = new Float32Array(size * size)
  for (let y = 0; y < size; y++) {
    const tread = (y % 24 < 6) ? .18 : .72
    for (let x = 0; x < size; x++) {
      const groove = (x % 32 < 4) ? .25 : tread
      heights[y * size + x] = groove + (rand() - .5) * .08
    }
  }
  const norm = heightToNormal(heights, size, size, 2.2)
  const mat = new T.MeshStandardMaterial({
    color: 0x161920,
    normalMap: norm,
    normalScale: new T.Vector2(.45, .45),
    roughness: .85,
    metalness: .06,
  })
  mat.addEventListener('dispose', () => norm.dispose())
  return mat
}

// High-detail 2048x2048 architectural interior atlas + TSL 3D Room Parallax Curtain Wall!
// Contains zero text so mirrored UVs never invert letters, only realistic 3D rooms & boutiques.
function glazing(shop: boolean, distant = false) {
  const texSize = distant ? 1024 : 2048
  const ctx = canvas(texSize), lit = canvas(texSize)
  const rand = seeded(shop ? 641 : 719)
  const grid = shop ? 4 : 8
  const step = texSize / grid
  const heights = new Float32Array(512 * 512)
  const rough = new Float32Array(512 * 512)

  ctx.fillStyle = '#0a1019'
  ctx.fillRect(0, 0, texSize, texSize)
  lit.fillStyle = '#000'
  lit.fillRect(0, 0, texSize, texSize)

  for (let py = 0; py < 512; py++) {
    for (let px = 0; px < 512; px++) {
      const cell = 512 / grid
      const lx = px % cell, ly = py % cell
      const spandrel = shop ? cell * .09 : cell * .15
      const frame = lx < 3 || lx > cell - 3 || ly < spandrel || ly > cell - 3
      const subMullion = !shop && Math.abs(lx - cell * .5) < 1.2
      const paneWave = Math.sin((px / cell) * Math.PI) * Math.sin((py / cell) * Math.PI) * .14
      const idx = py * 512 + px
      heights[idx] = (frame || subMullion) ? .92 : .35 + paneWave
      rough[idx] = (frame || subMullion) ? .38 : .032
    }
  }

  for (let x = 0; x < texSize; x += step) for (let y = 0; y < texSize; y += step) {
    const occupied = shop || rand() > .48
    const styleId = Math.floor(rand() * 5)
    const light = shop ? .72 + rand() * .28 : .38 + rand() * .62
    const hues = ['#ffdca0', '#fff2d4', '#ffd394', '#ffbe82', '#cbe6ff', '#ffe8be']
    const hue = hues[Math.floor(rand() * hues.length)]
    const border = Math.round(step * (shop ? .09 : .15))
    const s = step / 256

    for (const c of [ctx, lit]) {
      if (c === lit && !occupied) continue
      c.save()
      c.translate(x, y)
      if (c === lit) c.globalAlpha = light

      // 3D Room Perspective Background: Ceiling, Back Wall, Side Partitions & Floor
      const grad = c.createLinearGradient(0, border, 0, step)
      if (c === lit) {
        grad.addColorStop(0, '#875e42')
        grad.addColorStop(.22, hue)
        grad.addColorStop(.58, shop ? '#d48f50' : hue)
        grad.addColorStop(.86, shop ? '#5e3f2a' : '#6f5a4a')
        grad.addColorStop(1, '#362921')
      } else {
        grad.addColorStop(0, shop ? '#332822' : '#0f1c2c')
        grad.addColorStop(.24, shop ? '#948470' : occupied ? '#6f8598' : '#1b2f45')
        grad.addColorStop(.72, shop ? '#635344' : occupied ? '#465b6e' : '#112031')
        grad.addColorStop(1, shop ? '#302620' : '#09131f')
      }
      c.fillStyle = grad
      c.fillRect(4 * s, border, step - 8 * s, step - border - 4 * s)

      // Perspective side walls inside each room for authentic 3D depth
      c.fillStyle = c === lit ? 'rgba(20,14,10,.34)' : 'rgba(8,12,20,.42)'
      c.beginPath()
      c.moveTo(4 * s, border); c.lineTo(36 * s, border + 26 * s)
      c.lineTo(36 * s, step - 22 * s); c.lineTo(4 * s, step - 4 * s); c.fill()
      c.beginPath()
      c.moveTo(step - 4 * s, border); c.lineTo(step - 36 * s, border + 26 * s)
      c.lineTo(step - 36 * s, step - 22 * s); c.lineTo(step - 4 * s, step - 4 * s); c.fill()

      // Linear architectural ceiling coves & recessed downlights
      c.fillStyle = occupied ? '#fffaf0' : '#6c8ba3'
      c.fillRect(step * .16, border + 9 * s, step * .68, (shop ? 4.5 : 3) * s)
      if (occupied && styleId % 2 === 0) {
        for (let dl = 0; dl < 4; dl++) {
          c.beginPath()
          c.arc(step * (.2 + dl * .2), border + 21 * s, 3.5 * s, 0, Math.PI * 2)
          c.fill()
        }
      }

      if (shop) {
        // Luxury Boutique / Fine Dining / Gallery Ground-Floor Interiors (Symmetrical & Text-Free!)
        if (styleId === 0 || styleId === 3) {
          // Backlit luxury shelving alcoves & marble display island
          for (let i = 0; i < 4; i++) {
            const cx = (38 + i * 60) * s
            c.fillStyle = 'rgba(14,20,30,.56)'
            c.fillRect(cx - 20 * s, 82 * s, 40 * s, 108 * s)
            c.fillStyle = '#ffebba'
            c.fillRect(cx - 18 * s, 84 * s, 36 * s, 2.5 * s)
            for (let j = 0; j < 3; j++) {
              const sy = (112 + j * 26) * s
              c.fillStyle = '#f7d59c'; c.fillRect(cx - 18 * s, sy, 36 * s, 1.8 * s)
              c.fillStyle = '#241e1b'
              c.fillRect(cx - 12 * s, sy - 11 * s, 7 * s, 11 * s)
              c.fillRect(cx + 3 * s, sy - 14 * s, 8 * s, 14 * s)
            }
          }
          // Marble front display counter
          c.fillStyle = c === lit ? '#cfa97e' : '#dfd6c8'
          c.fillRect(52 * s, 184 * s, 152 * s, 34 * s)
          c.fillStyle = '#ffe5ab'
          c.fillRect(52 * s, 184 * s, 152 * s, 3 * s)
        } else if (styleId === 1) {
          // Warm Coastal Bistro / Lounge with Pendant Globes & Banquette Seating
          for (let p = 0; p < 3; p++) {
            const px = (58 + p * 70) * s
            c.fillStyle = '#181c24'; c.fillRect(px - .8 * s, border, 1.6 * s, 54 * s)
            c.fillStyle = '#fff3cf'
            c.beginPath(); c.arc(px, border + 58 * s, 9 * s, 0, Math.PI * 2); c.fill()
            // Dining tables & chairs
            c.fillStyle = '#231c18'
            c.fillRect(px - 22 * s, 178 * s, 44 * s, 6 * s)
            c.fillRect(px - 3 * s, 184 * s, 6 * s, 34 * s)
          }
        } else {
          // Contemporary Art & Supercar Showroom Gallery
          c.fillStyle = c === lit ? '#ffe6b8' : '#e6dfd3'
          c.fillRect(46 * s, 76 * s, 72 * s, 92 * s)
          c.fillRect(138 * s, 76 * s, 72 * s, 92 * s)
          c.fillStyle = '#1b2432'
          c.fillRect(54 * s, 84 * s, 56 * s, 76 * s)
          c.fillRect(146 * s, 84 * s, 56 * s, 76 * s)
          c.fillStyle = '#d99b52'
          c.beginPath(); c.arc(82 * s, 122 * s, 16 * s, 0, Math.PI * 2); c.fill()
          c.fillRect(160 * s, 104 * s, 28 * s, 38 * s)
        }

        // Sleek storefront bronze/black transom & mullions
        c.fillStyle = '#090e17e0'
        for (let i = 0; i <= 4; i++) c.fillRect((i * 64 - 1.5) * s, border, (i % 2 ? 2.4 : 4.6) * s, step - border)
        c.fillRect(0, 56 * s, step, 3.8 * s)
        c.fillRect(0, step - 24 * s, step, 24 * s)
        c.fillStyle = '#ffd080'
        c.fillRect(4 * s, step - 10 * s, step - 8 * s, 2.2 * s)
      } else {
        // High-rise Office / Luxury Residential Suite Interiors
        c.fillStyle = 'rgba(12,16,24,.78)'
        // Desks, monitors, bookshelves & structural columns
        c.fillRect(22 * s, 156 * s, 88 * s, 56 * s)
        c.fillRect(142 * s, 144 * s, 76 * s, 68 * s)
        if (occupied && styleId === 0) {
          // Glowing dual widescreen monitors on desk
          c.fillStyle = '#bfe2ff'
          c.fillRect(36 * s, 132 * s, 28 * s, 18 * s)
          c.fillRect(68 * s, 132 * s, 28 * s, 18 * s)
        }
        // Architectural venetian blinds / sheer curtains on select windows
        if (styleId === 2 || styleId === 4) {
          c.fillStyle = c === lit ? 'rgba(35,28,22,.42)' : 'rgba(18,26,38,.48)'
          const blindH = styleId === 2 ? .42 : .68
          for (let j = 0; j < 14 * blindH; j++) {
            c.fillRect(8 * s, border + (4 + j * 11) * s, step - 16 * s, 3.2 * s)
          }
        }
        // Center sub-mullion
        c.fillStyle = '#111924cc'
        c.fillRect(step * .5 - 2 * s, border, 4 * s, step - border)
      }
      c.restore()
    }

    // Exterior metallic spandrel panel & crisp curtain-wall mullions
    ctx.fillStyle = '#121a26'
    ctx.fillRect(x, y, step, border)
    ctx.fillStyle = '#2a3748'
    ctx.fillRect(x, y + border - 3 * s, step, 3 * s)
    ctx.fillStyle = '#536477cc'
    ctx.fillRect(x, y, 3 * s, step)
  }

  const mapTex = texture(ctx)
  const emiTex = texture(lit)
  const normTex = heightToNormal(heights, 512, 512, 2.6)
  const roughTex = scalarMap(rough, 512, 512)

  const emiGain = uniform(shop ? .92 : .64)
  if (distant) {
    const m = new T.MeshStandardMaterial({
      map: mapTex, emissiveMap: emiTex, emissive: 0xffeedd,
      roughness: .2, metalness: .68,
    })
    m.addEventListener('dispose', () => { normTex.dispose(); roughTex.dispose() })
    return { mat: m, emiGain }
  }

  const mat = new T.MeshPhysicalNodeMaterial({
    emissive: 0xffeede,
    metalness: shop ? .12 : .22,
    clearcoat: .32,
    clearcoatRoughness: .16,
    reflectivity: .68,
  })

  // True cell-clamped 3D room parallax so interiors shift deep inside each window bay without bleeding across mullions!
  const cells = float(grid)
  const parallaxUV = Fn(() => {
    const baseUV = uv()
    const cellIdx = baseUV.mul(cells).sub(fract(baseUV.mul(cells)))
    const localUV = fract(baseUV.mul(cells))
    const viewVec = normalize(cameraPosition.sub(positionWorld))
    const n = normalize(normalWorld)
    const tangent = normalize(vec3(n.z.negate(), float(0), n.x))
    const shiftX = dot(viewVec, tangent)
    const shiftY = viewVec.y
    const glassMask = smoothstep(.06, .18, sample(roughTex, baseUV).r).oneMinus()
    const depth = float(shop ? .13 : .16)
    const warpedLocal = tClamp(
      localUV.add(vec2(shiftX.negate(), shiftY.mul(-.75)).mul(depth).mul(glassMask)),
      .03,
      .97,
    )
    return cellIdx.add(warpedLocal).div(cells)
  })()

  mat.colorNode = sample(mapTex, parallaxUV).grad(dFdx(uv()), dFdy(uv()))
  mat.emissiveNode = sample(emiTex, parallaxUV).grad(dFdx(uv()), dFdy(uv())).rgb.mul(emiGain)
  mat.roughnessNode = sample(roughTex, uv()).r
  mat.normalNode = normalMap(sample(normTex, uv()), vec2(.48))
  mat.addEventListener('dispose', () => { normTex.dispose(); roughTex.dispose(); mapTex.dispose(); emiTex.dispose() })
  return { mat, emiGain }
}

function spot(halo: boolean) {
  const ctx = canvas(128)
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(.26, halo ? '#ffffff90' : '#ffffffa8')
  g.addColorStop(.64, '#ffffff1f')
  g.addColorStop(1, '#ffffff00')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128)
  return new T.MeshBasicMaterial({
    map: texture(ctx, false), transparent: true, depthWrite: false,
    blending: halo ? T.AdditiveBlending : T.NormalBlending, opacity: .55,
  })
}

function poolSurface() {
  const mat = new T.MeshPhysicalNodeMaterial({
    roughness: .05, metalness: .16, clearcoat: 1, clearcoatRoughness: .02, emissive: 0x047ca6,
  })
  const raw = new Uint8Array(128 * 128 * 4)
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
    const a = i * Math.PI / 64, b = j * Math.PI / 64, k = (i + 128 * j) * 4
    raw[k] = 128 + 15 * Math.cos(3 * a + Math.cos(b * 2)) + 12 * Math.sin(9 * b + a)
    raw[k + 1] = 128 + 21 * Math.sin(4 * b + Math.sin(4 * a)) + 11 * Math.cos(11 * a - 5 * b)
    raw[k + 2] = 252; raw[k + 3] = 255
  }
  const map = new T.DataTexture(raw, 128, 128)
  map.magFilter = map.minFilter = T.LinearFilter
  map.wrapS = map.wrapT = T.RepeatWrapping; map.needsUpdate = true
  const wuv = positionWorld.xz.mul(.28)
  const t = sample(map, wuv.add(time.mul(vec2(.038, -.07))))
  const s = sample(map, wuv.yx.sub(time.mul(vec2(.03, .042))))
  mat.normalNode = normalMap(t.add(s).mul(.5), vec2(.68))
  mat.addEventListener('dispose', () => map.dispose())
  return mat
}

export type UVRect = [number, number, number, number]
export type Finish = keyof Palette['m']

export class Palette {
  private labels = new Map<string, UVRect>()
  private board = canvas(2048, 4096)
  private atlas = texture(this.board, false)
  private officePack = glazing(false)
  private shopPack = glazing(true)
  private skylinePack = glazing(false, true)
  private roadPack = createRoadMaterial()
  m = {
    stone: createStoneMaterial(),
    metal: createMetalMaterial(),
    glass: new T.MeshPhysicalMaterial({ color: 0xdce8ef, roughness: .16, metalness: .035, clearcoat: .28, clearcoatRoughness: .18, reflectivity: .62, envMapIntensity: 1.15 }),
    carPaint: createCarPaintMaterial(),
    rubber: createRubberMaterial(),
    bark: createBarkMaterial(),
    foliage: createFoliageMaterial(),
    office: this.officePack.mat as T.MeshPhysicalNodeMaterial,
    shop: this.shopPack.mat as T.MeshPhysicalNodeMaterial,
    skyline: this.skylinePack.mat as T.MeshStandardMaterial,
    light: new T.MeshBasicMaterial(),
    sign: new T.MeshBasicMaterial({ map: this.atlas }),
    photo: new T.MeshBasicMaterial({ map: new T.TextureLoader().load('/art/archives.webp', t => { t.colorSpace = T.SRGBColorSpace }) }),
    pavement: createPavementMaterial(),
    road: this.roadPack.mat,
    grass: createGrassMaterial(),
    teak: createTeakMaterial(),
    pool: poolSurface(),
    halo: spot(true),
    shade: spot(false),
  }

  sign(text: string): UVRect {
    const found = this.labels.get(text)
    if (found) return found
    const id = this.labels.size, col = id % 4, row = Math.floor(id / 4)
    const c = this.board, x = col * 512, y = row * 64
    // Architectural signboard atlas. Selected nightlife panels use an LED
    // pixel-matrix treatment; ordinary tenant signs retain the obsidian finish.
    const led = text === '' || text.includes('NIGHTLIFE') || text.includes('SKY CLUB')
    const bg = c.createLinearGradient(x, y, x, y + 64)
    if (led) {
      bg.addColorStop(0, '#260b3d')
      bg.addColorStop(.48, '#100b27')
      bg.addColorStop(1, '#350b3c')
    } else {
      bg.addColorStop(0, '#121926')
      bg.addColorStop(.5, '#080d16')
      bg.addColorStop(1, '#101723')
    }
    c.fillStyle = bg; c.fillRect(x, y, 512, 64)
    if (led) {
      // Fine RGB-style LED pixels and subtle scan lines make the signage read
      // as an electronic display rather than a printed plaque.
      for (let py = y + 5; py < y + 61; py += 6) {
        for (let px = x + 6; px < x + 508; px += 7) {
          c.fillStyle = ((Math.floor((px - x) / 7) + Math.floor((py - y) / 6)) % 3 === 0)
            ? 'rgba(255,92,224,.25)' : 'rgba(95,176,255,.13)'
          c.fillRect(px, py, 1.35, 1.35)
        }
      }
      c.fillStyle = 'rgba(255,255,255,.045)'
      for (let py = y + 2; py < y + 64; py += 4) c.fillRect(x + 2, py, 508, .7)
    }
    c.strokeStyle = led ? 'rgba(255,91,225,.9)' : 'rgba(255,220,150,.32)'
    c.lineWidth = led ? 2.5 : 2
    c.strokeRect(x + 4, y + 4, 504, 56)

    c.save()
    c.textBaseline = 'middle'
    c.shadowColor = led ? (text.includes('SKY CLUB') ? '#ffd36e' : '#ff42db') : 'rgba(255,235,195,.65)'
    c.shadowBlur = led ? 17 : 10
    c.fillStyle = led ? (text.includes('SKY CLUB') ? '#fff0bd' : '#ffe5fb') : '#ffffff'
    if (text === 'Apple Store') {
      // A clean, high-contrast Apple silhouette paired with the store wordmark.
      // Drawn directly into the procedural sign atlas; no external image asset.
      c.shadowBlur = 0
      c.translate(x + 116, y + 32)
      c.fillStyle = '#f7f7f7'
      c.beginPath()
      c.moveTo(2, -8)
      c.bezierCurveTo(-17, -24, -32, -8, -28, 10)
      c.bezierCurveTo(-24, 31, -12, 37, -2, 25)
      c.bezierCurveTo(7, 36, 20, 29, 25, 10)
      c.bezierCurveTo(30, -7, 15, -22, 2, -8)
      c.closePath()
      c.fill()
      c.beginPath()
      c.moveTo(0, -13)
      c.bezierCurveTo(1, -27, 12, -31, 21, -31)
      c.bezierCurveTo(20, -20, 12, -12, 0, -13)
      c.fill()
      // Small cut-out creates the familiar bite in the silhouette.
      c.globalCompositeOperation = 'destination-out'
      c.beginPath(); c.arc(25, 0, 7, 0, Math.PI * 2); c.fill()
      c.globalCompositeOperation = 'source-over'
      c.translate(-(x + 116), -(y + 32))
      c.font = '700 34px "Space Grotesk", Arial, sans-serif'
      c.textAlign = 'left'
      c.fillText('APPLE STORE', x + 166, y + 34, 322)
    } else {
      c.textAlign = 'center'
      c.font = `${text === 'HBTV' ? 'italic 900 52' : '800 38'}px "Space Grotesk", Arial, sans-serif`
      c.fillText(text.toUpperCase(), x + 256, y + 33, 474)
    }
    c.restore()

    const rect: UVRect = [col / 4 + .001, 1 - (row + 1) / 64 + .001, (col + 1) / 4 - .001, 1 - row / 64 - .001]
    if (text === 'HBTV' || text === 'M') {
      const half = text === 'M' ? 36 : 98
      rect[0] = (x + 256 - half) / 2048; rect[2] = (x + 256 + half) / 2048
    }
    this.atlas.needsUpdate = true
    this.labels.set(text, rect)
    return rect
  }

  illuminate(night: number) {
    this.officePack.emiGain.value = .04 + night * .96
    this.shopPack.emiGain.value = .24 + night * 1.28
    this.roadPack.wetness.value = .28 + night * .38
    this.m.skyline.emissiveIntensity = night * .38
    this.m.light.color.setScalar(1.16 + night * 3.9)
    this.m.halo.opacity = .035 + night * .5
    this.m.sign.color.setScalar(1.06 + night * 1.12)
    this.m.pool.emissiveIntensity = .38 + night * 1.55
  }

  dispose() {
    for (const mat of Object.values(this.m)) {
      if ('map' in mat && mat.map) mat.map.dispose()
      if ('emissiveMap' in mat && mat.emissiveMap) mat.emissiveMap.dispose()
      mat.dispose()
    }
  }
}
