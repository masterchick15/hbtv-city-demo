import type * as T from 'three/webgpu'

/** Textures hidden inside node graphs. Keyed by string because material.clone() JSON-copies userData. */
export const ptSources = new Map<string, { map: T.Texture; emissiveMap: T.Texture; gain: { value: number } }>()
