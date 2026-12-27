import { rails } from './architecture'
import { City, cyan, ellipse, golden, ink, porcelain, silver, warm } from './geometry'
import { bench } from './landscape'
import { polar, railHeight, railRadius, stations, TAU } from './plan'
import { offset } from './spatial'
import { MobileBatch } from '../sim/mobile'
import { timetable } from '../sim/transit'

const R = railRadius, Y = railHeight
const blue = 0x237dff

function tracks(c: City) {
  const ring = (r: number) => ellipse(0, 0, r, r, 256)
  c.skin(ring(R + 2.7), ring(R + 2.7), Y - 2.57, Y - .77, 0x66798c, 'metal')
  c.skin(ring(R - 2.7), ring(R - 2.7), Y - .77, Y - 2.57, 0x66798c, 'metal')
  c.skin(ring(R + 2.7), ring(R - 2.7), Y - .77, Y - .77, ink)
  c.skin(ring(R - 2.7), ring(R + 2.7), Y - 2.57, Y - 2.57, 0x46576e)
  for (const s of [-1, 1]) {
    const r = R + s * 2.77, up = s * .67
    c.skin(ring(r), ring(r), Y - 1.65 - up, Y - 1.65 + up, blue, 'light')
    c.skin(ring(r + .04 * s), ring(r + .04 * s), Y - 1.65 - up * .37, Y - 1.65 + up * .37, cyan, 'light')
    c.skin(ring(r + .33), ring(r - .42), Y - .75, Y - .75, cyan, 'light')
    c.skin(ring(r + .21), ring(r - .38), Y - 2.4, Y - 2.4, blue, 'light')
    const track = R + s * 1.08
    c.skin(ring(track + .1), ring(track - .1), Y - .56, Y - .56, silver, 'metal')
  }
  for (let i = 0; i < 84; i++) {
    const a = TAU * (i + .5) / 84
    const [x, z] = polar(a, R)
    c.column(x, 4.42, z, .82, 8.84, 0xb2bcc8)
    c.column(x, .32, z, .98, .64, 0x455160, 'metal')
    c.box(x, 8.21, z, 3.6, .86, 5.42, silver, 'stone', -a)
    c.column(x, 7.4, z, 1.12, 1.12, silver, 'metal')
    c.column(x, 1.72, z, .86, .18, cyan, 'light')
    c.flat(x, .105, z, 5.2, 5.2, 0x2a88ff, 'halo', -a)
    c.map.block(x, z, 1.75, 1.75, 9, 0, -1)
  }
}

function station(c: City, id: number) {
  const station = stations[id]
  const a = station.angle, [ox, oz] = station.at
  const p = (x: number, out: number) => offset(ox, oz, x, -out, -a)
  const box = (dx: number, y: number, r: number, w: number, h: number, d: number, color: number, mat: 'stone' | 'glass' | 'metal' | 'light' = 'stone') => {
    const [x, z] = p(dx, r); c.box(x, y, z, w, h, d, color, mat, -a)
  }
  const plaque = (name: string, x: number, y: number, r: number, w: number, h: number, facingOut: boolean) => {
    const [sx, sz] = p(x, r)
    c.plaque(name, sx, y, sz, w, h, porcelain, (facingOut ? Math.PI : 0) - a)
  }
  box(0, Y - .58, 6.8, 45, 1.16, 11, 0xd3dce1)
  box(0, Y - .32, 12.57, 45.5, .52, .62, cyan, 'light')
  box(0, Y + .019, 2.13, 44.72, .04, .41, golden)
  box(0, Y + 5.71, 6.79, 47, .53, 14.6, 0x648ea7, 'glass')
  box(0, Y + 5.62, 14.24, 47, .64, .3, blue, 'light')
  box(0, Y + 5.62, -.56, 47, .64, .3, cyan, 'light')
  for (let i = -2; i <= 2; i++) {
    box(i * 9, Y + 2.76, 9.84, .4, 5.53, .49, silver, 'metal')
    box(i * 9, Y + 5.92, 6.76, .48, .45, 14.71, silver, 'metal')
    box(i * 9, Y + 5.38, 6.76, .39, .09, 11, warm, 'light')
    if (i !== 0) {
      box(i * 9, Y / 2, 10.58, 1.16, Y, 1.18, 0xa4b7c8)
      c.map.block(...p(i * 9, 10.58), 1.2, 1.2, Y, -a)
      const [tx, tz] = p(i * 8.5, 8.91)
      bench(c, tx, tz, -a, Y)
    }
  }
  for (const s of [-1, 1]) {
    rails(c, p(22.18 * s, 1.65), p(22.18 * s, 12), Y)
    rails(c, p(22 * s, 11.86), p(3.2 * s, 11.86), Y)
    plaque(station.name, 12.52 * s, Y + 3.87, 9.54, 11.2, 1.94, false)
    plaque(station.name, 13.42 * s, Y + 3.41, 12.29, 15.43, 2.27, true)
  }
  // The glass lift core links the footway to the outside edge of each platform.
  box(0, 8.22, 13.01, 6.32, 16.44, 5.73, 0x244765, 'glass')
  c.map.block(...p(0, 13.01), 6.4, 5.8, 17, -a)
  for (const s of [-1, 1]) {
    box(s * 3.22, 8.26, 15.91, .24, 16.54, .28, cyan, 'light')
    box(s * .88, 1.8, 16, 1.66, 3.6, .16, silver, 'metal')
    box(s * .88, Y + 1.72, 10.03, 1.66, 3.4, .13, silver, 'metal')
  }
  box(0, 5, 16.9, 11.35, .47, 3.35, blue, 'light')
  plaque(station.name, 0, 6.41, 17.31, 10.81, 2.42, true)
  plaque('Metro lift', 0, Y + 3.86, 9.88, 5.54, 1.12, false)
  box(0, 10.8, 16.1, 4.91, 4.91, .36, blue, 'light')
  plaque('M', 0, 10.8, 16.33, 4.64, 4.64, true)
  c.flat(...toGround(p(0, 18)), 21, 19, 0x2b89ff, 'halo')
}

