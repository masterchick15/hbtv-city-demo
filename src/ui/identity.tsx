import { BedDouble, Building2, Drama, Moon, Palmtree, Radio, Star, Sun, Sunset, Trophy } from 'lucide-react'
import type { Period } from '../city/plan'

export const symbols = [Building2, Trophy, BedDouble, Palmtree, Star, Drama, Radio]
export const periods: Record<Period, { name: string; time: string; icon: typeof Sun }> = {
  day: { name: 'Ban ngày', time: '10:00', icon: Sun },
  dusk: { name: 'Hoàng hôn', time: '18:30', icon: Sunset },
  night: { name: 'Ban đêm', time: '22:00', icon: Moon },
}
export const count = (n: number) => n.toString().padStart(2, '0')

export function Wordmark() {
  return <svg viewBox="0 0 168 68" role="img" aria-label="HBTV Media City" className="wordmark">
    <defs>
      <linearGradient id="brass" x1="0" x2="0.2" y1="0" y2="1">
        <stop stopColor="#ffedb2"/><stop offset=".57" stopColor="#ffce68"/><stop offset="1" stopColor="#e5a63e"/>
      </linearGradient>
    </defs>
    <g fill="url(#brass)">
      <g transform="translate(10 11) skewX(-13)">
        <path d="M0 0h10v12h18V0h10v33H28V20H10v13H0z"/>
        <path fillRule="evenodd" d="M42 0h27q11 0 11 8.5 0 6.3-5.8 7.7 6.5 1 6.5 7.7Q80.7 33 69 33H42zm10 7v6h13.8q4.2 0 4.2-3t-4.2-3zm0 12.7V26h14.1q4.6 0 4.6-3.3t-4.6-3z"/>
        <path d="M81 0h32l4.2 8.2H105V33H95V8.2H81zM116 0h11.3l10.6 24L148.6 0H160l-16.5 33h-12z"/>
      </g>
      <path d="M91 8C118-2 150-3 166 6c-20-4.5-48-3-75 2Z"/>
    </g>
    <text fill="white" x="2" y="64" textLength="156" lengthAdjust="spacing" fontSize="14.2" fontWeight="800" fontFamily="Manrope Variable, sans-serif">MEDIA CITY</text>
  </svg>
}