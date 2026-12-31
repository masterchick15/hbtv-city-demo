/** Sixteen different shop windows (bakery, fashion, café…) painted into the shared ground-floor texture. No text. */
export function paintShops(c: CanvasRenderingContext2D, size: number) {
  const walls = ['#f3d9a4', '#e9b8a7', '#bfe0d2', '#c9d8ef', '#f1e6cf', '#d9c2e6', '#f6c98f', '#cfe3b4']
  const trims = ['#8c2f39', '#1f4e5f', '#2f5d3a', '#b5651d', '#27364f', '#7a3b69', '#a63a2a', '#3d3a36']
  const goods = ['#d1495b', '#edae49', '#00798c', '#30638e', '#66a182', '#f4a261', '#8d5a97', '#fdf0d5']
  const cell = size / 4, u = cell / 100
  const box = (x: number, y: number, w: number, h: number, fill: string) => { c.fillStyle = fill; c.fillRect(x * u, y * u, w * u, h * u) }
  const dot = (x: number, y: number, r: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.arc(x * u, y * u, r * u, 0, Math.PI * 2); c.fill() }
  for (let i = 0; i < 16; i++) {
    const col = i % 4, row = Math.floor(i / 4), kind = (col + row * 2) % 8, tone = (i * 3 + row) % 8
    const pick = (n: number) => goods[(n + i) % 8]
    c.save(); c.translate(col * cell, row * cell)
    box(0, 0, 100, 100, trims[tone]); box(6, 18, 88, 74, walls[(tone + 3) % 8])
    for (let x = 6; x < 94; x += 11) box(x, 7, 5.5, 11, walls[tone]) // striped valance
    if (kind === 0) for (let s = 0; s < 3; s++) { box(10, 40 + s * 17, 80, 2, '#6b4a2f'); for (let k = 0; k < 7; k++) dot(16 + k * 11, 37 + s * 17, 4.5, k % 2 ? '#c8853c' : '#e3ac5f') } // bakery
    else if (kind === 1) for (let k = 0; k < 3; k++) { const x = 22 + k * 28; dot(x, 38, 5, '#2b2421'); box(x - 8, 44, 16, 26, pick(k)); box(x - 6, 70, 4, 20, '#2b2421'); box(x + 2, 70, 4, 20, '#2b2421') } // fashion
    else if (kind === 2) for (let k = 0; k < 3; k++) { const x = 22 + k * 28; box(x - 1, 18, 2, 14, '#3a2c22'); dot(x, 36, 6, '#fff3b0'); box(x - 10, 66, 20, 3, '#5a3a26'); box(x - 1.5, 69, 3, 20, '#5a3a26') } // café
    else if (kind === 3) for (let k = 0; k < 18; k++) { const x = 15 + (k % 6) * 14, y = 48 + Math.floor(k / 6) * 15; box(x - 4, y + 3, 8, 8, '#9c5b3b'); dot(x - 2, y, 4.5, '#3f7d46'); dot(x + 2, y - 3, 3.5, pick(k)) } // florist
    else if (kind === 4) for (let s = 0; s < 4; s++) { let x = 10; for (let k = 0; x < 86; k++) { const w = 3 + (k * 7 % 4); box(x, 25 + s * 17 + (k % 3), w, 14 - (k % 3), pick(k * 3 + s)); x += w + 1 } box(8, 39 + s * 17, 84, 2, '#4a3425') } // books
    else if (kind === 5) for (let s = 0; s < 2; s++) for (let k = 0; k < 4; k++) { const x = 11 + k * 20, y = 50 + s * 22; box(x, y + 6, 18, 12, '#8a5a33'); for (let f = 0; f < 3; f++) dot(x + 4 + f * 5, y + 5, 3.6, pick(k + s * 2)) } // greengrocer
    else if (kind === 6) { for (let k = 0; k < 3; k++) { box(10 + k * 28, 30, 24, 17, '#111923'); box(12 + k * 28, 32, 20, 13, pick(k + 2)) } box(14, 66, 72, 5, '#f7f7f7'); for (let k = 0; k < 5; k++) box(19 + k * 13, 58, 6, 8, '#20262e') } // electronics
    else { for (let s = 0; s < 2; s++) { box(9, 40 + s * 15, 82, 2, '#2a1b12'); for (let k = 0; k < 12; k++) box(12 + k * 6.6, 29 + s * 15, 3.5, 11, pick(k)) } box(8, 68, 84, 22, '#4a2c1d'); for (let k = 0; k < 4; k++) dot(20 + k * 20, 75, 3, '#ffd27d') } // bar
    box(6, 92, 88, 8, '#4c4540')
    for (const x of [6, 36, 64, 92.5]) box(x, 18, 1.5, 74, trims[tone]) // mullions
    c.restore()
  }
}
