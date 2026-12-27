export class Controls {
  keys = new Set<string>()
  dx = 0
  dz = 0
  handbrakeTouch = false
  private active = false
  private drag?: { id: number; x: number; y: number; moved: boolean }
  private handlers = new AbortController()
  constructor(private canvas: HTMLCanvasElement, look: (dx: number, dy: number) => void, zoom: (delta: number) => void, press: (key: string) => void) {
    const opt = { signal: this.handlers.signal }
    window.addEventListener('keydown', e => {
      if (!this.active || e.altKey || e.ctrlKey || e.metaKey) return
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
      if (!e.repeat) press(e.code)
      this.keys.add(e.code)
    }, opt)
    window.addEventListener('keyup', e => this.keys.delete(e.code), opt)
    window.addEventListener('blur', () => this.clear(), opt)
    canvas.addEventListener('wheel', e => { if (this.active) zoom(e.deltaY) }, opt)
    canvas.addEventListener('pointerdown', e => {
      if (!this.active || document.pointerLockElement || this.drag) return
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
      canvas.setPointerCapture(e.pointerId)
    }, opt)
    canvas.addEventListener('pointermove', e => {
      if (!this.active || !this.drag || this.drag.id !== e.pointerId) return
      const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y
      if (Math.abs(dx) + Math.abs(dy) > 1) this.drag.moved = true
      this.drag.x = e.clientX; this.drag.y = e.clientY
      look(dx * 1.38, dy * 1.38)
    }, opt)
    document.addEventListener('mousemove', e => {
      if (this.active && document.pointerLockElement === canvas) look(e.movementX, e.movementY)
    }, opt)
    canvas.addEventListener('pointerup', e => {
      if (!this.drag || this.drag.id !== e.pointerId) return
      if (!this.drag.moved && this.active && e.pointerType === 'mouse' && canvas.requestPointerLock) {
        try { canvas.requestPointerLock()?.catch(() => {}) } catch { /* Embedded pages can disallow mouse capture. Drag remains available. */ }
      }
      this.drag = undefined
    }, opt)
    canvas.addEventListener('pointercancel', () => { this.drag = undefined }, opt)
  }
  get forward() { return (Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS'))) + this.dz }
  get right() { return (Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'))) + this.dx }
  get sprint() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || Math.hypot(this.dz, this.dx) > .94 }
  get handbrake() { return this.keys.has('Space') || this.handbrakeTouch }
  enable(enabled: boolean) {
    this.active = enabled
    if (!enabled) this.clear()
  }
  clear() {
    this.keys.clear(); this.drag = undefined; this.dx = this.dz = 0; this.handbrakeTouch = false
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
  dispose() { this.clear(); this.handlers.abort() }
}