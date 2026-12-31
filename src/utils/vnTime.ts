/** One clock for the whole game: real Vietnam time (GMT+7), corrected by the web server's clock. */
let offset = 0
if (typeof location !== 'undefined') fetch(location.href, { method: 'HEAD', cache: 'no-store' }).then(r => {
  const difference = Date.parse(r.headers.get('date') ?? '') - Date.now()
  if (Math.abs(difference) > 3000) offset = difference
}).catch(() => {})

export const now = () => Date.now() + offset
const vietnam = () => new Date(now() + 7 * 3600_000) // read with getUTC*
export const vnClock = () => vietnam().toISOString().slice(11, 16)
export const vnPeriod = (): 'day' | 'dusk' | 'night' => {
  const hour = vietnam().getUTCHours()
  return hour >= 6 && hour < 17 ? 'day' : hour >= 17 && hour < 19 ? 'dusk' : 'night'
}
