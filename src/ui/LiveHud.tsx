import { useState, type PointerEvent } from 'react'
import { ArrowUp, Camera, CarFront, ChevronDown, Disc, Lightbulb, LogOut, Navigation, Radio, Repeat, TrainFront, Volume2 } from 'lucide-react'
import { districts, stations, type CameraMode } from '../city/plan'
import type { Game, Frame } from '../sim/game'
import { trainAt } from '../sim/transit'
import { count } from './identity'

const modes: CameraMode[] = ['Third person', 'First person', 'Aerial']

function Joystick({ game }: { game: Game }) {
  const [axis, move] = useState([0, 0])
  function point(e: PointerEvent<HTMLDivElement>) {
    const { left, top, width } = e.currentTarget.getBoundingClientRect()
    const dx = (e.clientX - left - width * .5) / (width * .35)
    const dz = (e.clientY - top - width * .5) / (width * .35)
    const scale = Math.max(1, Math.hypot(dx, dz))
    game.joystick(dx / scale, -dz / scale)
    move([dx / scale * 31, dz / scale * 31])
  }
  function reset() { game.joystick(0, 0); move([0, 0]) }
  return <div className="joystick" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); point(e) }} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) point(e) }} onPointerUp={reset} onPointerCancel={reset}>
    <div style={{ transform: `translate(${axis[0]}px,${axis[1]}px)` }} />
  </div>
}

