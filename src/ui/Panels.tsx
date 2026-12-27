import { useState, type ReactNode } from 'react'
import { Check, ChevronLeft, ChevronRight, CircleHelp, Cpu, Gamepad2, Layers3, Lock, Monitor, RotateCw, SlidersHorizontal, X } from 'lucide-react'
import { exhibitions } from '../city/entertainment'
import { districts, type Period, type Quality, type Settings } from '../city/plan'
import type { Entrance } from '../city/spatial'
import type { Frame } from '../sim/game'
import { revision, type Capability } from '../render/gpu'
import { count, periods } from './identity'

export type Sheet = 'settings' | 'help' | 'map' | 'metro' | 'compatibility' | 'exhibit' | 'door' | 'time'
type Close = { close: () => void }
type Config = { config: Settings; set: (patch: Partial<Settings>) => void }

function Dialog({ title, children, close, icon, className = '' }: Close & { title: string; icon?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`dialog ${className}`} role="dialog" aria-label={title} aria-modal="true">
    <div className="panel-top"><h2>{icon}{title}</h2><button className="close" onClick={close} aria-label="Close"><X size={20}/></button></div>
    <div className="panel-content panel-scroll">{children}</div>
  </section>
}

const keys = [
  ['Walk / Drive', 'W A S D'], ['Look / Orbit camera', 'Mouse drag'], ['Sprint / Sport+ Boost', 'Shift'], ['Jump / Drift Handbrake', 'Space'],
  ['Summon & Drive Car', 'V'], ['Enter / Exit Car', 'E / F'], ['Switch Car / Respray', 'X / P'], ['Radio / Beams / Horn', 'R / L / G'],
  ['Interact / Board Metro', 'E'], ['Chase / Cockpit / Aerial', 'C'], ['City map & travel', 'M'], ['Time of day / Diagnostics', 'T / F3'],
]
export function HelpPanel({ close }: Close) {
  return <Dialog title="Controls" close={close} icon={<Gamepad2/>}>
    <p>Explore on foot or behind the wheel. Walk up to any parked sports car or SUV and press <b>E</b> / <b>F</b>, or press <b>V</b> anywhere to summon a car.</p>
    <div className="key-table">{keys.map(([key,action]) => <div key={key}><span>{key}</span><kbd>{action}</kbd></div>)}</div>
    <p>While driving, press <b>C</b> to switch between Chase, Cockpit, and Aerial views, and hold <b>Space</b> while turning to drift.</p>
    <p className="touch-instructions">On touchscreens use the left stick to steer/accelerate and drag the scene to look around.</p>
  </Dialog>
}

export function TimePanel({ config, set, close }: Config & Close) {
  return <div className="small-pop time-pop" role="dialog" aria-label="Time of day">
    {(Object.keys(periods) as Period[]).map(key => {
      const { name, icon: Icon, time } = periods[key]
      return <button key={key} aria-pressed={config.period === key} onClick={() => { set({ period: key }); close() }}>
        <Icon size={18}/> <span className="grow text-left">{name}</span><small>{time}</small>
      </button>
    })}
  </div>
}

export function Switch({ label, value, change, disabled }: { label: string; value: boolean; change: () => void; disabled?: boolean }) {
  return <button role="switch" className="setting" aria-checked={!disabled && value} onClick={change} disabled={disabled}>
    <span>{label}</span><span className="switch"><span/></span>
  </button>
}

export function SettingsPanel({ config, set, close, diagnostics, available, compatibility, controls }: Close & Config & {diagnostics: () => void; available: boolean; compatibility: () => void; controls: () => void}) {
  return <Dialog title="Settings" icon={<SlidersHorizontal/>} close={close}>
    <h4>Live graphics</h4>
    <div className="segments quality">{(['Eco','Balanced','High'] as Quality[]).map(q =>
      <button key={q} aria-pressed={config.quality === q} onClick={() => set({ quality: q })}>{q}{config.quality === q && <Check size={15}/>}</button>)}</div>
    <Switch label="Real-time shadows" value={config.shadows} disabled={config.quality === 'Eco'} change={() => set({ shadows: !config.shadows })}/>
    <Switch label="Light bloom" value={config.bloom} disabled={config.quality === 'Eco'} change={() => set({ bloom: !config.bloom })}/>
    <label className="setting">Look sensitivity <input type="range" min="0.25" max="2.5" step="0.05" value={config.sensitivity} onChange={e => set({ sensitivity: +e.target.value })}/></label>
    <h4>System</h4>
    <button className="setting" onClick={controls}><span><Gamepad2 size={17}/> Controls</span><ChevronRight size={15}/></button>
    <button className="setting" onClick={compatibility}><span><Monitor size={17}/> WebGPU support</span><small>{available ? 'Adapter detected' : 'Unavailable'} <ChevronRight size={15}/></small></button>
    <button className="setting" onClick={diagnostics}><span><Cpu size={17}/> Developer panel</span><kbd>F3</kbd></button>
  </Dialog>
}

