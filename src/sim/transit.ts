import { districts, fraction, stationStep } from '../city/plan'

export const runTime = 16
export const dwell = 9
export const interval = dwell + runTime
export const cycle = interval * districts.length
export const fleetSize = 5
export const headway = cycle / fleetSize

export function trainAt(time: number, id: number) {
  const clock = fraction((time + id * headway) / cycle) * cycle
  const from = Math.min(districts.length - 1, Math.floor(clock / interval))
  const phase = clock - interval * from
  const stopped = phase < dwell
  const u = Math.max(0, (phase - dwell) / runTime)
  // Trapezoidal velocity, with equal acceleration and braking distances.
  const ease = .22
  const s = u < ease ? u * u / (2 * ease) : u > 1 - ease ? 1 - ease - (1 - u) ** 2 / (2 * ease) : u - ease / 2
  return {
    id, from, next: (from + 1) % districts.length, phase, stopped,
    angle: (from + s / (1 - ease)) * stationStep,
    doors: stopped ? Math.max(0, Math.min(1, phase * 2.1, (dwell - phase) * 2.1)) : 0,
  }
}

export function timetable(time: number) {
  return Array.from({ length: fleetSize }, (_, id) => trainAt(time, id))
}

export function stationStatus(time: number, index: number) {
  const clock = time - index * interval
  const phase = ((clock % headway) + headway) % headway
  const id = ((-Math.floor(clock / headway) % fleetSize) + fleetSize) % fleetSize
  return { id, phase, eta: phase < dwell ? 0 : headway - phase, boarding: phase > .38 && phase < dwell - .49 }
}