import { build } from './bvh'

self.onmessage = (e: MessageEvent<{ data: Float32Array; count: number }>) => {
  const out = build(e.data.data, e.data.count)
  self.postMessage(out, { transfer: [out.tris.buffer, out.nodes.buffer] })
}
