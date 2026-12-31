/// <reference types="vite/client" />
import * as T from 'three/webgpu'
import { showWGSL, traceWGSL } from './pathtracer.wgsl'
import { hazeTint } from './atmosphere'
import { ptSources } from './ptSources'
import { STRIDE } from './bvh'
import BvhWorker from './bvh.worker?worker&inline'

const MAX_TRIS = 320_000, TEX = 512

/** Snapshot the visible geometry nearest the camera into flat triangle, material and texture lists. */
export function gather(scene: T.Scene, eye: T.Vector3) {
  const items: { mesh: T.Mesh; matrix: T.Matrix4; tint: T.Color; distance: number }[] = []
  const centre = new T.Vector3()
  scene.updateMatrixWorld()
  scene.traverseVisible(o => {
    const mesh = o as T.InstancedMesh
    if (!mesh.isMesh || mesh.userData.ptSkip || !mesh.geometry.attributes.position) return
    mesh.geometry.boundingSphere ?? mesh.geometry.computeBoundingSphere()
    const sphere = mesh.geometry.boundingSphere!
    for (let i = 0, n = mesh.isInstancedMesh ? mesh.count : 1; i < n; i++) {
      const matrix = new T.Matrix4(), tint = new T.Color(1, 1, 1)
      if (mesh.isInstancedMesh) { mesh.getMatrixAt(i, matrix); matrix.premultiply(mesh.matrixWorld); if (mesh.instanceColor) mesh.getColorAt(i, tint) }
      else matrix.copy(mesh.matrixWorld)
      centre.copy(sphere.center).applyMatrix4(matrix)
      const distance = centre.distanceTo(eye) - sphere.radius * matrix.getMaxScaleOnAxis()
      if (distance < 320) items.push({ mesh, matrix, tint, distance })
    }
  })
  items.sort((a, b) => a.distance - b.distance)

  const data = new Float32Array(MAX_TRIS * STRIDE), mats: number[] = [], ids = new Map<T.Material, number>()
  const maps: T.Texture[] = [], glows: T.Texture[] = []
  const layer = (list: T.Texture[], t?: T.Texture | null) => {
    if (!t?.image || (t as T.DataTexture).isDataTexture) return -1
    let i = list.indexOf(t)
    if (i < 0 && list.length < 64) i = list.push(t) - 1
    return i
  }
  const materialId = (m: any) => {
    let id = ids.get(m)
    if (id !== undefined) return id
    const extra = ptSources.get(m.userData.ptKey), map = extra?.map ?? m.map, emissiveMap = extra?.emissiveMap ?? m.emissiveMap
    const basic = !!m.isMeshBasicMaterial
    const color: T.Color = extra ? new T.Color(1, 1, 1) : m.color ?? new T.Color(1, 1, 1)
    const emit = basic ? color.clone() : (m.emissive?.clone().multiplyScalar(m.emissiveIntensity ?? 1) ?? new T.Color(0))
    if (extra) emit.setScalar(extra.gain.value)
    const base = basic ? new T.Color(0) : color
    id = ids.size; ids.set(m, id)
    mats.push(base.r, base.g, base.b, m.roughness ?? 1, emit.r, emit.g, emit.b, m.metalness ?? 0,
      basic ? -1 : layer(maps, map), layer(glows, basic ? map : emissiveMap), 0, 0)
    return id
  }

  let count = 0
  const p = new T.Vector3(), n = new T.Vector3(), normalMatrix = new T.Matrix3()
  for (const { mesh, matrix, tint } of items) {
    const g = mesh.geometry, { position, normal, uv, color } = g.attributes
    const index = g.index, total = index ? index.count : position.count
    normalMatrix.getNormalMatrix(matrix)
    const groups = Array.isArray(mesh.material) ? g.groups : [{ start: 0, count: total, materialIndex: 0 }]
    for (const group of groups) {
      const m = (Array.isArray(mesh.material) ? mesh.material[group.materialIndex!] : mesh.material) as any
      if (!m?.visible || (m.transparent && (m.opacity < .9 || m.depthWrite === false))) continue
      const id = materialId(m), map = ptSources.get(m.userData.ptKey)?.map ?? m.map ?? m.emissiveMap
      map?.updateMatrix()
      const end = Math.min(total, group.start + group.count)
      for (let f = group.start; f + 2 < end && count < MAX_TRIS; f += 3, count++) {
        const o = count * STRIDE
        for (let k = 0; k < 3; k++) {
          const v = index ? index.getX(f + k) : f + k
          p.fromBufferAttribute(position, v).applyMatrix4(matrix).toArray(data, o + k * 4)
          if (normal) n.fromBufferAttribute(normal, v).applyMatrix3(normalMatrix).normalize().toArray(data, o + 12 + k * 4)
          if (uv) {
            const t = new T.Vector2(uv.getX(v), uv.getY(v))
            if (map) t.applyMatrix3(map.matrix)
            // uvs are packed into the unused w lanes
            data[o + 3 + k * 8] = t.x; data[o + 7 + k * 8] = map?.flipY ? 1 - t.y : t.y
          }
        }
        const vc = m.vertexColors && color ? index ? index.getX(f) : f : -1
        data.set([tint.r * (vc < 0 ? 1 : color.getX(vc)), tint.g * (vc < 0 ? 1 : color.getY(vc)), tint.b * (vc < 0 ? 1 : color.getZ(vc)), id], o + 24)
      }
    }
    if (count >= MAX_TRIS) break
  }
  return { data, count, mats: new Float32Array(mats), maps, glows }
}

