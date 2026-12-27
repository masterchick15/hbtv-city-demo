import { memo, useState, type CSSProperties } from 'react'
import { ArrowRight, CarFront, ChevronLeft, ChevronRight, Expand, Layers3, MapPin, Maximize2, Navigation, Rotate3d, TrainFront, X } from 'lucide-react'
import { districts, piers, polar, railRadius, roads, shore, stations, type Point, type Stop } from '../city/plan'
import type { Frame } from '../sim/game'
import { stationStatus, timetable } from '../sim/transit'
import { count, symbols } from './identity'
import { photos } from './views'

const coast = Array.from({ length: 105 }, (_, i) => `${i * 10 - 520},${shore(i * 10 - 520)}`).join(' ')
const buildingPlots = [
  [-148,-32,60,140], [148,-32,60,140], [145,61,44,62], [-145,61,44,62],
  [-59,-154,53,48], [64,-155,58,48], [-56,118,24,96], [56,118,24,96],
  ...[-62,62].flatMap(x => [-280,-366].map(z => [x,z,73,43])),
  [440,-257,78,27], [334,-161,76,52], [270,-140,25,23], [257,-399,241,23],
  [326,-7,102,58], [438,-60,63,59], [438,37,69,52], [275,-80,62,32], [350,-80,61,34], [273,82,52,30],
  [87,241,143,17], [353,179,63,59], [431,174,70,45], [393,227,148,18], [246,286,63,26],
  ...[342,397,452].flatMap(x => [283,346].map(z => [x,z,46,34])),
  ...Array.from({ length: 12 }, (_, i) => [-427 + (i % 4) * 44,225 + Math.floor(i / 4) * 45,31,22]),
  [-372,187,139,26], [-224,232,36,99], [-179,232,36,99], [-76,260,105,25], [-86,286,32,14],
  [-437,-53,74,67], [-437,55,73,66], [-266,74,43,48], [-351,-78,47,23], [-334,18,87,71], [-276,-71,57,48],
  [-310,-278,114,70], [-198,-265,65,42], [-182,-358,70,70], [-276,-367,70,62], [-348,-367,52,72],
  [-438,-274,70,57], [-438,-364,72,67], [-438,-158,74,53], [-334,-164,65,54], [-264,-178,47,29],
]
const BasePlan = memo(function BasePlan({ compact }: { compact: boolean }) {
  return <>
    <rect x={-1250} y={-1100} width="2500" height="2250" fill="#0d2339"/>
    <path d="M-1100 -1100 H1100 V350 L470 400 L0 313 L-510 446 L-1100 347Z" fill="#121f2d" />
    <polygon points={`-520,-455 ${coast} 520,-455`} fill="#243040" stroke="#536779" strokeWidth="3" />
    {piers.map(p => <rect key={p.x} x={p.x - 3} y={p.start} width="6" height={p.length} fill="#72889a"/>)}
    <g fill="#28473f">
      <rect x="175" y="145" width="117" height="121" rx="40"/>
      <rect x="-460" y="157" width="190" height="211" rx="10"/>
      <rect x="-253" y="312" width="95" height="55" rx="12"/>
      <rect x="245" y="39" width="126" height="77" rx="16"/>
      <rect x="399" y="-407" width="76" height="277" rx="5"/>
    </g>
    <g fill="#3c4858" stroke="#576576" strokeWidth={compact ? 3.5 : 1.8}>
      {buildingPlots.map(([x,z,w,d],i) => <rect key={i} x={x-w/2} y={z-d/2} width={w} height={d} rx={Math.min(w,d)*.18} />)}
      <rect x="-91" y="-80" width="182" height="140" rx="39"/>
      <ellipse cx="257" cy="-289" rx="108" ry="81"/>
      <ellipse cx="0" cy="-19" rx="69" ry="52"/>
      <circle cy="99" r="19" fill="#365570"/>
      <circle cx="234" cy="207" r="16" fill="#365570"/>
    </g>
    <g fill="#234844" stroke="#63827a" strokeWidth="2">
      <rect x="-43" y="-46" width="86" height="54" rx="2"/>
      <rect x="205" y="-323" width="105" height="68" rx="3"/>
    </g>
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {roads.map((r,i) => <polyline points={[...r.line, ...(r.closed ? [r.line[0]] : [])].map(p=>p.join(',')).join(' ')} key={i} strokeWidth={r.width * (compact ? .88 : .72)} stroke="#778393" />)}
      <path stroke="#607485" strokeWidth={compact ? 5 : 2.9} d="M-105 97H108M0 47V223M-185 19H-94V90L-67 175M185 19H94V90L67 175M-455 0H-235M-390 72H-279M-360 -115V-22M324 0V124M-492 -318H-124M-275 -208V-426M124 -190H382M-455 292H-263M-455 253H-263M-455 205H-263M-231 129V383M-136 302H0M126 182L216 258H307M306 312H492M380 172V366M438 172V366M-417 186V342M-361 186V342M-301 186V342M-257 0H-197M248 0H211M75 -182L118 -249M-75 -182L-118 -249M0 -109V-69"/>
      <circle r={railRadius} stroke="#061926" strokeWidth="15"/>
      <circle r={railRadius} stroke="#519eff" strokeWidth={compact ? 10 : 6.2}/>
    </g>
    {stations.map((s,i) => <circle key={i} cx={s.at[0]} cy={s.at[1]} r={compact ? 17 : 10} fill="#eef7ff" stroke="#217cfa" strokeWidth={compact ? 8 : 4}/>)}
  </>
})

