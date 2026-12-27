export type SheetPixels = { data: Uint32Array; side: number }

export async function decodePhoto(url: string): Promise<SheetPixels> {
  const image = new Image()
  image.src = url
  await image.decode()
  const paper = document.createElement('canvas')
  paper.width = image.width; paper.height = image.height
  const context = paper.getContext('2d', { willReadFrequently: true })!
  context.drawImage(image, 0, 0)
  const pixels = context.getImageData(0, 0, paper.width, paper.height)
  return { data: new Uint32Array(pixels.data.buffer), side: image.width / 3 }
}

// Fixed-point interpolation in the R/B and G byte lanes of an opaque photo.
function lerp(a: number, b: number, f: number) {
  const rb = (((a & 0xff00ff) * (256 - f) + (b & 0xff00ff) * f) >>> 8) & 0xff00ff
  const g = (((a & 0xff00) * (256 - f) + (b & 0xff00) * f) >>> 8) & 0xff00
  return 0xff000000 | rb | g
}

// Sample a single still cubemap into a flattened photo, including at the poles.
// There is no depth information or world simulation in this viewer.
export function cropPhoto(canvas: HTMLCanvasElement, sheet: SheetPixels, yaw: number, pitch: number, focal: number, moving: boolean) {
  const { side, data } = sheet
  const width = canvas.clientWidth, height = canvas.clientHeight
  if (!width || !height) return
  const ratio = Math.min(moving ? .82 : devicePixelRatio, (moving ? 820 : 2048) / Math.max(width, height))
  const w = Math.ceil(width * ratio), h = Math.ceil(height * ratio)
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  const ctx = canvas.getContext('2d', { alpha: false })!
  const next = ctx.createImageData(w, h), target = new Uint32Array(next.data.buffer)
  const a = Math.sin(yaw), b = Math.cos(yaw), c = Math.cos(pitch), d = Math.sin(pitch)
  const step = 1 / (focal * ratio), stride = side * 3
  let i = 0
  for (let row = 0; row < h; row++) {
    const dy = (h * .5 - row - .5) * step
    const y = dy * c + d, ay = Math.abs(y), depth = dy * d - c
    for (let col = 0; col < w; col++) {
      const dx = (col - w * .5 + .5) * step
      const x = b * dx - a * depth, z = a * dx + b * depth, ax = Math.abs(x), az = Math.abs(z)
      let face, u, v
      if (az >= ax && az >= ay) {
        face = z < 0 ? 0 : 2; u = -x / z; v = -y / az
      } else if (ax >= ay) {
        face = x > 0 ? 1 : 3; u = z / x; v = -y / ax
      } else {
        face = y > 0 ? 4 : 5; u = x / ay; v = -z / y
      }
      const px = Math.min(side - 1.001, Math.max(0, (u + 1) * side * .5 - .5))
      const py = Math.min(side - 1.001, Math.max(0, (v + 1) * side * .5 - .5))
      const base = (face % 3) * side + (face >= 3 ? side * stride : 0)
      if (moving) {
        target[i++] = data[base + Math.round(px) + Math.round(py) * stride]
      } else {
        const p = base + (px | 0) + (py | 0) * stride
        const f = ((px % 1) * 256) | 0, g = ((py % 1) * 256) | 0
        target[i++] = lerp(lerp(data[p], data[p + 1], f), lerp(data[p + stride], data[p + stride + 1], f), g)
      }
    }
  }
  ctx.putImageData(next, 0, 0)
}