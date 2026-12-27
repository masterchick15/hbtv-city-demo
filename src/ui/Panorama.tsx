import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Info, LoaderCircle, Map as City, Minus, Plus, RefreshCw, Rotate3d } from 'lucide-react'
import { clamp, districts } from '../city/plan'
import { photos } from './views'
import { cropPhoto, decodePhoto, type SheetPixels } from './photoCanvas'

const viewport = () => Math.max(window.innerWidth * .45, window.innerHeight * .71)

// Each sheet contains six still images from a single point in the WebGPU scene.
export function Panorama({ id, change, back, map, info, museum, unavailable }: {
  id: string; change: (id: string) => void; back: () => void; map: () => void; info: () => void; museum: () => void; unavailable: boolean
}) {
  const index = Math.max(0, photos.findIndex(p => p.id === id))
  const image = photos[index]
  const [loaded, ready] = useState('')
  const [broken, failure] = useState(false)
  const [focal, perspective] = useState(viewport)
  const [zoom, magnify] = useState(1)
  const [yaw, turn] = useState(0)
  const [pitch, tilt] = useState(image.pitch)
  const pointer = useRef<{ x: number; y: number; id: number } | null>(null)
  const paper = useRef<HTMLCanvasElement>(null)
  const sheet = useRef<SheetPixels | null>(null)
  const url = `/views/${image.id}.webp`
  function reset() { turn(0); tilt(image.pitch); magnify(1) }
  function next(n: number) { change(photos[(index + n + photos.length) % photos.length].id) }
  function scale(f: number) { magnify(z => clamp(z * f, .82, 2.55)) }
  function look(x: number, y: number) {
    turn(t => t + x)
    tilt(t => clamp(t + y, -1.52, 1.52))
  }
  function move(e: PointerEvent) {
    const drag = pointer.current
    if (!drag || drag.id !== e.pointerId) return
    look((drag.x - e.clientX) / (focal * zoom), (e.clientY - drag.y) / (focal * zoom))
    drag.x = e.clientX; drag.y = e.clientY
  }
  useEffect(() => {
    const resize = () => perspective(viewport())
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return
      switch (e.code) {
        case 'KeyA': case 'ArrowLeft': look(-.082,0); break
        case 'KeyD': case 'ArrowRight': look(.082,0); break
        case 'KeyW': case 'ArrowUp': look(0,.065); break
        case 'KeyS': case 'ArrowDown': look(0,-.065); break
      }
    }
    window.addEventListener('resize', resize); window.addEventListener('keydown', key)
    return () => { window.removeEventListener('resize', resize); window.removeEventListener('keydown', key) }
  }, [])
  useEffect(() => {
    reset(); failure(false)
    let current = true
    decodePhoto(url).then(photo => {
      if (current) { sheet.current = photo; ready(url) }
    }).catch(() => { if (current) failure(true) })
    return () => { current = false }
  }, [url])
  const distance = focal * zoom
  useEffect(() => {
    if (loaded !== url || !paper.current || !sheet.current) return
    const canvas = paper.current, pixels = sheet.current
    const paint = (moving: boolean) => cropPhoto(canvas, pixels, yaw, pitch, distance, moving)
    const frame = requestAnimationFrame(() => paint(true))
    const timer = setTimeout(() => paint(false), 100)
    const resize = () => paint(false)
    window.addEventListener('resize', resize)
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); window.removeEventListener('resize', resize) }
  }, [loaded, url, distance, yaw, pitch])
  return <section className="pano absolute inset-0" aria-label="Bản xem trước toàn cảnh tương tác">
    <div className="pano-stage absolute inset-0 overflow-hidden touch-none"
      onPointerDown={e => {
        pointer.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
        e.currentTarget.setPointerCapture(e.pointerId)
      }} onPointerMove={move} onPointerUp={()=>{pointer.current=null}} onPointerCancel={()=>{pointer.current=null}}
      onWheel={e => scale(Math.exp(-e.deltaY * .0011))} onDoubleClick={reset}>
      {loaded === url ? <canvas className="h-full w-full" ref={paper} aria-label={`Toàn cảnh: ${image.title}`}/> : <div className="absolute inset-0 flex items-center justify-center">{broken ? 'Không thể tải ảnh toàn cảnh.' : <LoaderCircle className="animate-spin"/>}</div>}
    </div>
    <div className="pano-vignette absolute inset-0 pointer-events-none"/>
    <div className="pano-heading flex justify-between items-center gap-3">
      <button className="glass-pill" onClick={back}><ArrowLeft size={17}/> Quay lại</button>
      <button className="preview-status" onClick={info}><Info size={15}/> {unavailable ? 'WebGPU không khả dụng' : 'Xem trước'} &middot; ảnh 360°</button>
      <button className="round" onClick={map} aria-label="Mở bản đồ thành phố"><City/></button>
    </div>
    <div className="pano-caption">
      <div className="eyebrow"><Rotate3d size={17}/> {districts[image.district].name}</div>
      <h2>{image.title}</h2>
      <div className="flex items-center gap-2">
        <button className="round" onClick={()=>next(-1)} aria-label="Ảnh toàn cảnh trước"><ChevronLeft/></button>
        <button className="round" onClick={()=>next(1)} aria-label="Ảnh toàn cảnh tiếp theo"><ChevronRight/></button>
        {image.district === 5 ? <button className="glass-pill" onClick={museum}>Tư liệu bảo tàng</button> : <small>Kéo để quan sát xung quanh</small>}
      </div>
    </div>
    <div className="pano-zoom flex gap-2">
      <button className="round" onClick={()=>scale(.86)} aria-label="Thu nhỏ"><Minus/></button>
      <button className="round" onClick={()=>scale(1.16)} aria-label="Phóng to"><Plus/></button>
      <button className="round" onClick={reset} aria-label="Đặt lại góc nhìn"><RefreshCw/></button>
    </div>
  </section>
}