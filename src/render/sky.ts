import * as T from 'three/webgpu'
import { clamp, seeded, TAU, type Period } from '../city/plan'

export const skies = {
  day: { zenith: 0x0c56a4, mid: 0x52a6e6, horizon: 0xd9efff, haze: 0xb2d6ec, sun: 0xfff3dc, altitude: .84, light: 4.5, fill: .82, night: 0, exposure: 1.02 },
  dusk: { zenith: 0x0d1d45, mid: 0x6a416d, horizon: 0xff8d5a, haze: 0x5b587a, sun: 0xffa054, altitude: .24, light: 3.7, fill: .66, night: .74, exposure: 1.05 },
  night: { zenith: 0x030713, mid: 0x0c1934, horizon: 0x1d3257, haze: 0x101a34, sun: 0x9bb4ff, altitude: .55, light: 1.05, fill: .7, night: 1, exposure: 1.18 },
}
export const sunVector = (p: Period) => new T.Vector3(.75, skies[p].altitude, -.48).normalize()

// Smooth multi-octave half-float HDR sky & cloud dome for realistic PBR reflections.
export function skyTexture(period: Period, width: number) {
  const rand = seeded(727), h = width / 2
  const { horizon, mid, zenith, sun, night } = skies[period]
  const cZenith = new T.Color(zenith), cMid = new T.Color(mid), cHorizon = new T.Color(horizon)
  const cAntiHorizon = new T.Color(period === 'dusk' ? 0x283e66 : horizon)
  const cSun = new T.Color(sun)
  const cCloudBase = new T.Color(period === 'day' ? 0x6a839e : period === 'dusk' ? 0x322848 : 0x0a1326)
  const color = new T.Color(), temp = new T.Color()
  const source = sunVector(period)
  const pixels = new Uint16Array(width * h * 4), half = T.DataUtils.toHalfFloat

  const lattice = Float32Array.from({ length: 65536 }, () => rand())
  const at = (x: number, y: number) => lattice[(x & 255) + 256 * (y & 255)]
  function smoothNoise(x: number, y: number) {
    const i = Math.floor(x), j = Math.floor(y)
    const fx = x - i, fy = y - j
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
    return ((1 - u) * at(i, j) + u * at(i + 1, j)) * (1 - v) + ((1 - u) * at(i, j + 1) + u * at(i + 1, j + 1)) * v
  }
  function fbm(x: number, y: number) {
    return smoothNoise(x, y) * .52
      + smoothNoise(x * 2.03 + 13.1, y * 2.03 - 7.4) * .25
      + smoothNoise(x * 4.11 - 5.3, y * 4.11 + 19.2) * .13
      + smoothNoise(x * 8.29 + 31.7, y * 8.29 + 11.8) * .065
      + smoothNoise(x * 16.7, y * 16.7) * .035
  }

  for (let i = 0, p = 0; i < h; i++) {
    const elev = ((i + .5) / h - .5) * Math.PI
    const y = Math.sin(elev), horizontal = Math.cos(elev)
    for (let j = 0; j < width; j++) {
      const theta = ((j + .5) / width - .5) * TAU
      const x = horizontal * Math.cos(theta), z = horizontal * Math.sin(theta)
      const sunDot = clamp(x * source.x + y * source.y + z * source.z, 0, 1)
      const azimDot = clamp((x * source.x + z * source.z) / Math.max(.001, horizontal), -1, 1) * .5 + .5

      if (y < 0) {
        const down = clamp(-y * 2.2, 0, 1)
        temp.copy(cAntiHorizon).lerp(cHorizon, azimDot * .68)
        const groundBounce = new T.Color(period === 'night' ? 0x141826 : period === 'dusk' ? 0x2d2532 : 0x3c4b56)
        color.copy(temp).lerp(groundBounce, down).multiplyScalar(.9 - .32 * night)
      } else {
        const lowBand = clamp(y * (period === 'dusk' ? 4.0 : 3.1), 0, 1)
        const highBand = clamp((y - .15) * 1.42, 0, 1)
        temp.copy(cAntiHorizon).lerp(cHorizon, period === 'dusk' ? azimDot ** 1.28 : .86)
        color.copy(temp).lerp(cMid, lowBand).lerp(cZenith, highBand)
        color.multiplyScalar(1.18 - .36 * night)

        // Warm Mie atmospheric forward-scatter around sun azimuth
        const mie = (sunDot ** 4) * .3 + (sunDot ** 18) * .58 * (period === 'night' ? .16 : 1)
        color.r += cSun.r * mie; color.g += cSun.g * mie; color.b += cSun.b * mie

        // Layered coastal cumulus banks (broad majestic billow scale) + high wispy cirrus
        const proj = 1 / (y + .18)
        const ax = x * proj, az = z * proj
        const billow = fbm(ax * 1.65 + 2.4, az * 1.65 - 1.7)
        const cirrus = smoothNoise(ax * 4.8 + az * 1.6, az * 1.8) * .62 + smoothNoise(ax * 9.6, az * 3.8) * .38
        const horizonFade = clamp(y * 8.5, 0, 1) * (1 - clamp((y - .68) * 2.2, 0, .55))
        const cloudDensity = clamp((billow - .515) * 3.2, 0, 1) * horizonFade
        const cirrusMask = clamp((cirrus - .63) * 1.95, 0, .38) * clamp(y * 4.5, 0, 1)

        if (cloudDensity > .001 || cirrusMask > .001) {
          const litSample = fbm((ax + source.x * .18) * 1.65 + 2.4, (az + source.z * .18) * 1.65 - 1.7)
          const sunLit = clamp((billow - litSample) * 4.8 + .6, 0, 1)
          const forwardRim = (sunDot ** 5) * (1 - cloudDensity * .52) * 1.55
          temp.copy(cCloudBase).lerp(cSun, (sunLit * .82 + forwardRim) * (period === 'night' ? .22 : 1))
          if (period === 'day') temp.lerp(new T.Color(0xffffff), sunLit * .6)
          color.lerp(temp, clamp(cloudDensity * .92 + cirrusMask * .46, 0, .94) * (1 - clamp((1 - horizontal) * .14, 0, .14)))
        }

        if (night === 1 && y > .12 && cloudDensity < .18 && rand() > .999) {
          const star = (.2 + rand() * .48) * clamp((y - .12) * 2.5, 0, 1)
          color.addScalar(star)
        }

        const disc = (sunDot ** 420 * 1.75 + sunDot ** 9800 * 26) * (night === 1 ? .22 : 1)
        color.r += cSun.r * disc; color.g += cSun.g * disc; color.b += cSun.b * disc
      }
      pixels[p++] = half(color.r); pixels[p++] = half(color.g); pixels[p++] = half(color.b); pixels[p++] = half(1)
    }
  }
  const texture = new T.DataTexture(pixels, width, h, T.RGBAFormat, T.HalfFloatType)
  texture.mapping = T.EquirectangularReflectionMapping
  texture.colorSpace = T.LinearSRGBColorSpace
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}
