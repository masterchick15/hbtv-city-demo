import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, LoaderCircle } from 'lucide-react'
import { vnPeriod } from './utils/vnTime'
import { districts, type CameraMode, type Settings, type Stop } from './city/plan'
import type { Entrance } from './city/spatial'
import { capability, type Capability } from './render/gpu'
import { startGame, type Frame, type Game } from './sim/game'
import { Soundscape } from './sim/audio'
import { Atlas } from './ui/Atlas'
import { CityMap, MiniMap } from './ui/CityMap'
import { Selection } from './ui/Selection'
import { Toolbar } from './ui/Toolbar'
import { LiveHud } from './ui/LiveHud'
import { Panorama } from './ui/Panorama'
import { photos } from './ui/views'
import { CompatibilityPanel, DebugPanel, EntranceInfo, Exhibition, HelpPanel, SettingsPanel, TimePanel, type Sheet } from './ui/Panels'
import './ui/panels.css'

type View = 'atlas' | 'loading' | 'city' | 'guide' | 'panorama'

export default function App() {
  const [screen, view] = useState<View>('atlas')
  const [selected, select] = useState(0)
  const [photo, setPhoto] = useState('fountain')
  const [panel, open] = useState<Sheet | null>(null)
  const [diagnostics, debug] = useState(false)
  const [sound, hear] = useState(false)
  const [hidden, hide] = useState(false)
  const [frame, update] = useState<Frame>()
  const [door, setDoor] = useState<Entrance>()
  const [stage, setStage] = useState('')
  const [status, detect] = useState<Capability | null>(null)
  const [checking, check] = useState(false)
  const [config, settings] = useState<Settings>({ quality: 'Balanced', shadows: true, bloom: true, sensitivity: 1, period: vnPeriod() })
  // Lighting follows Vietnam time.
  useEffect(() => {
    const timer = setInterval(() => {
      const period = vnPeriod()
      if (period === config.period) return
      const next = { ...config, period }
      settings(next); game.current?.configure(next)
    }, 5000)
    return () => clearInterval(timer)
  }, [config])
  const game = useRef<Game | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  const audio = useRef(new Soundscape())
  const live = screen === 'city', loading = screen === 'loading', guide = screen === 'guide'
  const current = live && frame ? frame.district : selected
  const failed = status?.available === false

  useEffect(() => {
    let valid = true
    capability().then(next => {
      if (valid) {
        detect(next)
        if (next.software) settings(s => ({ ...s, quality: 'Eco' }))
      }
    })
    const sound = audio.current
    return () => { valid = false; game.current?.dispose(); sound.dispose() }
  }, [])
  useEffect(() => {
    if (!loading) game.current?.setPlaying(live && !panel)
  }, [live, panel, loading])
  useEffect(() => {
    if (!panel || !dialog.current) return
    const currentFocus = document.activeElement
    const overlay = dialog.current
    const children = () => overlay.querySelectorAll<HTMLElement>('button:enabled,input:enabled')
    children()[0]?.focus({ preventScroll: true })
    function trap(e: KeyboardEvent) {
      if (e.key !== 'Tab') return
      const elements = children(), first = elements[0], last = elements[elements.length - 1]
      if (e.shiftKey && document.activeElement === first) { last?.focus(); e.preventDefault() }
      else if (!e.shiftKey && document.activeElement === last) { first?.focus(); e.preventDefault() }
    }
    overlay.addEventListener('keydown', trap)
    return () => {
      overlay.removeEventListener('keydown', trap)
      if (currentFocus instanceof HTMLElement && currentFocus.isConnected) currentFocus.focus({ preventScroll: true })
    }
  }, [panel])
  useEffect(() => { audio.current.train(live && frame?.level === 'ride') }, [live, frame?.level])
  useEffect(() => {
    audio.current.engine(
      live && !panel && frame?.level === 'drive',
      frame?.car?.rpm ?? 0,
      frame?.car?.throttle ?? 0,
      frame?.car?.slip ?? 0,
    )
  }, [live, panel, frame?.level, frame?.car?.rpm, frame?.car?.throttle, frame?.car?.slip])

  function close() { open(null) }
  function home() {
    if (loading) { game.current?.dispose(); game.current = null; update(undefined) }
    select(current); hide(false); close(); view('atlas')
  }
  function configure(patch: Partial<Settings>) {
    const next = { ...config, ...patch }
    settings(next)
    game.current?.configure(next)
  }
  function selectDistrict(index: number) {
    audio.current.cue()
    select((index + districts.length) % districts.length)
  }
  async function retry() {
    check(true)
    const next = await capability()
    if (next.software) configure({ quality: 'Eco' })
    detect(next); check(false)
  }
  async function enter(index = selected, stop?: Stop, mode: CameraMode = 'Third person', driveMode = false) {
    if (loading) return
    close(); selectDistrict(index); hide(false)
    let gpu = status
    if (!gpu) { gpu = await capability(); detect(gpu) }
    if (!gpu.available || !canvas.current) { view('guide'); return }
    const pose = stop?.pose ?? districts[index].places[0].pose
    if (game.current) {
      game.current.teleport(pose, driveMode)
      game.current.camera(mode)
      view('city'); game.current.setPlaying(true)
      return
    }
    view('loading')
    game.current = startGame(canvas.current, pose, config, {
      stats: update,
      show: item => { setDoor(item); open(item.type === 'museum' ? 'exhibit' : 'door') },
      issue: message => {
        detect({ available: false, software: false, gpu: 'Unavailable', reason: message })
        game.current = null; update(undefined); view('guide'); hide(false); open('compatibility')
      },
      load: message => { setStage(message); if (!message) view('city') },
      horn: () => {
        if (!audio.current.isEnabled) { hear(true); audio.current.toggle(true) }
        audio.current.honk()
      },
      radio: () => {
        if (!audio.current.isEnabled) {
          hear(true); audio.current.toggle(true)
          if (audio.current.stationIdx === 0) audio.current.cycleRadio()
          return audio.current.stationName
        }
        return audio.current.cycleRadio()
      },
    }, mode, driveMode)
  }
  function enterDistrict() { void enter() }
  function driveDistrict() { void enter(selected, undefined, 'Third person', true) }
  function tour(id?: string) {
    const capture = id ? photos.find(p=>p.id === id) : photos.find(p=>p.district === selected)
    if (!capture) return
    setPhoto(capture.id); selectDistrict(capture.district); view('panorama')
  }
  function toggleAudio() { hear(!sound); audio.current.toggle(!sound) }
  function toggleDebug() { close(); debug(d => !d) }
  function map(metro = false) { open(metro ? 'metro' : 'map') }

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement && e.code !== 'Escape') return
      if (e.code === 'F3' || e.code === 'Backquote') { e.preventDefault(); toggleDebug(); return }
      if (e.code === 'Escape') {
        if (panel) close()
        else if (hidden) hide(false)
        else if (diagnostics) debug(false)
        else if (screen === 'panorama') view('guide')
        else if (live || guide || loading) home()
        return
      }
      if (loading) return
      if (e.code === 'KeyM') { if (panel === 'map' || panel === 'metro') close(); else map(); return }
      if (panel || screen === 'panorama') return
      if (e.code === 'KeyH') hide(s => !s)
      if (!live) {
        if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') selectDistrict(selected + (e.code === 'ArrowLeft' ? -1 : 1))
        if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) enterDistrict()
        if (e.code === 'KeyV' && !failed) driveDistrict()
        if (e.code === 'KeyC') { if (failed) tour(guide ? undefined : 'overview'); else void enter(selected, undefined, 'Aerial') }
        if (e.code.startsWith('Digit') && +e.key >= 1 && +e.key <= districts.length) selectDistrict(+e.key - 1)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  return <main className={`experience relative w-screen overflow-hidden isolate ${screen} ${hidden ? 'hud-hidden' : ''}`}>
    <canvas ref={canvas} className={`city-canvas absolute inset-0 h-full w-full ${live ? 'show' : ''}`} aria-label="Thành phố 3D tương tác" aria-hidden={!live}/>
    {screen === 'atlas' && <Atlas selected={selected} period={config.period} onSelect={selectDistrict} onExplore={enterDistrict}/>}
    {(guide || loading) && <div className={`absolute inset-0 guide-image period-${config.period}`}>
      <img key={selected} src={`/art/${districts[selected].key}.webp`} className="city-art" alt={`Minh họa ${districts[selected].name}`} draggable="false" />
      <div className="guide-shade absolute inset-0"/>
    </div>}
    {screen === 'panorama' && <Panorama id={photo} change={tour} back={() => view('guide')} map={() => map()} unavailable={failed} info={()=> open('compatibility')} museum={()=>{ setDoor(undefined); open('exhibit') }}/>}
    {!hidden && screen !== 'panorama' && <>
      {!loading && <Toolbar home={screen !== 'atlas' ? home : undefined} period={config.period} sound={sound} mute={toggleAudio} open={open}/>}
      {(guide || screen === 'atlas') && <Selection index={selected} change={s => selectDistrict(selected + s)} explore={enterDistrict} drive={driveDistrict} preview={guide} support={() => open('compatibility')}
        map={() => map()} unsupported={failed} panorama={()=> tour()} aerial={enterDistrict}/>}
      {live && frame && game.current && <LiveHud frame={frame} game={game.current} map={map}/>}
      {!loading && <MiniMap frame={live ? frame : undefined} selected={current} open={()=> map()}/>}
    </>}
    {loading && <div className="loading-screen">
      <button className="glass-pill" onClick={home}><ArrowLeft size={18}/> Toàn cảnh</button>
      <div><div className="eyebrow"><LoaderCircle size={16} className="animate-spin"/>{stage}</div>
        <h1>{districts[selected].name}</h1><div className="loader-line"/></div>
    </div>}
    {panel && <div ref={dialog} className={`overlay absolute inset-0 flex items-center justify-center ${panel === 'time' ? 'transparent' : ''}`} onPointerDown={e => { if (e.target === e.currentTarget) close() }}>
      {panel === 'time' && <TimePanel config={config} set={configure} close={close}/>}
      {panel === 'settings' && <SettingsPanel config={config} set={configure} close={close} diagnostics={toggleDebug} available={!!status?.available} compatibility={() => open('compatibility')} controls={()=>open('help')}/>}
      {panel === 'help' && <HelpPanel close={close}/>}
      {panel === 'exhibit' && <Exhibition item={door} close={close}/>}
      {panel === 'door' && door && <EntranceInfo item={door} close={close}/>}
      {panel === 'compatibility' && <CompatibilityPanel close={close} retry={()=> void retry()} status={status} checking={checking}/>}
      {(panel === 'map' || panel === 'metro') && <CityMap close={close} initial={panel === 'metro' && frame ? frame.nearest.index : current} available={!!status?.available} metroTab={panel === 'metro'}
        frame={live ? frame : undefined} go={(index, place, driveMode) => void enter(index, place, 'Third person', driveMode)} tour={tour}/>}
    </div>}
    {diagnostics && <DebugPanel close={()=> debug(false)} frame={live ? frame : undefined} status={status} selected={current}/>}
  </main>
}