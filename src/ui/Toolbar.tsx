import { useEffect, useState } from 'react'
import { ArrowLeft, ChevronDown, Fullscreen, Gamepad2, Info, Minimize, Settings, Volume2, VolumeX } from 'lucide-react'
import { periods, Wordmark } from './identity'
import type { Sheet } from './Panels'
import type { Period } from '../city/plan'

type Props = { home?: () => void; period: Period; open: (sheet: Sheet) => void; sound: boolean; mute: () => void }
export function Toolbar({ home, period, open, sound, mute }: Props) {
  const [full, expand] = useState(!!document.fullscreenElement)
  const [denied, failed] = useState(false)
  const { time, icon: Icon } = periods[period]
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
      {home ? <button title="Return to city overview" aria-label="Return to city overview" onClick={home} className="back-home"><ArrowLeft size={19}/><Wordmark/></button> : <Wordmark/>}
    </div>
    <div className="toolbar-right flex items-center pointer-events-auto">
      <button className="glass-pill time" onClick={() => open('time')} title="Time of day" aria-label="Time of day"><Icon size={20}/>{time}<ChevronDown size={14}/></button>
      <span className="toolbar-rule"/>
      <button title={sound ? 'Mute sound' : 'Enable sound'} aria-label={sound ? 'Mute sound' : 'Enable sound'} className="round audio" onClick={mute}>{sound ? <Volume2/> : <VolumeX/>}</button>
      <button title="Controls" aria-label="Controls" className="round help" onClick={() => open('help')}><Gamepad2/></button>
      <button title="Settings" aria-label="Settings" className="round" onClick={() => open('settings')}><Settings/></button>
      <button title={full ? 'Exit fullscreen' : 'Fullscreen'} aria-label={full ? 'Exit fullscreen' : 'Fullscreen'} className="round expand" onClick={toggle}>{full ? <Minimize/> : <Fullscreen/>}</button>
    </div>
    {denied && <div className="fullscreen-note"><Info size={14}/> Fullscreen is blocked in this window.</div>}
  </header>
}