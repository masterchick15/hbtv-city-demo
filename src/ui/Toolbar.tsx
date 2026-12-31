import { useEffect, useState } from 'react'
import { ArrowLeft, Fullscreen, Gamepad2, Info, Minimize, Settings, Volume2, VolumeX } from 'lucide-react'
import { periods, Wordmark } from './identity'
import { vnClock } from '../utils/vnTime'
import type { Sheet } from './Panels'
import type { Period } from '../city/plan'

type Props = { home?: () => void; period: Period; open: (sheet: Sheet) => void; sound: boolean; mute: () => void }
export function Toolbar({ home, period, open, sound, mute }: Props) {
  const [full, expand] = useState(!!document.fullscreenElement)
  const [denied, failed] = useState(false)
  const { icon: Icon } = periods[period]
  const [time, tick] = useState(vnClock)
  useEffect(() => { const timer = setInterval(() => tick(vnClock()), 1000); return () => clearInterval(timer) }, [])
  useEffect(() => {
    const check = () => expand(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', check)
    return () => document.removeEventListener('fullscreenchange', check)
  }, [])
  async function toggle() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
      else await document.exitFullscreen()
    } catch {
      failed(true); setTimeout(() => failed(false), 3400)
    }
  }
  return <header className="toolbar flex items-start justify-between pointer-events-none">
    <div className="brand-area">
      {home ? <button title="Trở về toàn cảnh thành phố" aria-label="Trở về toàn cảnh thành phố" onClick={home} className="back-home"><ArrowLeft size={19}/><Wordmark/></button> : <Wordmark/>}
    </div>
    <div className="toolbar-right flex items-center pointer-events-auto">
      <div className="glass-pill time" title="Giờ Việt Nam"><Icon size={20}/>{time}</div>
      <span className="toolbar-rule"/>
      <button title={sound ? 'Tắt âm thanh' : 'Bật âm thanh'} aria-label={sound ? 'Tắt âm thanh' : 'Bật âm thanh'} className="round audio" onClick={mute}>{sound ? <Volume2/> : <VolumeX/>}</button>
      <button title="Điều khiển" aria-label="Điều khiển" className="round help" onClick={() => open('help')}><Gamepad2/></button>
      <button title="Cài đặt" aria-label="Cài đặt" className="round" onClick={() => open('settings')}><Settings/></button>
      <button title={full ? 'Thoát toàn màn hình' : 'Toàn màn hình'} aria-label={full ? 'Thoát toàn màn hình' : 'Toàn màn hình'} className="round expand" onClick={toggle}>{full ? <Minimize/> : <Fullscreen/>}</button>
    </div>
    {denied && <div className="fullscreen-note"><Info size={14}/> Cửa sổ này không cho phép bật chế độ toàn màn hình.</div>}
  </header>
}