export function LiveHud({ frame, game, map }: { frame: Frame; game: Game; map: (metro: boolean) => void }) {
  const [menu, toggle] = useState(false)
  const active = frame.level === 'ride' || frame.level === 'platform'
  const driving = frame.level === 'drive' && !!frame.car
  const { from, next, stopped } = trainAt(frame.time, Math.max(0, frame.train))
  const set = (view: CameraMode) => { game.camera(view); toggle(false) }

  return <>
    {frame.mode === 'First person' && !driving && <div className="crosshair" />}
    <div className="live-location">
      <span className="eyebrow">{frame.mode === 'Aerial' ? 'Aerial view' : driving ? 'Cruising' : `District ${count(frame.district + 1)}`}</span>
      <h2>{districts[frame.district].name}</h2>
      <button className="nearby" onClick={() => map(true)}>
        <TrainFront size={16} />{active ? 'Circle Line map' : `${stations[frame.nearest.index].name}  /  ${Math.round(frame.nearest.dist)} m`}
      </button>
    </div>

    <div className="live-camera flex items-center gap-2">
      <div className="relative">
        {menu && <div className="small-pop camera-pop">{modes.map(view => <button key={view} aria-pressed={view === frame.mode} onClick={() => set(view)}>{view === 'First person' && driving ? 'Cockpit' : view}</button>)}</div>}
        <button aria-label="Change camera" className="glass-pill" aria-expanded={menu} onClick={() => toggle(!menu)}>
          <Camera size={18} />
          <span>{frame.mode === 'First person' && driving ? 'Cockpit' : frame.mode}</span>
          <ChevronDown size={14} />
        </button>
      </div>
      <button
        aria-label={driving ? 'Exit car' : 'Drive car'}
        title={driving ? 'Exit vehicle (F)' : 'Summon & drive sports car (V)'}
        className={`glass-pill drive-toggle ${driving ? 'active-drive' : ''}`}
        onClick={() => game.drive()}
      >
        {driving ? <><LogOut size={17} /><span>Exit Car</span></> : <><CarFront size={18} /><span>Drive Car</span></>}
      </button>
    </div>

    {active && <button className="route-hud" onClick={() => map(true)}>
      <span className="flex items-center gap-2"><TrainFront size={15} /> {frame.metro}</span>
      <span className="line-track">{stations.map((s, j) => <i key={j} title={s.name} className={(frame.train === -1 ? frame.stop : stopped ? from : next) === j ? 'current' : frame.ridingTo === j ? 'marked' : ''} />)}</span>
    </button>}

    {driving && frame.car && <div className="speedometer" aria-label="Vehicle telemetry">
      <div className="speedo-header">
        <button
          type="button"
          className="car-model-btn"
          title="Switch vehicle model (X)"
          onClick={() => game.input('KeyX')}
        >
          <CarFront size={13} />
          <span>{frame.car.model}</span>
          <Repeat size={11} />
        </button>
        <div className="flex items-center gap-1.5">
          {frame.car.drifting && <span className="drift-badge">DRIFT</span>}
          <button
            type="button"
            className="paint-dot"
            title="Respray metallic paint (P)"
            aria-label="Respray car paint"
            style={{ backgroundColor: frame.car.colorHex }}
            onClick={() => game.input('KeyP')}
          />
        </div>
      </div>
      <div className="speedo-main">
        <div className="speed-readout">
          <strong>{frame.car.kmh}</strong>
          <small>KM/H</small>
        </div>
        <div className={`gear-pill ${frame.car.gear === 'R' ? 'rev' : ''}`}>{frame.car.gear}</div>
      </div>
      <div className="rpm-bar" aria-hidden="true">
        <div
          className={`rpm-fill ${frame.car.rpm > .84 ? 'redline' : ''}`}
          style={{ width: `${Math.round(frame.car.rpm * 100)}%` }}
        />
      </div>
      <div className="car-controls-row">
        <button
          type="button"
          className={`car-chip ${frame.car.highBeam ? 'on' : ''}`}
          onClick={() => game.input('KeyL')}
          title="Toggle High Beams (L)"
        >
          <Lightbulb size={12} /> Beams
        </button>
        <button
          type="button"
          className="car-chip"
          onClick={() => game.input('KeyR')}
          title="Switch Radio Station (R)"
        >
          <Radio size={12} /> Radio
        </button>
        <button
          type="button"
          className="car-chip"
          onClick={() => game.input('KeyG')}
          title="Honk Horn (G)"
        >
          <Volume2 size={12} /> Horn
        </button>
      </div>
    </div>}

    {frame.message && <div className="toast">{frame.message}</div>}

    <div className={`interactions ${driving ? 'driving-bar' : ''}`}>
      {frame.prompt ? <button className="interact" onClick={() => game.input('KeyE')}>
        <span className="flex items-center justify-center gap-3"><kbd>E</kbd>{frame.prompt}</span>
        {frame.detail && <small>{frame.detail}</small>}
      </button> : driving ? <div className="keyboard-hints">
        <span><kbd>WASD</kbd>Drive</span>
        <span><kbd>Space</kbd>Drift</span>
        <span><kbd>X</kbd>Switch Car</span>
        <span><kbd>C</kbd>{frame.mode === 'First person' ? 'Chase' : 'Cockpit'}</span>
        <span><kbd>F</kbd>Exit</span>
      </div> : <div className="keyboard-hints">
        <span><kbd>WASD</kbd>{frame.mode === 'Aerial' ? 'Pan' : 'Move'}</span>
        <span><kbd>V</kbd>Drive</span>
        <span><kbd>C</kbd>Camera</span>
        <span><kbd>M</kbd>Map</span>
      </div>}
    </div>

    <div className="touch-controls">
      <Joystick game={game} />
      <div className="flex items-center gap-2">
        {driving ? (
          <button
            className="round jump"
            aria-label="Drift handbrake"
            onPointerDown={() => game.handbrake(true)}
            onPointerUp={() => game.handbrake(false)}
            onPointerCancel={() => game.handbrake(false)}
          >
            <Disc size={21} />
          </button>
        ) : (
          <button className="round jump" aria-label="Jump" onPointerDown={() => game.input('Space')}><ArrowUp size={22} /></button>
        )}
      </div>
    </div>
    <button aria-label="View district map" className="mobile-location" onClick={() => map(false)}><Navigation size={14} />{districts[frame.district].short}</button>
  </>
}