export function CompatibilityPanel({ close, status, retry, checking }: Close & { status: Capability | null; retry: () => void; checking: boolean }) {
  return <Dialog title="WebGPU support" close={close} icon={<CircleHelp/>}>
    <h3>{status?.available ? 'Adapter detected' : 'WebGPU unavailable'}</h3>
    <p>{status?.reason || status?.gpu || 'Checking browser support...'}</p>
    <p>The live 3D city requires WebGPU. The overview and district illustrations are map previews. The 360&deg; tour uses still views captured from the WebGPU scene, not live rendering. There is no WebGL fallback.</p>
    <button className="primary" onClick={retry} disabled={checking}><RotateCw size={17}/> {checking ? 'Checking...' : 'Check again'}</button>
  </Dialog>
}

export function Exhibition({ item, close }: Close & { item?: Entrance }) {
  const [i, set] = useState(Math.max(0, exhibitions.findIndex(([title]) => title === item?.title)))
  const [title, caption, text] = exhibitions[i]
  return <Dialog title="HBTV Museum" close={close} icon={<Layers3/>} className="museum-panel">
    <div className="exhibit-art" role="img" aria-label={`Illustration: ${caption}`} style={{ backgroundPosition: `${i%3 * 50}% ${i < 3 ? 0 : 100}%` }} />
    <div className="exhibit-controls">
      <span className="eyebrow">Exhibit {count(i+1)} / 06</span>
      <button className="close" aria-label="Previous exhibit" onClick={() => set((i+5)%6)}><ChevronLeft size={17}/></button>
      <button className="close" aria-label="Next exhibit" onClick={() => set((i+1)%6)}><ChevronRight size={17}/></button>
    </div>
    <h3>{title}</h3><p>{text}</p>
    <small>Illustrative reconstruction, not an original archival photograph.</small>
  </Dialog>
}

export function EntranceInfo({ item, close }: Close & { item: Entrance }) {
  return <Dialog title={item.title} close={close} icon={<Lock/>}>
    <p>{item.text ?? 'This entrance is closed to visitors. The public walkways and surrounding plazas are open.'}</p>
    <button className="primary" onClick={close}>Continue exploring</button>
  </Dialog>
}

export function DebugPanel({ close, frame, status, selected }: Close & { frame?: Frame; status: Capability | null; selected: number }) {
  const at = frame ? `${frame.x.toFixed(1)}, ${frame.y.toFixed(1)}, ${frame.z.toFixed(1)}` : 'Not spawned'
  const list: [string, string | number | undefined][] = [
    ['Three.js', `r${revision}`], ['Renderer', frame?.renderer ?? 'Map preview'], ['Backend', frame?.backend ?? 'Not running'],
    ['WebGPU', status?.available ? 'Available' : status ? 'Unavailable' : 'Checking'], ['Adapter', status?.gpu],
    ['FPS', frame?.fps.toFixed(1)], ['Frame time', frame && `${frame.ms.toFixed(1)} ms`],
    ['Draw calls', frame?.calls], ['Triangles', frame?.triangles.toLocaleString()], ['Scene objects', frame?.objects.toLocaleString()], ['Static pieces', frame?.instances.toLocaleString()],
    ['Player (m)', at], ['District', districts[frame?.district ?? selected].short], ['Camera', frame?.mode ?? 'Illustration'],
    ['Vehicle', frame?.car ? `${frame.car.model} (${frame.car.kmh} km/h)` : 'On foot'], ['Metro', frame?.metro ?? 'Not running'],
  ]
  return <aside className="diagnostics panel-scroll" aria-label="Developer diagnostics">
    <div className="flex items-center justify-between"><b>DEVELOPER PANEL</b><button onClick={close} aria-label="Close developer panel"><X size={16}/></button></div>
    <dl>{list.map(([name,value]) => <div key={name}><dt>{name}</dt><dd>{value ?? '-'}</dd></div>)}</dl>
  </aside>
}