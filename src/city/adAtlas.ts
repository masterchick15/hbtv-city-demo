import type { UVRect } from './materials'

const W = 2048, H = 1024
const screens = [['PHỞ ĐÊM', 'NÓNG HỔI · 24/7', '#ff3d2e', '#ffb000'], ['CÀ PHÊ SỮA', 'ĐẬM VỊ SÀI GÒN', '#3a1c0f', '#e0913a'],
  ['HBTV LIVE', 'TRỰC TIẾP TỐI NAY', '#14106b', '#00c2ff'], ['MÙA HÈ XANH', 'DU LỊCH BIỂN', '#006d77', '#7be495']]
const blades = [['TRÀ SỮA', '#e6287e'], ['KARAOKE', '#6a22d8'], ['BÁNH MÌ', '#e8590c'], ['NHÀ SÁCH', '#0b7a4b'],
  ['BIA HƠI', '#c99700'], ['THỜI TRANG', '#111827'], ['HẢI SẢN', '#0367a6'], ['SPA', '#b4235a']]

/** Original artwork for the city's LED screens (top row) and vertical shop signs (below). */
export function drawAds(g: CanvasRenderingContext2D) {
  const glow = (x: number, y: number, r: number, color: string) => {
    const fill = g.createRadialGradient(x, y, 0, x, y, r)
    fill.addColorStop(0, color); fill.addColorStop(1, 'transparent')
    g.fillStyle = fill; g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  screens.forEach(([title, line, from, to], i) => {
    const x = i * 512
    g.save(); g.beginPath(); g.rect(x, 0, 512, 320); g.clip()
    const bg = g.createLinearGradient(x, 0, x + 512, 320)
    bg.addColorStop(0, from); bg.addColorStop(1, to)
    g.fillStyle = bg; g.fillRect(x, 0, 512, 320)
    glow(x + 400, 90, 210, '#ffffffaa'); glow(x + 60, 300, 180, `${to}`)
    g.strokeStyle = '#ffffff55'; g.lineWidth = 10
    for (let r = 50; r < 170; r += 36) { g.beginPath(); g.arc(x + 400, 90, r, 0, Math.PI * 2); g.stroke() }
    g.fillStyle = '#fff'; g.shadowColor = '#000a'; g.shadowBlur = 14
    g.font = '900 68px sans-serif'; g.fillText(title, x + 26, 220, 460)
    g.font = '700 30px sans-serif'; g.fillText(line, x + 28, 272, 460)
    g.restore()
  })
  blades.forEach(([word, color], i) => {
    const x = i * 256
    g.fillStyle = color; g.fillRect(x, 320, 256, 704)
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(x + 14, 334, 228, 676)
    const letters = [...word.replace(/ /g, '')], step = 640 / letters.length
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.font = `900 ${Math.min(150, step * .9)}px sans-serif`
    letters.forEach((c, k) => g.fillText(c, x + 128, 352 + step * (k + .5)))
    g.textAlign = 'start'; g.textBaseline = 'alphabetic'
  })
}

const rect = (x: number, y: number, w: number, h: number): UVRect => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H]
export const screenRect = (i: number) => rect((i % 4) * 512, 0, 512, 320)
export const bladeRect = (i: number) => rect((i % 8) * 256, 320, 256, 704)
