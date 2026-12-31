export const STRIDE = 28

/** Binned surface-area-heuristic BVH. Returns node data and the triangles in leaf order. */
export function build(src: Float32Array, count: number) {
  const lo = new Float32Array(count * 3), hi = new Float32Array(count * 3), order = new Uint32Array(count)
  for (let i = 0; i < count; i++) {
    order[i] = i
    for (let a = 0; a < 3; a++) {
      const o = i * STRIDE + a, x = src[o], y = src[o + 4], z = src[o + 8]
      lo[i * 3 + a] = Math.min(x, y, z); hi[i * 3 + a] = Math.max(x, y, z)
    }
  }
  const buffer = new ArrayBuffer(Math.max(1, count) * 2 * 32), f = new Float32Array(buffer), u = new Uint32Array(buffer)
  const area = (b: number[]) => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x < 0 ? 0 : x * y + y * z + z * x }
  const empty = () => [1e30, 1e30, 1e30, -1e30, -1e30, -1e30]
  const grow = (b: number[], c: number[]) => { for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], c[a]); b[a + 3] = Math.max(b[a + 3], c[a + 3]) } }
  const boxOf = (t: number) => [lo[t * 3], lo[t * 3 + 1], lo[t * 3 + 2], hi[t * 3], hi[t * 3 + 1], hi[t * 3 + 2]]
  let used = 1
  const todo = [[0, 0, count, 0]]
  while (todo.length) {
    const [node, start, end, depth] = todo.pop()!
    const box = empty(), mid = empty()
    for (let i = start; i < end; i++) {
      const b = boxOf(order[i]); grow(box, b)
      const c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]; grow(mid, [...c, ...c])
    }
    f.set(box.slice(0, 3), node * 8); f.set(box.slice(3), node * 8 + 4)
    const extent = [0, 1, 2].map(a => mid[a + 3] - mid[a]), axis = extent.indexOf(Math.max(...extent))
    if (end - start <= 4 || depth > 44 || extent[axis] <= 0) { u[node * 8 + 3] = start; u[node * 8 + 7] = end - start; continue }
    const bin = (t: number) => Math.min(11, ((lo[t * 3 + axis] + hi[t * 3 + axis]) / 2 - mid[axis]) / extent[axis] * 12 | 0)
    const bins = Array.from({ length: 12 }, () => ({ n: 0, box: empty() }))
    for (let i = start; i < end; i++) { const b = bins[bin(order[i])]; b.n++; grow(b.box, boxOf(order[i])) }
    let best = 0, cost = Infinity
    for (let s = 1; s < 12; s++) {
      const l = empty(), r = empty(); let nl = 0, nr = 0
      bins.forEach((b, i) => { grow(i < s ? l : r, b.box); if (i < s) nl += b.n; else nr += b.n })
      const c = area(l) * nl + area(r) * nr
      if (nl && nr && c < cost) { cost = c; best = s }
    }
    let m = start
    for (let i = start; i < end; i++) if (bin(order[i]) < best) { const k = order[i]; order[i] = order[m]; order[m++] = k }
    u[node * 8 + 3] = used; u[node * 8 + 7] = 0
    todo.push([used, start, m, depth + 1], [used + 1, m, end, depth + 1]); used += 2
  }
  const tris = new Float32Array(Math.max(1, count) * STRIDE)
  order.forEach((t, i) => tris.set(src.subarray(t * STRIDE, (t + 1) * STRIDE), i * STRIDE))
  return { tris, nodes: new Float32Array(buffer, 0, used * 8) }
}

