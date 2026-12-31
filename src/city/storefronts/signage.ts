import * as T from 'three'
import type { City } from '../geometry'

export type Paint = (g: CanvasRenderingContext2D, W: number, H: number, redraw: () => void) => void

export function load(url: string, done: (img: HTMLImageElement) => void, fail?: () => void) {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.width = img.height = 256
  img.onload = () => done(img)
  if (fail) img.onerror = () => fail()
  img.src = url
}
export function cover(g: CanvasRenderingContext2D, img: HTMLImageElement, W: number, H: number) {
  const k = Math.max(W / img.naturalWidth, H / img.naturalHeight)
  g.drawImage(img, (W - img.naturalWidth * k) / 2, (H - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k)
}
/** Canvas-backed vertical plane in world space. */
export function panel(c: City, w: number, h: number, x: number, y: number, z: number, yaw: number, paint: Paint, transparent = false) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024; canvas.height = Math.round(1024 * h / w)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: texture, toneMapped: false, color: 0xd0d0d0, transparent, alphaTest: transparent ? .05 : 0 }))
  mesh.position.set(x, y, z); mesh.rotation.y = yaw
  c.scene.add(mesh)
  c.onDispose(() => texture.dispose())
  paint(canvas.getContext('2d')!, canvas.width, canvas.height, () => { texture.needsUpdate = true })
}
