/**
 * WHAT EACH SHOP WINDOW SHOWS.
 * To use your own picture: save it as public/interiors/<store id>.webp
 * (e.g. public/interiors/apple.webp, about 1600x700). It replaces the drawing and photo.
 */
import { cover, load, type Paint } from './signage'

type Prop = 'tables' | 'screens' | 'aisles' | 'counter' | 'racks' | 'bricks' | 'sneakers' | 'booths'
type View = { bays: number; door: number; prop: Prop; wall: string; tone: string; poster: string }
export const views: Record<string, View> = {
  starbucks: { bays: 4, door: 0, prop: 'counter', wall: '#5a3d28', tone: '#00704a', poster: 'HOLIDAY LATTE' },
  'pizza-4ps': { bays: 5, door: 2, prop: 'booths', wall: '#3a2a22', tone: '#c58b4a', poster: 'WOOD FIRED' },
  mcdonalds: { bays: 4, door: 3, prop: 'booths', wall: '#8c1d18', tone: '#ffc72c', poster: 'FESTIVE MENU' },
  '7-eleven': { bays: 5, door: 2, prop: 'aisles', wall: '#f4f6ee', tone: '#00804a', poster: '' },
  miniso: { bays: 3, door: 1, prop: 'racks', wall: '#fbf1f1', tone: '#e60012', poster: 'NEW IN' },
  nike: { bays: 3, door: 0, prop: 'sneakers', wall: '#15181d', tone: '#ff6a13', poster: 'JUST RUN' },
  highlands: { bays: 3, door: 2, prop: 'counter', wall: '#6b231f', tone: '#e8c48a', poster: 'PHIN COFFEE' },
  kfc: { bays: 5, door: 1, prop: 'booths', wall: '#f3e8da', tone: '#b3161c', poster: 'BUCKET DEAL' },
  'circle-k': { bays: 4, door: 1, prop: 'aisles', wall: '#fff6ea', tone: '#d71920', poster: '' },
  lego: { bays: 4, door: 2, prop: 'bricks', wall: '#ffd500', tone: '#1f75c9', poster: 'BUILD 2027' },
  apple: { bays: 2, door: 1, prop: 'tables', wall: '#eeede9', tone: '#b9895a', poster: '' },
  samsung: { bays: 6, door: 4, prop: 'screens', wall: '#0b1636', tone: '#4aa8ff', poster: 'GALAXY' },
}

export const paintInterior = (id: string, photo?: string): Paint => (g, W, H, redraw) => {
  const v = views[id]
  const r = (color: string, x: number, y: number, w: number, h: number) => { g.fillStyle = color; g.fillRect(x * W, y * H, w * W, h * H) }
  const goods = ['#e54b3c', '#f2b01e', '#2a7fd4', '#35a66a', '#f4efe4', '#8a5ac2']
  const room = () => {
    r(v.wall, 0, 0, 1, 1)
    r('rgba(0,0,0,.2)', 0, .76, 1, .24)
    for (let i = 0; i < 9; i++) r('#fff6d8', .04 + i * .11, .05, .06, .025)
  }
  const props = () => {
    if (v.prop === 'aisles') {
      // One-point perspective shelving, like looking down real aisles.
      for (let a = 0; a < 4; a++) for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 7; k++) {
        const near = 1 - k * .11, x = (a + .5) / 4 + s * .115 * near - .012
        for (let row = 0; row < 4; row++) r(goods[(a + k + row + (s > 0 ? 2 : 0)) % 6], x, .5 + (row - 2) * .17 * near, .024, .12 * near)
      }
      r(v.tone, 0, .14, 1, .05)
    } else if (v.prop === 'tables') {
      for (const x of [.08, .4, .72]) {
        r(v.tone, x, .74, .22, .05); r(v.tone, x + .02, .79, .015, .17); r(v.tone, x + .185, .79, .015, .17)
        for (let i = 0; i < 3; i++) { r('#22252b', x + .02 + i * .065, .65, .05, .085); r('#9fd0ff', x + .024 + i * .065, .66, .042, .065) }
      }
    } else if (v.prop === 'screens') {
      for (let i = 0; i < 5; i++) { r('#05070d', .03 + i * .195, .2 + (i % 2) * .08, .16, .42); r(goods[(i + 2) % 6], .04 + i * .195, .22 + (i % 2) * .08, .14, .38) }
      r(v.tone, 0, .7, 1, .025); for (let i = 0; i < 9; i++) r('#dfe9ff', .06 + i * .105, .74, .035, .13)
    } else if (v.prop === 'counter') {
      r('#2b1a10', .08, .66, .84, .3); r(v.tone, .08, .64, .84, .035)
      for (let i = 0; i < 4; i++) { r('#1d1d1d', .14 + i * .2, .2, .14, .18); r(v.tone, .155 + i * .2, .24, .11, .015); r('#ddd', .2 + i * .2, .52, .05, .12) }
    } else if (v.prop === 'booths') {
      for (let i = 0; i < 4; i++) {
        const x = .04 + i * .25
        r(v.tone, x, .62, .05, .34); r(v.tone, x + .15, .62, .05, .34); r('#f5e6c8', x + .045, .74, .11, .035); r('#4a2c1c', x + .093, .77, .014, .2)
        r('#ffe2a0', x + .075, .2, .05, .08); r('#222', x + .099, 0, .002, .2)
      }
    } else if (v.prop === 'racks') {
      for (let row = 0; row < 3; row++) { r('#d9c9c9', .03, .42 + row * .2, .94, .02); for (let i = 0; i < 16; i++) r(goods[(i + row * 2) % 6], .04 + i * .058, .31 + row * .2, .04, .11) }
    } else if (v.prop === 'bricks') {
      for (let i = 0; i < 9; i++) for (let j = 0; j <= (i * 5) % 4; j++) {
        r(goods[(i + j) % 4], .03 + i * .107, .86 - j * .12, .095, .115)
        for (const o of [.012, .057]) r(goods[(i + j) % 4], .03 + i * .107 + o, .84 - j * .12, .025, .025)
      }
    } else {
      for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
        const x = .05 + i * .16, y = .28 + row * .22
        r(v.tone, x, y + .09, .12, .012); r(goods[(i + row) % 6], x + .02, y + .03, .08, .055); r('#fff', x + .015, y + .072, .095, .018)
      }
    }
  }
  const poster = () => {
    if (!v.poster) return
    const x = (v.door + 1) % v.bays / v.bays + .02, w = Math.min(.16, 1 / v.bays - .04)
    r('#fff', x - .005, .18, w + .01, .4); r(v.tone, x, .19, w, .38)
    g.fillStyle = v.tone === '#ffc72c' || v.tone === '#e8c48a' ? '#201410' : '#fff'
    g.font = `800 ${H * .06}px system-ui, sans-serif`; g.textAlign = 'center'
    v.poster.split(' ').forEach((word, i) => g.fillText(word, (x + w / 2) * W, H * (.35 + i * .09), w * W * .9))
  }
  room(); props(); poster(); redraw()
  const generated = () => {
    if (photo) load(photo, img => { cover(g, img, W, H); r('rgba(0,0,0,.08)', 0, 0, 1, 1); g.save(); g.globalAlpha = .96;  g.restore(); poster(); redraw() })
  }
  load(`interiors/${id}.webp`, img => { cover(g, img, W, H); redraw() }, generated)
}
