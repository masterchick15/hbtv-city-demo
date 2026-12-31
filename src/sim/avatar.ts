import * as T from 'three/webgpu'
import type { AnimationAction, Material } from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js'
import type { City } from '../city/geometry'
import { COLORS, DEFAULT_LOOK, type Look, normalizeLook } from '../online/looks'
import type { DrivableCar } from './vehicles'
import { CHARACTER_MODEL_URL } from '../character/config'

type CharacterAsset = { scene: T.Group; animations: GLTF['animations'] }

/**
 * Renders the authored player.glb character.
 *
 * The GLB is loaded once, while each player gets a skeleton-safe clone and
 * private material instances. This prevents one player's outfit edits from
 * changing every other player in the multiplayer room.
 */
export class Avatar {
  private static assetPromise?: Promise<CharacterAsset>
  readonly root = new T.Group()
  private readonly shadow: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
  private readonly scene: T.Scene
  private model?: T.Group
  private mixer?: T.AnimationMixer
  private readonly actions = new Map<string, AnimationAction>()
  private activeAction?: AnimationAction
  private disposed = false
  private currentLook: Look
  /** Resolves true when the modular GLB has been loaded and attached. */
  readonly ready: Promise<boolean>
  loadError?: Error

  constructor(city: City, look: Look = DEFAULT_LOOK) {
    this.scene = city.scene
    this.currentLook = look
    this.shadow = new T.Mesh(
      new T.PlaneGeometry(1.54, 1.05).rotateX(-Math.PI / 2),
      city.palette.m.shade.clone(),
    )
    this.shadow.material.color.set(0x171923)
    this.shadow.renderOrder = 2
    this.scene.add(this.root, this.shadow)
    this.ready = this.load()
  }

  private static loadAsset() {
    Avatar.assetPromise ??= new GLTFLoader().loadAsync(CHARACTER_MODEL_URL)
      .then(gltf => ({ scene: gltf.scene, animations: gltf.animations }))
    return Avatar.assetPromise
  }

  private async load(): Promise<boolean> {
    try {
      const asset = await Avatar.loadAsset()
      if (this.disposed) return

      const model = cloneSkeleton(asset.scene) as T.Group
      const bounds = new T.Box3().setFromObject(model)
      const size = bounds.getSize(new T.Vector3())
      if (size.y <= 0) throw new Error('male-character-modular.glb has invalid character bounds')

      // Normalize the imported asset to the city's 1.82 m character scale.
      model.scale.setScalar(1.82 / size.y)
      // The authored GLB faces +Z, while HBTV's movement/camera convention
      // treats -Z as forward. Rotate the imported model, not the gameplay yaw,
      // so movement direction and network yaw remain consistent.
      model.rotation.y = Math.PI
      const normalizedBounds = new T.Box3().setFromObject(model)
      model.position.y -= normalizedBounds.min.y

      model.traverse(object => {
        if (!(object instanceof T.Mesh)) return
        object.castShadow = true
        object.receiveShadow = true
        object.frustumCulled = false

        // SkeletonUtils clones bones, but materials are shared by default.
        // Clone them so each player can have independent clothes and hair colors.
        const cloneMaterial = (material: Material) => material.clone()
        if (Array.isArray(object.material)) object.material = object.material.map(cloneMaterial)
        else object.material = cloneMaterial(object.material)
      })

      this.root.add(model)
      this.model = model
      this.mixer = new T.AnimationMixer(model)
      for (const clip of asset.animations) {
        const action = this.mixer.clipAction(clip)
        if (/^jump/i.test(clip.name)) {
          action.setLoop(T.LoopOnce, 1)
          action.clampWhenFinished = true
        }
        this.actions.set(clip.name.toLowerCase(), action)
      }
      this.applyLook(this.currentLook)
      this.play('idle', 'stand', 'breath')
      return true
    } catch (error) {
      this.loadError = error instanceof Error ? error : new Error(String(error))
      console.error(`[PlayerAvatar] Failed to load ${CHARACTER_MODEL_URL}`, error)
      return false
    }
  }

  /** Apply material-based customization to this character instance. */
  restyle(look: Look) {
    this.currentLook = look
    this.applyLook(look)
  }

