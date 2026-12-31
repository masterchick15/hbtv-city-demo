import * as T from 'three/webgpu'
import type { AnimationAction } from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js'
import { loadCityAsset, fitModelToHeight } from './catalog'

type Template = { scene: T.Group; animations: T.AnimationClip[] }
type Actor = {
  root: T.Group
  mixer: T.AnimationMixer
  idle?: AnimationAction
  walk?: AnimationAction
  cheer?: AnimationAction
  active?: AnimationAction
}

/**
 * Near-field crowd renderer. It uses rigged GLB pedestrians for close views,
 * while the existing instanced crowd remains the inexpensive distant LOD.
 */
export class RealisticCrowd {
  private templates: Template[] = []
  private actors = new Map<number, Actor>()
  private usedThisFrame = new Set<number>()
  private readonly maxActors = 48
  private readonly height = 1.72

  constructor(private scene: T.Scene) {
    void this.load()
  }

  private async load() {
    const keys = ['crowdPlayer', 'crowdCasual', 'crowdWorker', 'crowdHiker'] as const
    const loaded = await Promise.all(keys.map(loadCityAsset))
    this.templates = loaded.filter((item): item is GLTF => !!item)
      .map(item => ({ scene: item.scene, animations: item.animations }))
  }

  beginFrame() {
    this.usedThisFrame.clear()
    for (const actor of this.actors.values()) actor.root.visible = false
  }

  place(key: number, x: number, y: number, z: number, yaw: number, moving: boolean, dt: number, cheering = false) {
    if (!this.templates.length) return false
    let actor = this.actors.get(key)
    if (!actor) {
      // Recycle a hidden actor that has not already been assigned this frame.
      const reusable = [...this.actors.entries()].find(([oldKey, candidate]) =>
        !candidate.root.visible && !this.usedThisFrame.has(oldKey))
      if (reusable) {
        this.actors.delete(reusable[0])
        actor = reusable[1]
        this.actors.set(key, actor)
      } else {
        if (this.actors.size >= this.maxActors) return false
        const template = this.templates[Math.abs(key) % this.templates.length]
        const model = cloneSkeleton(template.scene) as T.Group
        fitModelToHeight(model, this.height)
        const root = new T.Group()
        root.add(model)
        root.traverse(object => {
          if (object instanceof T.Mesh) {
            object.castShadow = true
            object.receiveShadow = true
          }
        })
        const mixer = new T.AnimationMixer(model)
        const idleClip = template.animations.find(clip => /idle|stand|breath/i.test(clip.name)) ?? template.animations[0]
        const walkClip = template.animations.find(clip => /walk|run|jog/i.test(clip.name))
        const cheerClip = template.animations.find(clip => /wave|cheer|celebrat/i.test(clip.name))
        actor = { root, mixer }
        if (idleClip) {
          actor.idle = mixer.clipAction(idleClip)
          actor.idle.play()
          actor.active = actor.idle
        }
        if (walkClip) actor.walk = mixer.clipAction(walkClip)
        if (cheerClip) actor.cheer = mixer.clipAction(cheerClip)
        this.actors.set(key, actor)
        this.scene.add(root)
      }
    }

    this.usedThisFrame.add(key)
    actor.root.visible = true
    actor.root.position.set(x, y, z)
    actor.root.rotation.y = yaw
    const next = cheering ? (actor.cheer ?? actor.idle) : moving ? (actor.walk ?? actor.idle) : actor.idle
    if (next && next !== actor.active) {
      next.reset().fadeIn(.22).play()
      actor.active?.fadeOut(.22)
      actor.active = next
    }
    if (actor.walk) actor.walk.timeScale = moving ? 1 : .85
    actor.mixer.update(dt)
    return true
  }

  dispose() {
    for (const actor of this.actors.values()) {
      actor.mixer.stopAllAction()
      actor.root.removeFromParent()
    }
    this.actors.clear()
  }
}
