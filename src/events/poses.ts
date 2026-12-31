/** New Year behaviour: who does what, and where their arms go. Directions are [outward, up, forward]. */
export type Act = 'crowd' | 'talk' | 'photo' | 'selfie' | 'pose' | 'dance'
type Dir = [number, number, number]
export type Arm = [upper: Dir, fore: Dir]
export type Gesture = { l: Arm; r: Arm; lift: number; talking?: boolean; phone?: 'photo' | 'selfie'; flash?: boolean }
export type Social = { act: Act; phase: number; group: number; slot: number; size: number }

const down: Arm = [[.12, -1, 0], [.05, -1, .12]]

/** `t` drives motion; `clock` is seconds relative to midnight. */
export function gesture(p: Social, t: number, clock: number, id: number): Gesture {
  const w = t + p.phase, beat = Math.sin(w * 7)
  const cheer: Gesture = { l: [[.55, .8, .1], [.15 + beat * .25, 1, .1]], r: [[.55, .8, .1], [.15 - beat * .25, 1, .1]], lift: Math.max(0, beat) * .12 }
  const wave: Gesture = { l: down, r: [[.8, .35, .2], [Math.sin(w * 8) * .65, 1, .15]], lift: 0 }
  const photo: Gesture = { l: [[.1, -.55, .8], [-.5, .65, .55]], r: [[.1, -.55, .8], [-.5, .65, .55]], lift: 0, phone: 'photo', flash: (t * .4 + p.phase) % 1 < .035 }
  const idle: Gesture = { l: down, r: down, lift: 0 }

  if (p.act === 'dance') return { l: [[.8, .2 + beat * .6, .2], [.2, 1, .2]], r: [[.8, .2 - beat * .6, .2], [.2, 1, .2]], lift: Math.abs(beat) * .1 }
  // Final ten seconds: everyone punches the air together, once per second.
  if (clock >= -10 && clock < 0) {
    const pump = Math.max(0, Math.cos(clock * Math.PI * 2))
    return { l: down, r: [[.45, .1 + pump * .7, .5], [0, 1, .25]], lift: pump * .07 }
  }
  // Midnight: the whole crowd erupts, except people busy filming it.
  if (clock >= 0 && clock < 25) return p.act === 'photo' || p.act === 'selfie' ? (p.act === 'selfie' ? selfie() : photo) : id % 4 ? cheer : wave

  if (p.act === 'talk') {
    const talking = Math.floor(t / 2.6 + p.group) % p.size === p.slot
    if (!talking) return idle
    const g = Math.sin(w * 3.1)
    return { l: down, r: [[.15, -1, .25], [-.15 + g * .2, .2 + g * .35, 1]], lift: 0, talking }
  }
  if (p.act === 'photo') return photo
  if (p.act === 'selfie') return selfie()
  if (p.act === 'pose') return { l: down, r: [[.65, -.4, .35], [.1, 1, .25]], lift: 0 }

  // Loose spectators change activity every few seconds.
  const roll = (id * 7 + Math.floor(w / 7) * 13) % 20
  const hype = clock > 0 ? 7 : 3
  return roll < hype ? cheer : roll < hype + 4 ? wave : roll < hype + 7 ? photo : idle

  function selfie(): Gesture {
    return { l: [[.6, -.4, .4], [.1, 1, .3]], r: [[.2, .1, 1], [-.1, .4, .9]], lift: 0, phone: 'selfie', flash: (t * .3 + p.phase) % 1 < .03 }
  }
}
