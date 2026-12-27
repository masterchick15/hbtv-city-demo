import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { clamp, districts, type Period } from '../city/plan'
import { symbols } from './identity'

type View = { x: number; y: number; zoom: number }
type Props = { selected: number; period: Period; onSelect: (i: number) => void; onExplore: () => void }

function size() {
  const w = window.innerWidth, h = window.innerHeight
  const compact = w < 760 || w / h < .97
  return { w, h, compact, width: Math.max(w, h * (compact ? 1.44 : 1.55)), height: Math.max(h, w * .5) }
}

export function Atlas({ selected, period, onSelect, onExplore }: Props) {
  const [screen, resize] = useState(size)
  const [view, update] = useState<View>({ x: 0, y: 0, zoom: 1 })
  const [dragging, drag] = useState(false)
  const [manual, touch] = useState(false)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const { w, h, width, height, compact } = screen
  const twilight = period !== 'day'
  const anchor = twilight ? 'pin' : 'dayPin'
  const image = twilight ? 'twilight' : 'overview'

  function limit(x: number, y: number, zoom: number) {
    const mx = Math.max(0, (width * zoom - w) * .5), my = Math.max(0, (height * zoom - h) * .5)
    return { x: clamp(x, -mx, mx), y: clamp(y, -my, my), zoom }
  }
  function scale(factor: number, x: number, y: number) {
    touch(true)
    update(v => {
      const z = clamp(v.zoom * factor, 1, 2.65), f = z / v.zoom
      return limit(x - (x - v.x) * f, y - (y - v.y) * f, z)
    })
  }
  function pan(e: PointerEvent) {
    const map = pointers.current, p = map.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x, dy = e.clientY - p.y
    if (map.size === 2) {
      const other = [...map.values()].find(v => v !== p)!
      const dist = Math.hypot(p.x - other.x, p.y - other.y)
      if (dist > 8) scale(Math.hypot(e.clientX - other.x, e.clientY - other.y) / dist, (p.x + other.x - w) / 2, (p.y + other.y - h) / 2)
    } else {
      if (Math.hypot(dx, dy) > .4) update(v => limit(v.x + dx, v.y + dy, Math.max(v.zoom, 1.12)))
    }
    p.x = e.clientX; p.y = e.clientY
  }
  function end(e: PointerEvent) {
    pointers.current.delete(e.pointerId)
    if (!pointers.current.size) drag(false)
  }
  useEffect(() => {
    const handler = () => resize(size())
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
  }, [])
  useEffect(() => {
    const [x, y] = districts[selected][anchor]
    const z = selected === 0 || compact ? 1 : 1.085
    touch(false)
    update(limit((50 - x) / 100 * width * z, (50 - y) / 100 * height * z, z))
  }, [selected, anchor, screen])

  const transition = dragging ? 'none' : manual ? 'transform .22s ease-out' : 'transform .85s cubic-bezier(.2,.72,.16,1)'
  const transform = `translate3d(${view.x}px,${view.y}px,0) scale(${view.zoom})`
  return <div className={`atlas absolute inset-0 touch-none overflow-hidden period-${period}`} aria-label="Toàn cảnh thành phố"
    onWheel={e => scale(Math.exp(-e.deltaY * .0011), e.clientX - w / 2, e.clientY - h / 2)}
    onPointerDown={e => {
      if (e.button !== 0) return
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      e.currentTarget.setPointerCapture(e.pointerId); drag(true); touch(true)
    }} onPointerMove={pan} onPointerUp={end} onPointerCancel={end}
    onDoubleClick={() => { touch(false); update(limit(0, 0, 1)) }}>
    <div className="overview-plane" style={{ width, height, left: (w - width) / 2, top: (h - height) / 2, transform, transition }}>
      <img key={image} className="city-art" fetchPriority="high" draggable="false" alt="Illustrated aerial map of HBTV Media City" src={`/art/${image}.webp`} />
      <div className="atlas-lights" aria-hidden="true">
        {(twilight ? [[47.2, 39], [53, 23], [28.5, 39.2], [70, 54], [79, 74.5], [56.7, 70], [38, 66]] :
          [[47.4, 32], [51.3, 19], [27, 34], [67, 59], [75, 68], [59, 59], [41, 61]]).map(([x, y], i) =>
          <i key={i} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * -.96}s` }} />)}
      </div>
    </div>
    <div className="atlas-shade absolute inset-0 pointer-events-none" />
    <div className="district-layer absolute inset-0 pointer-events-none">
      {districts.map((d, i) => {
        const Icon = symbols[i], active = selected === i
        let [ax, ay] = d[anchor]
        // On portrait screens, compact edge shortcuts keep all districts reachable.
        const off = width * view.zoom * (ax / 100 - .5) + view.x
        const radius = compact ? (active ? Math.min(116, w * .31) : 24) : d.name.length * 3.35 + 32
        const px = clamp(off, -w / 2 + radius + 14, w / 2 - radius - 14)
        if (compact && !active && Math.abs(off - px) > 60) ay = [26, 30, 49, 68, 68, 49, 30][i]
        const top = h < 540 ? 73 : compact ? 151 : 113
        const bottom = i === 4 ? Math.min(h * .69, h - (h < 540 ? 135 : Math.min(203, h * .265))) : h * (compact ? .69 : .768)
        const py = clamp((ay / 100 - .5) * height * view.zoom + view.y, top - h / 2, bottom - h / 2)
        const style = {
          '--color': active ? '#ffd277' : d.accent,
          '--stem': `${Math.max(19, Math.min(i === 0 ? 54 : 38, h * (i === 0 ? .061 : .042)))}px`,
          transform: `translate3d(${px}px, ${py}px, 0)`, transition,
        } as CSSProperties
        const edge = !active && Math.abs(off - px) > 30
        return <div className={`pin-anchor ${active ? 'active' : ''} ${edge ? 'edge' : ''}`} style={style} key={d.key}>
          <div className="pin-stack" style={{ animationDelay: `${.085 + i * .042}s` }}>
            <button type="button" className="district-pin pointer-events-auto" aria-label={d.name} aria-pressed={active}
              onPointerDown={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}
              onClick={() => active ? onExplore() : onSelect(i)}>
              <Icon size={18} strokeWidth={2.25} />
              <span>{d.name}</span>
            </button>
            <span className="pin-stem" /><span className="pin-dot" />
          </div>
        </div>
      })}
    </div>
  </div>
}