import { useState, type PointerEvent } from 'react'
import { ArrowUp, Camera, CarFront, ChevronDown, Disc, Lightbulb, LogOut, Navigation, Radio, Repeat, TrainFront, Volume2 } from 'lucide-react'
import { districts, stations, type CameraMode } from '../city/plan'
import type { Game, Frame } from '../sim/game'
import { trainAt } from '../sim/transit'
import { count } from './identity'

const modes: CameraMode[] = ['Third person', 'First person', 'Aerial']
const modeLabel = (mode: CameraMode) => mode === 'Third person' ? 'Góc nhìn thứ ba' : mode === 'First person' ? 'Góc nhìn thứ nhất' : 'Góc nhìn trên cao'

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
      <span className="eyebrow">{frame.mode === 'Aerial' ? 'Góc nhìn trên cao' : driving ? 'Đang di chuyển' : `Khu ${count(frame.district + 1)}`}</span>
      <h2>{districts[frame.district].name}</h2>
      <button className="nearby" onClick={() => map(true)}>
        <TrainFront size={16} />{active ? 'Bản đồ tuyến vòng tròn' : `${stations[frame.nearest.index].name}  /  ${Math.round(frame.nearest.dist)} m`}
      </button>
    </div>

    <div className="live-camera flex items-center gap-2">
      <div className="relative">
        {menu && <div className="small-pop camera-pop">{modes.map(view => <button key={view} aria-pressed={view === frame.mode} onClick={() => set(view)}>{view === 'First person' && driving ? 'Buồng lái' : modeLabel(view)}</button>)}</div>}
        <button aria-label="Đổi góc nhìn" className="glass-pill" aria-expanded={menu} onClick={() => toggle(!menu)}>
          <Camera size={18} />
          <span>{frame.mode === 'First person' && driving ? 'Buồng lái' : modeLabel(frame.mode)}</span>
          <ChevronDown size={14} />
        </button>
      </div>
      <button
        aria-label={driving ? 'Xuống xe' : 'Lái xe'}
        title={driving ? 'Thoát vehicle (F)' : 'Summon & drive sports car (V)'}
        className={`glass-pill drive-toggle ${driving ? 'active-drive' : ''}`}
        onClick={() => game.drive()}
      >
        {driving ? <><LogOut size={17} /><span>Xuống xe</span></> : <><CarFront size={18} /><span>Lái xe</span></>}
      </button>
    </div>

    {active && <button className="route-hud" onClick={() => map(true)}>
      <span className="flex items-center gap-2"><TrainFront size={15} /> {frame.metro}</span>
      <span className="line-track">{stations.map((s, j) => <i key={j} title={s.name} className={(frame.train === -1 ? frame.stop : stopped ? from : next) === j ? 'current' : frame.ridingTo === j ? 'marked' : ''} />)}</span>
    </button>}

    {driving && frame.car && <div className="speedometer" aria-label="Thông số xe">
      <div className="speedo-header">
        <button
          type="button"
          className="car-model-btn"
          title="Đổi mẫu xe (X)"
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
            title="Đổi màu sơn kim loại (P)"
            aria-label="Đổi màu sơn xe"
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
          title="Bật/tắt đèn pha (L)"
        >
          <Lightbulb size={12} /> Đèn pha
        </button>
        <button
          type="button"
          className="car-chip"
          onClick={() => game.input('KeyR')}
          title="Đổi kênh radio (R)"
        >
          <Radio size={12} /> Radio
        </button>
        <button
          type="button"
          className="car-chip"
          onClick={() => game.input('KeyG')}
          title="Bấm còi (G)"
        >
          <Volume2 size={12} /> Còi
        </button>
      </div>
    </div>}

    {frame.message && <div className="toast">{frame.message}</div>}

    <div className={`interactions ${driving ? 'driving-bar' : ''}`}>
      {frame.prompt ? <button className="interact" onClick={() => game.input('KeyE')}>
        <span className="flex items-center justify-center gap-3"><kbd>E</kbd>{frame.prompt}</span>
        {frame.detail && <small>{frame.detail}</small>}
      </button> : driving ? <div className="keyboard-hints">
        <span><kbd>WASD</kbd>Lái xe</span>
        <span><kbd>Space</kbd>Trượt</span>
        <span><kbd>X</kbd>Đổi xe</span>
        <span><kbd>C</kbd>{frame.mode === 'First person' ? 'Bám đuổi' : 'Buồng lái'}</span>
        <span><kbd>F</kbd>Thoát</span>
      </div> : <div className="keyboard-hints">
        <span><kbd>WASD</kbd>{frame.mode === 'Aerial' ? 'Di chuyển bản đồ' : 'Di chuyển'}</span>
        <span><kbd>V</kbd>Lái xe</span>
        <span><kbd>C</kbd>Góc nhìn</span>
        <span><kbd>M</kbd>Bản đồ</span>
      </div>}
    </div>

    <div className="touch-controls">
      <Joystick game={game} />
      <div className="flex items-center gap-2">
        {driving ? (
          <button
            className="round jump"
            aria-label="Phanh tay drift"
            onPointerDown={() => game.handbrake(true)}
            onPointerUp={() => game.handbrake(false)}
            onPointerCancel={() => game.handbrake(false)}
          >
            <Disc size={21} />
          </button>
        ) : (
          <button className="round jump" aria-label="Nhảy" onPointerDown={() => game.input('Space')}><ArrowUp size={22} /></button>
        )}
      </div>
    </div>
    <button aria-label="Xem bản đồ khu vực" className="mobile-location" onClick={() => map(false)}><Navigation size={14} />{districts[frame.district].short}</button>
  </>
}
