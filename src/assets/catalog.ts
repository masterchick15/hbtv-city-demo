import * as T from 'three/webgpu'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export type CityAssetKey = 'crowdCasual' | 'crowdWorker' | 'crowdHiker' | 'trafficSedan' | 'trafficSUV' | 'trafficCoupe' | 'coconutPalm' | 'glassTower'

const paths: Record<CityAssetKey, string> = {
  crowdCasual: '/models/characters/casual-walker.glb',
  crowdWorker: '/models/characters/road-worker.glb',
  crowdHiker: '/models/characters/hiker.glb',
  trafficSedan: '/models/vehicles/black-sedan.glb',
  trafficSUV: '/models/vehicles/black-coupe-suv.glb',
  trafficCoupe: '/models/vehicles/matte-black-coupe.glb',
  coconutPalm: '/models/vegetation/coconut-palm.glb',
  glassTower: '/models/buildings/glass-skyscraper-tower.glb',
}

const loader = new GLTFLoader()
const cache = new Map<CityAssetKey, Promise<GLTF | null>>()
const ready = new Map<CityAssetKey, GLTF>()

export function loadCityAsset(key: CityAssetKey): Promise<GLTF | null> {
  let pending = cache.get(key)
  if (!pending) {
    pending = loader.loadAsync(paths[key]).then(gltf => { ready.set(key, gltf); return gltf }).catch(() => null)
    cache.set(key, pending)
  }
  return pending
}

export function getCityAsset(key: CityAssetKey) { return ready.get(key) }

/** Preload optional, locally licensed GLB assets before world construction. */
export async function preloadCityAssets() {
  const keys: CityAssetKey[] = ['crowdCasual', 'crowdWorker', 'crowdHiker', 'trafficSedan', 'trafficSUV', 'trafficCoupe', 'coconutPalm', 'glassTower']
  await Promise.all(keys.map(loadCityAsset))
}

export function fitModelToHeight(root: T.Object3D, height: number) {
  root.updateMatrixWorld(true)
  const bounds = new T.Box3().setFromObject(root)
  const size = bounds.getSize(new T.Vector3())
  if (size.y > 0) root.scale.multiplyScalar(height / size.y)
  root.updateMatrixWorld(true)
  const grounded = new T.Box3().setFromObject(root)
  root.position.y -= grounded.min.y
  root.traverse(object => {
    if (object instanceof T.Mesh) {
      object.castShadow = true
      object.receiveShadow = true
      object.frustumCulled = true
    }
  })
  return root
}