function Pointer({ at, yaw, scale = 1 }: { at: Point; yaw: number; scale?: number }) {
  return <g transform={`translate(${at[0]} ${at[1]}) rotate(${yaw * 180 / Math.PI}) scale(${scale})`}>
    <path d="M0 0L-95 -148Q0 -199 95 -148Z" fill="#ffd169" opacity=".14"/>
    <circle r="56" fill="#ffc057" opacity=".16" />
    <path d="M0 -65L44 48L0 29L-44 48Z" fill="#ffce65" stroke="#fff8e4" strokeWidth="7" strokeLinejoin="round" />
  </g>
}

export function MiniMap({ selected, frame, open }: { selected: number; frame?: Frame; open: () => void }) {
  const center: Point = frame ? [frame.x, frame.z] : districts[selected].center
  const r = frame ? (frame.level === 'drive' ? 255 : 214) : 509
  const focus: Point = frame ? center : [0, 0]
  return <button className="mini-map pointer-events-auto" title="Mở bản đồ thành phố (M)" aria-label="Mở bản đồ thành phố" onClick={open}>
    <svg viewBox={`${focus[0] - r} ${focus[1] - r} ${r * 2} ${r * 2}`} className="mini-graphic" aria-hidden="true">
      <BasePlan compact={!frame} />
      {frame?.parkedCars.map(([cx, cz], idx) => (
        <circle key={idx} cx={cx} cy={cz} r="5.5" fill="#72deff" stroke="#081422" strokeWidth="2" />
      ))}
      <Pointer at={center} yaw={frame?.yaw ?? .36} scale={frame ? .44 : 1.06}/>
    </svg>
    <span className="mini-north">N</span><span className="mini-expand"><Maximize2 size={15}/></span>
  </button>
}

type Props = {
  initial: number; frame?: Frame; available: boolean; close: () => void; metroTab?: boolean
  go: (district: number, place: Stop, drive?: boolean) => void; tour: (id: string) => void
}

