/// <reference types="@webgpu/types" />
import { REVISION, WebGPURenderer } from 'three/webgpu'

export const revision = REVISION
export type Capability = { available: boolean; gpu: string; software: boolean; reason?: string }

async function adapter() {
  if (!window.isSecureContext) throw new Error('WebGPU needs a secure connection. Open the city on HTTPS or localhost.')
  if (!navigator.gpu) throw new Error('This browser does not expose WebGPU. Try a current version of Chrome, Edge or Safari on a supported device.')
  const result = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
  if (!result) throw new Error('No WebGPU adapter is available. Check hardware acceleration, update the graphics driver or try a supported device.')
  return result
}

export function errorText(err: unknown) {
  return err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err)
}

export async function capability(): Promise<Capability> {
  try {
    const gpu = await adapter()
    const info = gpu.info
    const description = [info?.vendor, info?.architecture, info?.description].filter(Boolean).join(' ')
    const software = !!info?.isFallbackAdapter || /swiftshader|software|llvmpipe/i.test(description)
    return { available: true, gpu: description || (software ? 'Software adapter' : 'Not disclosed'), software }
  } catch (error) {
    return { available: false, gpu: 'Unavailable', software: false, reason: errorText(error) }
  }
}

export async function openRenderer(canvas: HTMLCanvasElement, onFailure: (reason: string) => void) {
  const gpu = await adapter()
  const context = canvas.getContext('webgpu')
  if (!context) throw new Error('Unable to acquire a WebGPU canvas context.')
  const device = await gpu.requestDevice()
  const renderer = new WebGPURenderer({ canvas, context, device, alpha: false, reversedDepthBuffer: true })
  // r188 installs a private WebGL fallback even when passed an explicit device.
  // Fail closed, then independently verify the initialized backend and device.
  Object.assign(renderer, { _getFallback: null })
  renderer.onDeviceLost = info => onFailure(`WebGPU device lost: ${errorText(info)}`)
  renderer.onError = info => onFailure(`WebGPU validation error: ${errorText(info)}`)
  try {
    await renderer.init()
    const backend = renderer.backend as typeof renderer.backend & { isWebGPUBackend?: boolean; device?: GPUDevice }
    if (backend.isWebGPUBackend !== true || backend.device !== device) {
      renderer.dispose()
      throw new Error('Three.js did not initialize a WebGPU backend. No alternative renderer will run.')
    }
    return {
      renderer, device,
      get backend() { return renderer.backend === backend && backend.isWebGPUBackend && backend.device === device ? 'WebGPU' : 'Unavailable' },
      dispose() { renderer.dispose(); device.destroy() },
    }
  } catch (err) {
    device.destroy()
    throw err
  }
}

export type GPUView = Awaited<ReturnType<typeof openRenderer>>