  private applyLook(input: Look) {
    if (!this.model) return
    const look = normalizeLook(input)
    const groups = [
      { prefix: 'Upper_', selected: look.upper },
      { prefix: 'Lower_', selected: look.lower },
      { prefix: 'Shoes_', selected: look.shoes },
      { prefix: 'Hair_', selected: look.hairstyle },
    ] as const
    const names = [
      ['Upper_TShirt', 'Upper_Polo', 'Upper_Hoodie', 'Upper_Bomber', 'Upper_ButtonUp', 'Upper_SportsJersey'],
      ['Lower_SlimJeans', 'Lower_StraightJeans', 'Lower_FormalTrousers', 'Lower_Cargo', 'Lower_Joggers', 'Lower_Shorts'],
      ['Shoes_Lifestyle', 'Shoes_Running', 'Shoes_Basketball', 'Shoes_Formal', 'Shoes_Casual', 'Shoes_Boots'],
      ['Hair_Textured', 'Hair_SidePart', 'Hair_SlickBack', 'Hair_Messy', 'Hair_MediumLayered', 'Hair_CrewCut'],
    ]
    groups.forEach((group, category) => names[category].forEach((name, index) => {
      const node = this.model!.getObjectByName(name)
      if (node) node.visible = index === group.selected
    }))

    // Keep the body parts needed by the selected outfit visible.
    const lowerName = names[1][look.lower]
    const bodyShins = this.model.getObjectByName('Body_Shins')
    if (bodyShins) bodyShins.visible = lowerName === 'Lower_Shorts'
    const scalp = this.model.getObjectByName('Scalp_Base')
    if (scalp) scalp.visible = look.hairstyle !== 0

    const materialColors: Record<string, number> = {
      MAT_UPPER: COLORS[look.upperColor], MAT_LOWER: COLORS[look.lowerColor],
      MAT_SHOES: COLORS[look.shoesColor], MAT_SHOES_GLOSS: COLORS[look.shoesColor],
      MAT_HAIR: COLORS[look.hairColor],
    }
    this.model.traverse(object => {
      if (!(object instanceof T.Mesh)) return
      const list = Array.isArray(object.material) ? object.material : [object.material]
      for (const material of list) {
        const hex = materialColors[material.name]
        const color = (material as Material & { color?: T.Color }).color
        if (hex !== undefined && color) color.setHex(hex)
      }
    })
  }

  private findAction(...patterns: RegExp[]) {
    for (const [name, action] of this.actions) if (patterns.some(pattern => pattern.test(name))) return action
    return undefined
  }

  private play(...patterns: string[]) {
    const next = this.findAction(...patterns.map(pattern => new RegExp(pattern, 'i')))
    if (!next || next === this.activeAction) return
    next.reset().fadeIn(.18).play()
    this.activeAction?.fadeOut(.18)
    this.activeAction = next
  }

  updateDriving(dt: number, car: DrivableCar, visible = true) {
    if (this.root.parent !== car.group) car.group.add(this.root)
    this.root.position.set(-.38, car.spec.seatY - 1.58, car.spec.seatZ)
    this.root.rotation.set(0, 0, 0)
    this.root.visible = visible
    this.shadow.visible = false

    // This asset has no driving/seated clip. Keep the GLB identity rather than
    // reverting to the old procedural body; a dedicated seated clip can be added later.
    this.model && (this.model.visible = visible)
    this.play('drive', 'steer', 'sit', 'idle')
    this.mixer?.update(dt)
  }

  update(dt: number, position: T.Vector3, floor: number, yaw: number, speed: number, active: boolean) {
    if (this.root.parent !== this.scene) this.scene.add(this.root)

    this.root.visible = active
    this.shadow.visible = active
    if (!active) return

    this.root.position.copy(position)
    this.root.rotation.y = -yaw
    this.shadow.position.set(position.x, floor + .023, position.z)

    const airborne = position.y - floor > .06
    if (airborne) this.play('jump')
    else if (speed > 7.5) this.play('sprint')
    else if (speed > 5.1) this.play('run')
    else if (speed > .35) this.play('walk')
    else this.play('idle', 'stand', 'breath')

    const action = this.activeAction
    if (action) {
      if (/walk/i.test(action.getClip().name)) action.timeScale = T.MathUtils.clamp(speed / 2.2, .75, 1.6)
      else if (/run|sprint/i.test(action.getClip().name)) action.timeScale = T.MathUtils.clamp(speed / 5.5, .75, 1.5)
    }
    this.mixer?.update(dt)
  }

  remove() {
    if (this.disposed) return
    this.disposed = true
    this.mixer?.stopAllAction()
    this.root.removeFromParent()
    this.shadow.removeFromParent()
    this.shadow.geometry.dispose()
    this.shadow.material.dispose()
    this.model?.traverse(object => {
      if (!(object instanceof T.Mesh)) return
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach(material => material.dispose())
    })
  }
}