export function CityMap({ initial, frame, available, close, go, metroTab, tour }: Props) {
  const [i, select] = useState(initial)
  const [metro, tab] = useState(metroTab ?? false)
  const d = districts[i], stop = stations[i]
  const { eta } = stationStatus(frame?.time ?? 0, i)
  const travel = (p: Stop, driveMode = false) => go(i, p, driveMode)
  return <section className="city-map dialog" role="dialog" aria-modal="true" aria-label="Bản đồ thành phố">
    <div className="panel-top">
      <h2>Bản đồ thành phố</h2>
      <div className="segments">
        <button aria-pressed={!metro} onClick={() => tab(false)}><Layers3 size={16}/> Khu vực</button>
        <button aria-pressed={metro} onClick={() => tab(true)}><TrainFront size={17}/> Tàu điện trên cao</button>
      </div>
      <button aria-label="Đóng bản đồ" className="close" onClick={close}><X size={20}/></button>
    </div>
    <div className="map-body">
      <div className="map-viewport">
        <div className="map-drawing">
          <svg viewBox="-565 -500 1130 1000" aria-label="Bản đồ HBTV Media City hướng Bắc lên trên" className="absolute inset-0 w-full h-full">
            <BasePlan compact={false}/>
            {frame && <>
              {frame.parkedCars.map(([cx, cz], idx) => (
                <circle key={idx} cx={cx} cy={cz} r="6.2" fill="#72deff" stroke="#081422" strokeWidth="2.2" />
              ))}
              <Pointer at={[frame.x, frame.z]} yaw={frame.yaw} scale={.57}/>
              {timetable(frame.time).map(t => {
                const [x,z] = polar(t.angle, railRadius)
                return <rect key={t.id} x={x - 18} y={z - 6} width="36" height="12" rx="6" transform={`rotate(${t.angle * 180 / Math.PI} ${x} ${z})`} fill="#fff" stroke="#479fff" strokeWidth="4"/>
              })}
            </>}
          </svg>
          {districts.map((district, j) => {
            const [x,z] = metro ? stations[j].at : district.center
            const Icon = metro ? TrainFront : symbols[j]
            const style = { left: `${50 + x / 11.3}%`, top: `${50 + z / 10}%`, '--color': metro ? '#77b8ff' : district.accent } as CSSProperties
            return <button onClick={() => select(j)} style={style} aria-label={metro ? stations[j].name : district.name} aria-pressed={j === i} className="map-pin" key={j}>
              <Icon size={18} /><span>{district.short}</span>
            </button>
          })}
        </div>
        <div className="map-scale">0 <span/> 100 m</div><div className="map-north"><span>N</span><Navigation size={18} fill="currentColor"/></div>
      </div>
      <div className="map-side panel-scroll">
        <div className="flex items-center justify-between gap-3">
          <span className="eyebrow">{metro ? 'TUYẾN VÒNG TRÒN' : 'KHU VỰC'} {count(i+1)} <em>/ 07</em></span>
          <div className="flex gap-2">
            <button aria-label="Khu vực trước" className="close" onClick={() => select((i+6)%7)}><ChevronLeft size={18}/></button>
            <button aria-label="Khu vực tiếp theo" className="close" onClick={() => select((i+1)%7)}><ChevronRight size={18}/></button>
          </div>
        </div>
        <h3>{metro ? stop.name : d.name}</h3>
        {metro ? <>
          <p>{frame ? (eta ? `Đến sau ${Math.ceil(eta)} giây` : 'Tàu đang ở sân ga') : 'Tàu điện trên cao'} &middot; Theo chiều kim đồng hồ</p>
          <div className="station-list">
            {stations.map((station, j) => <button key={j} aria-pressed={i === j} onClick={() => select(j)}><span/>{station.name}</button>)}
          </div>
          <button className="primary w-full" onClick={() => travel(stop)}>{available ? 'Di chuyển đến ga' : 'Xem trước khu vực'}<ArrowRight size={18}/></button>
        </> : <>
          <p>Diện tích quy hoạch: {d.area} ha &middot; {stop.name}</p>
          <p>{d.guide}</p>
          <h4>{available ? 'Di chuyển nhanh' : 'Góc nhìn 360°'}</h4>
          <div className="destinations">
            {available ? <>
              {d.places.map(place => <button key={place.name} onClick={() => travel(place)}><MapPin size={16}/><span>{place.name}</span><ArrowRight size={16}/></button>)}
              <button className="primary w-full" onClick={() => travel(d.places[0], true)}><CarFront size={17}/>Lái xe tại {d.short}<ArrowRight size={16}/></button>
            </> : <>
              {photos.filter(p => p.district === i).map(p => <button key={p.id} onClick={() => { close(); tour(p.id) }}><Rotate3d size={16}/><span>{p.title}</span><ArrowRight size={16}/></button>)}
              <button className="primary w-full" onClick={() => travel(d.places[0])}>Xem trước khu vực <Expand size={16}/></button>
            </>}
          </div>
        </>}
      </div>
    </div>
  </section>
}