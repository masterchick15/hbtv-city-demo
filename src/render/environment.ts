import * as T from 'three/webgpu'
import { float, mix, smoothstep, pass, renderOutput, screenUV, uniform, vec3, vec4 } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import type { City } from '../city/geometry'
import type { Period, Settings } from '../city/plan'
import { skies, skyTexture, sunVector } from './sky'
import { atmosphere, hazeDensity, hazeTint, sunDirection, sunTint } from './atmosphere'
import { Harbor } from './water'

export class Environment {
  private sun = new T.DirectionalLight()
  private fill = new T.HemisphereLight(0xd2e5ff, 0xbe9d87)
  private sky?: T.DataTexture
  private period?: Period
  private harbor: Harbor
  private effects: T.RenderPipeline
  private beauty: ReturnType<typeof pass>
  private gtao: ReturnType<typeof ao>
  private glow: ReturnType<typeof bloom>
  private aoStrength = uniform(.58)
  private sunOffset = new T.Vector3()
  private span = 0
  private quality?: string
  private settings: Settings
  constructor(private city: City, private renderer: T.WebGPURenderer, private camera: T.PerspectiveCamera, settings: Settings) {
    this.settings = settings
    const { scene } = city
    Object.assign(scene, { fogNode: atmosphere() })
    scene.add(this.sun, this.sun.target, this.fill)
    this.harbor = new Harbor(scene)
    this.sun.shadow.normalBias = .15
    this.sun.shadow.bias = -.00022
    this.sun.shadow.radius = 3
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 1900
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.toneMapping = T.ACESFilmicToneMapping

    this.effects = new T.RenderPipeline(renderer)
    this.beauty = pass(scene, camera)
    const source = this.beauty.getTextureNode()
    const depth = this.beauty.getTextureNode('depth')

    // Depth-reconstructed Ground Truth Ambient Occlusion (active in Balanced & High)
    this.gtao = ao(depth, null as unknown as T.Node, camera)
    this.gtao.resolutionScale = .5
    this.gtao.radius.value = .52
    this.gtao.samples.value = 12
    this.gtao.scale.value = .92
    const aoFactor = mix(float(1), this.gtao.getTextureNode().sample(screenUV).r, this.aoStrength)
    const aoLit = vec4(source.rgb.mul(aoFactor), source.a)

    this.glow = bloom(aoLit, .2, .4, 1.15)
    this.glow.setResolutionScale(.48)

    const combined = aoLit.add(this.glow)
    const luma = combined.r.mul(.2126).add(combined.g.mul(.7152)).add(combined.b.mul(.0722))
    const saturated = mix(vec3(luma), combined.rgb, float(1.035))
    const vignette = screenUV.sub(.5).length().smoothstep(.2, .8).mul(-.085).add(1)
    const display = renderOutput(vec4(saturated.mul(vignette), float(1))).rgb.clamp(0, 1)
    const curved = mix(display, display.mul(display).mul(float(3).sub(display.mul(2))), .075)
    const tone = curved.dot(vec3(.2126, .7152, .0722))
    const graded = curved.mul(mix(vec3(.985, 1.0, 1.015), vec3(1.015, 1.005, .99), smoothstep(.12, .8, tone)))
    const aa = fxaa(vec4(graded, float(1)))

    this.effects.outputColorTransform = false
    this.effects.outputNode = aa
    this.set(settings)
  }

  set(s: Settings) {
    this.settings = s
    const { scene } = this.city
    const sun = this.sun, eco = s.quality === 'Eco'
    if (s.period !== this.period || s.quality !== this.quality) {
      this.period = s.period; this.quality = s.quality
      const sky = skies[s.period]
      this.sky?.dispose()
      this.sky = skyTexture(s.period, eco ? 256 : s.quality === 'High' ? 2048 : 1024)
      scene.environment = this.sky
      scene.background = this.sky
      scene.environmentIntensity = s.period === 'day' ? .78 : .95
      this.sunOffset.copy(sunVector(s.period)).multiplyScalar(800)
      sun.color.set(sky.sun); sun.intensity = sky.light
      this.fill.color.set(s.period === 'dusk' ? 0xb8cbff : s.period === 'night' ? 0x6c89c9 : 0xdaf0ff)
      this.fill.intensity = sky.fill
      this.fill.groundColor.set(s.period === 'night' ? 0x38334a : s.period === 'dusk' ? 0x946858 : 0xd2a37c)
      hazeTint.value.set(sky.haze); sunTint.value.set(sky.sun); sunDirection.value.copy(sunVector(s.period))
      this.renderer.toneMappingExposure = sky.exposure
      this.city.lighting(sky.night)
      this.harbor.light(s.period)
      this.glow.strength.value = .075 + .105 * sky.night
      const resolution = s.quality === 'High' ? 4096 : 2048
      sun.shadow.mapSize.setScalar(resolution)
    }
    sun.castShadow = s.shadows && !eco
    this.renderer.shadowMap.enabled = sun.castShadow
    this.resize()
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight
    const quality = this.settings.quality
    const dpr = quality === 'Eco' ? Math.min(1, 826 / w) : quality === 'High' ? Math.min(1.75, devicePixelRatio) : Math.min(1.3, devicePixelRatio, 1920 / w)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  render(aerial: boolean) {
    const v = this.camera.position
    const quality = this.settings.quality
    const span = aerial ? 620 : quality === 'High' ? 152 : 118
    hazeDensity.value = aerial ? .00045 : quality === 'Eco' && v.y < 80 ? .0023 : .00108
    this.aoStrength.value = aerial ? .18 : quality === 'High' ? .6 : .5
    if (this.span !== span) {
      const shadow = this.sun.shadow.camera
      shadow.left = shadow.bottom = -span
      shadow.right = shadow.top = span
      shadow.updateProjectionMatrix()
      this.span = span
    }
    const anchor = this.sun.target.position
    if (aerial) anchor.set(0, 20, 0)
    else {
      const dir = this.sunOffset.clone().normalize()
      const right = new T.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right)
      const texel = 2 * span / this.sun.shadow.mapSize.x
      const snap = (n: number) => Math.round(n / texel) * texel
      anchor.copy(right).multiplyScalar(snap(v.dot(right))).addScaledVector(up, snap(v.dot(up))).addScaledVector(dir, v.dot(dir))
    }
    this.sun.position.copy(anchor).add(this.sunOffset)
    this.city.detailAt(v.x, v.y, v.z, quality === 'Eco' ? 68 : quality === 'High' ? 260 : 165)
    this.harbor.reflect(quality !== 'Eco' && (aerial || v.z > 155))
    this.renderer.info.reset()
    if (this.settings.bloom && quality !== 'Eco') this.effects.render()
    else this.renderer.render(this.city.scene, this.camera)
  }

  dispose() {
    
    this.effects.dispose(); this.beauty.dispose(); this.glow.dispose(); this.gtao.dispose()
    this.harbor.dispose(); this.sky?.dispose(); this.sun.shadow.dispose()
  }
}