const toGround = ([x, z]: number[]): [number, number, number] => [x, .11, z]

export class Metro {
  private body: MobileBatch
  private lights: MobileBatch
  private glass: MobileBatch
  constructor(c: City) {
    tracks(c); stations.forEach((_, i) => station(c, i))
    this.body = new MobileBatch(c, 1024, 'stone')
    this.lights = new MobileBatch(c, 256, 'light')
    this.glass = new MobileBatch(c, 350, 'glass')
  }
  update(t: number, rider: number, inside: boolean) {
    for (const car of timetable(t)) {
      for (let j = -1; j <= 1; j++) {
        const a = car.angle + j * 12.68 / R
        const [x, z] = polar(a, R)
        for (const batch of [this.body, this.glass, this.lights]) batch.origin(x, Y, z, -a)
        const openView = car.id === rider && j === 0 && inside
        this.body.add(0, -.22, 0, 12.37, .46, 3.26, silver)
        this.body.add(0, 3, 0, 12.4, .38, 3.21, porcelain)
        this.body.add(0, 3.27, 0, 8.5, .28, 1.78, silver)
        this.lights.add(0, 2.77, 0, 11.55, .13, .23, warm)
        for (const s of [-1, 1]) {
          this.body.add(s * 3.66, .46, 0, 4.92, .91, 3.17, porcelain)
          this.body.add(s * 3.66, .41, 0, 4.88, .38, 3.21, blue)
          this.body.add(s * 4.69, -.36, 0, 2.2, .63, 2.79, ink)
          if (!openView) {
            this.glass.add(s * 5.99, 1.87, 0, .16, 1.91, 3, 0x102939)
          }
          for (const k of [-1, 1]) {
            if (!openView) this.glass.add(s * 3.61, 1.86, k * 1.51, 4.82, 1.9, .16, 0x264764)
            this.body.add(s * 1.14, 1.47, k * 1.59, .15, 2.84, .14, silver)
            this.body.add(s * 3.69, 1.67, k * 1.59, .11, 2.17, .15, ink)
            this.body.add(s * 5.74, 1.38, k * 1.59, .21, 2.82, .17, silver)
            this.body.add(s * 3.55, 2.57, k * 1.6, 4.7, .42, .17, porcelain)
          }
          this.body.add(s * 3.06, 1.3, .76, .56, .79, .42, 0x577390)
          this.body.add(s * 3.06, 1.79, .76, .26, .31, .25, 0xb48266)
          this.body.add(s * (.58 + car.doors), 1.41, -1.61, 1.05, 2.8, .16, porcelain)
          this.glass.add(s * (.58 + car.doors), 1.69, -1.71, .83, 1.26, .06, 0x123047)
          this.body.add(s * 1.27, 1.47, 1.41, .065, 2.91, .066, golden)
          this.lights.add(0, 2.86, s * 1.62, 12.28, .123, .08, cyan)
          if (j !== 0) this.lights.add(j * 6.15, .76, s * 1.17, .25, .28, .39, j === 1 ? 0xffffef : 0xff3647)
        }
        if (!openView) this.glass.add(0, 1.54, 1.54, 2.36, 2.82, .15, 0x243c62)
        this.body.add(0, .46, 1.33, 2.36, .92, .54, blue)
      }
    }
    this.body.flush(); this.glass.flush(); this.lights.flush()
  }
}