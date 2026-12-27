import * as T from 'three/webgpu'
import { building } from './architecture'
import { City, cyan, footprint, ink, porcelain, silver } from './geometry'
import { bench, garden, lawn, palm, streetlight } from './landscape'
import { pitch, stadium } from './stadium'

function academy(c: City) {
  building(c, 'Football Academy', 438, -257, 74, 26, 15, { style: 'civic', r: 4, accent: cyan })
  for (const z of [-348, -181]) {
    lawn(c, 438, z, 78, 115)
    pitch(c, 438, .06, z, 93, 60, true)
    for (const s of [-1, 1]) {
      for (const j of [-1, 1]) {
        const x = 438 + s * 36, t = z + 45 * j
        c.column(x, 8, t, .22, 16, silver, 'metal')
        c.box(x, 16, t, 3.2, 1.5, .64, ink, 'metal')
        c.box(x, 16, t - j * .35, 3, 1.36, .2, porcelain, 'light')
        c.flat(x, .12, t, 31, 31, 0xb8e7ff, 'halo')
      }
    }
    for (let j = 0; j < 5; j++) c.box(400 - j, .23 + j * .46, z, 1, .49 + j * .81, 48, j % 2 ? silver : 0x326098)
  }
}

export class FootballZone {
  private ball: T.Group
  private elapsed = 2
  private side = 0
  private keeper = 0
  private keeperMesh: T.Mesh
  score = 0
  shots = 0
  constructor(c: City) {
    c.cap(footprint(208, -170, 21, 34, 3), .074, 0xdffbce, 'grass')
    c.flat(208, .083, -175, 13.5, .16, porcelain)
    c.flat(208, .083, -164, .49, .49, porcelain)
    for (const s of [-1, 1]) {
      c.box(208 + s * 3.66, 1.29, -182, .12, 2.5, .13, porcelain)
      c.box(208 + s * 6.8, 2.15, -183, .36, 4.3, .36, ink, 'metal')
      c.flat(208 + s * 6.68, .083, -178.5, .16, 7, porcelain)
    }
    c.box(208, 2.5, -182, 7.4, .12, .12, porcelain)
    c.box(208, 1.5, -185.5, 17, 3, .4, 0x144e6d)
    c.map.block(208, -185.5, 17, .4, 3)
    c.plaque('Football Zone', 208, 4.37, -182.9, 14, 1.93, cyan)
    c.map.entrance(208, -164, 'Take a penalty', 'football')
    this.ball = new T.Group()
    const sphere = new T.Mesh(new T.SphereGeometry(.196, 18, 14), c.palette.m.stone)
    const patch = new T.Mesh(new T.DodecahedronGeometry(.201), new T.MeshStandardMaterial({ color: ink, wireframe: true }))
    this.ball.add(sphere, patch); this.ball.position.set(208, .29, -164)
    this.keeperMesh = new T.Mesh(new T.BoxGeometry(1.45, 2, .14), new T.MeshBasicMaterial({ color: 0xff534f }))
    this.keeperMesh.position.set(208, 1, -182)
    c.scene.add(this.ball, this.keeperMesh)
  }
  kick(t: number, angle: number) {
    if (this.elapsed < 1.55) return 'Ball returning...'
    this.elapsed = 0
    this.side = Math.sin(angle) * 18
    const onTarget = Math.abs(this.side) < 3.53 && Math.cos(angle) > 0
    this.shots++
    const goal = onTarget && Math.abs(Math.sin((t + .75) * 2.35) * 2.7 - this.side) > .89
    if (goal) this.score++
    return `${goal ? 'Goal!' : onTarget ? 'Saved!' : 'Off target'}  ${this.score} / ${this.shots}`
  }
  update(dt: number, t: number) {
    this.keeper = Math.sin(t * 2.35) * 2.7
    this.keeperMesh.position.x = 208 + this.keeper
    this.elapsed += dt
    const u = Math.max(0, 1 - Math.abs(1 - this.elapsed / .75))
    this.ball.position.set(208 + this.side * u, .3 + Math.sin(u * 2.4) * 1.78, -164 - 18 * u)
    this.ball.rotation.x = u * -26
  }
}

export function constructSports(c: City) {
  stadium(c, false); academy(c)
  for (let i = 0; i < 3; i++) {
    building(c, ['Sports Science Center', 'Sports Medicine', 'Hall of Fame'][i], 169 + 86 * i, -398, 70, 26, i === 2 ? 16 : 31,
      { style: i === 2 ? 'civic' : 'office', trim: silver, accent: cyan, r: 7 })
  }
  building(c, 'Indoor Sports Arena', 335, -164, 76, 55, 19, { r: 15, style: 'studio', accent: cyan })
  c.orb(335, 19, -164, 36, 9, 26, 0xacc1d8, 'metal')
  building(c, 'Fan Store', 274, -142, 27, 17, 9, { yaw: Math.PI, style: 'shop', accent: cyan })
  c.ring(247, .083, -177, 19, 18, .74, cyan, 'light')
  for (let i = 0; i < 5; i++) {
    const z = -202 + i * 15
    for (const x of [227, 288]) {
      streetlight(c, x, z, 7.6, cyan)
      c.box(x, 5, z, .21, 3.95, 2, i % 2 ? 0x347ade : 0xfafaff)
      bench(c, x + 1, z + 3, x === 227 ? 1.57 : -1.57)
    }
    palm(c, 307 + i * 13, -204, 8)
  }
  garden(c, 139, -282, 13, 149, 18)
  garden(c, 375, -265, 7, 124, 14)
  for (const x of [160, 355]) for (const z of [-362, -213]) garden(c, x, z, 30, 24, 9)
  return new FootballZone(c)
}