/** Progressive WebGPU path tracer ("photo mode"), drawn on an overlay canvas using the game's device. */
export function createPathTracer(source: HTMLCanvasElement, device: GPUDevice, scene: T.Scene, camera: T.PerspectiveCamera, renderer: T.WebGPURenderer) {
  const canvas = document.createElement('canvas')
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', display: 'none' })
  const label = document.createElement('div')
  Object.assign(label.style, { position: 'absolute', left: '50%', bottom: '150px', transform: 'translateX(-50%)', padding: '6px 14px', borderRadius: '99px', background: '#0009', color: '#fff', font: '12px system-ui', pointerEvents: 'none', display: 'none', zIndex: '5' })
  source.after(canvas, label)
  const context = canvas.getContext('webgpu')!, format = navigator.gpu.getPreferredCanvasFormat()
  context.configure({ device, format, alphaMode: 'opaque' })

  // compiled in the background when the city starts, so pressing O does not wait for shaders
  const module = device.createShaderModule({ code: showWGSL })
  let trace: GPUComputePipeline, show: GPURenderPipeline
  const compiled = Promise.all([
    device.createComputePipelineAsync({ layout: 'auto', compute: { module: device.createShaderModule({ code: traceWGSL }), entryPoint: 'main' } }),
    device.createRenderPipelineAsync({ layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format }] } }),
  ]).then(([a, b]) => { trace = a; show = b })
  const uniforms = device.createBuffer({ size: 128, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const viewS = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const viewR = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat' })

  let owned: (GPUBuffer | GPUTexture)[] = []
  let binds: [GPUBindGroup, GPUBindGroup] | undefined
  let active = false, frame = 0, width = 1, height = 1, aperture = 0, triangles = 0
  let token = 0, band = 0, bands = 4, busy = false, worker: Worker | undefined

  const storage = (data: Float32Array | number) => {
    const size = typeof data === 'number' ? data : Math.max(48, data.byteLength)
    const b = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })
    if (typeof data !== 'number') device.queue.writeBuffer(b, 0, data as Float32Array<ArrayBuffer>)
    owned.push(b); return b
  }
  const textureArray = (list: T.Texture[]) => {
    const t = device.createTexture({ size: [TEX, TEX, Math.max(2, list.length)], format: 'rgba8unorm-srgb', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT })
    const scratch = new OffscreenCanvas(TEX, TEX), ctx = scratch.getContext('2d')!
    list.forEach((map, z) => {
      ctx.clearRect(0, 0, TEX, TEX); ctx.drawImage(map.image as CanvasImageSource, 0, 0, TEX, TEX)
      device.queue.copyExternalImageToTexture({ source: scratch }, { texture: t, origin: [0, 0, z] }, [TEX, TEX])
    })
    owned.push(t); return t
  }
  const release = () => { owned.forEach(o => o.destroy()); owned = []; binds = undefined }

  async function load() {
    const mine = token
    release()
    await compiled
    // let the "preparing" label paint first
    await new Promise(resolve => setTimeout(resolve, 30))
    if (mine !== token) return
    width = Math.max(1, Math.min(1920, Math.round(source.clientWidth * Math.min(devicePixelRatio, 1.5))))
    height = Math.max(1, Math.round(width * source.clientHeight / source.clientWidth))
    canvas.width = width; canvas.height = height
    const scan = gather(scene, camera.position)
    worker = new BvhWorker()
    const bvh = await new Promise<{ tris: Float32Array; nodes: Float32Array }>((resolve, reject) => {
      worker!.onmessage = e => resolve(e.data); worker!.onerror = reject
      worker!.postMessage({ data: scan.data, count: scan.count }, [scan.data.buffer])
    })
    worker.terminate()
    if (mine !== token) return
    triangles = scan.count
    const env = scene.environment as T.DataTexture, image = env.image as { width: number; height: number; data: Uint16Array<ArrayBuffer> }
    const sky = device.createTexture({ size: [image.width, image.height], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST })
    device.queue.writeTexture({ texture: sky }, image.data, { bytesPerRow: image.width * 8 }, [image.width, image.height])
    owned.push(sky)
    const accum = storage(width * height * 16), gbuf = storage(width * height * 16)
    const res = [{ buffer: uniforms }, { buffer: storage(bvh.tris) }, { buffer: storage(bvh.nodes) }, { buffer: storage(scan.mats) }, { buffer: accum }, { buffer: gbuf },
      textureArray(scan.maps).createView({ dimension: '2d-array' }), textureArray(scan.glows).createView({ dimension: '2d-array' }), sky.createView(), sampler]
    binds = [
      device.createBindGroup({ layout: trace.getBindGroupLayout(0), entries: res.map((resource, binding) => ({ binding, resource })) }),
      device.createBindGroup({ layout: show.getBindGroupLayout(0), entries: [{ buffer: viewS }, { buffer: accum }, { buffer: gbuf }, { buffer: viewR }].map((resource, binding) => ({ binding, resource })) }),
    ]
    device.queue.writeBuffer(viewR, 0, new Float32Array([width, height, 0, 0]))
    frame = 0; band = 0
  }

  function toggle(on = !active) {
    if (on === active) return
    active = on; token++
    canvas.style.display = label.style.display = active ? 'block' : 'none'
    canvas.style.opacity = '0'
    if (!active) { worker?.terminate(); return release() }
    label.textContent = 'Preparing photo… move or click to cancel'
    load().catch(err => { console.error(err); toggle(false) })
  }
  const leave = /^(Key[WASDVCMEFTXQ]|Arrow|Space|Escape)/
  const key = (e: KeyboardEvent) => {
    if (e.repeat || (e.target as HTMLElement)?.tagName === 'INPUT') return
    if (e.code === 'KeyO') toggle()
    else if (!active) return
    else if (leave.test(e.code)) toggle(false)
    else if (e.code === 'Comma' || e.code === 'Period') { aperture = T.MathUtils.clamp(aperture + (e.code === 'Period' ? .01 : -.01), 0, .2); frame = 0; band = 0 }
  }
  const exit = () => toggle(false)
  window.addEventListener('keydown', key, true)
  window.addEventListener('pointerdown', exit, true)
  window.addEventListener('resize', exit)

  function render() {
    // one slice at a time: never queue more GPU work until the last slice has finished
    if (!binds || busy) return
    camera.updateMatrixWorld()
    const e = camera.matrixWorld.elements
    let sun: T.DirectionalLight | undefined
    scene.traverse(o => { if ((o as T.DirectionalLight).isDirectionalLight) sun ??= o as T.DirectionalLight })
    const dir = sun!.position.clone().sub(sun!.target.position).normalize()
    const c = sun!.color.clone().multiplyScalar(sun!.intensity), haze = hazeTint.value
    const tan = Math.tan(T.MathUtils.degToRad(camera.getEffectiveFOV()) / 2), aspect = width / height
    const focus = Math.max(2, scene.userData.ptFocus ?? 8)
    device.queue.writeBuffer(uniforms, 0, new Float32Array([
      e[12], e[13], e[14], aperture,
      e[0] * tan * aspect, e[1] * tan * aspect, e[2] * tan * aspect, Math.floor(band * height / bands / 8) * 8,
      e[4] * tan, e[5] * tan, e[6] * tan, 0,
      -e[8], -e[9], -e[10], focus,
      dir.x, dir.y, dir.z, .012,
      c.r, c.g, c.b, scene.environmentIntensity,
      haze.r, haze.g, haze.b, performance.now() / 1000,
      width, height, frame, .00108,
    ]))
    const samples = Math.max(1, frame)
    device.queue.writeBuffer(viewS, 0, new Float32Array([width, height, samples, renderer.toneMappingExposure]))
    const encoder = device.createCommandEncoder()
    if (frame < 2000) {
      const pass = encoder.beginComputePass()
      pass.setPipeline(trace); pass.setBindGroup(0, binds![0]); pass.dispatchWorkgroups(Math.ceil(width / 8), Math.ceil(height / bands / 8) + 1); pass.end()
      if (++band >= bands) { band = 0; frame++ }
    }
    const draw = encoder.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }] })
    draw.setPipeline(show); draw.setBindGroup(0, binds![1]); draw.draw(3); draw.end()
    device.queue.submit([encoder.finish()])
    busy = true
    const started = performance.now()
    void device.queue.onSubmittedWorkDone().then(() => {
      busy = false
      const ms = performance.now() - started
      // retune only between full samples so no rows are skipped
      if (band === 0) bands = T.MathUtils.clamp(ms > 40 ? bands + 2 : ms < 22 ? bands - 1 : bands, 1, 32)
    })
    // keep the live frame on screen until the photo is clean enough to show
    canvas.style.transition = 'opacity .6s'
    if (frame >= 6) canvas.style.opacity = '1'
    label.textContent = `Photo mode · ${frame} samples · ${(triangles / 1000).toFixed(0)}k triangles · , . blur · move or click to exit`
  }

  return {
    get active() { return active },
    render,
    dispose() { toggle(false); window.removeEventListener('keydown', key, true); window.removeEventListener('pointerdown', exit, true); window.removeEventListener('resize', exit); release(); uniforms.destroy(); viewS.destroy(); viewR.destroy(); canvas.remove(); label.remove() },
  }
}
