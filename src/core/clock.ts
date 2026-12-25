import type { Context, Part } from './types'

export const PERIOD = 360

function wrap(seconds: number) {
  const t = seconds % PERIOD
  return t < 0 ? t + PERIOD : t || 0
}

export function createClock(params = new URLSearchParams()): Context['clock'] {
  const clock = {
    time: 0,
    paused: params.get('paused') === '1',
    seek(seconds: number) {
      if (Number.isFinite(seconds)) clock.time = wrap(seconds)
    },
  }
  clock.seek(Number(params.get('t')))
  return clock
}

export function createFrame(clock: Context['clock'], world: Part) {
  let previous: number | undefined
  let lastTime = clock.time
  let slow = 0
  let fast = 0
  let reduced = false
  return (nowMs: number) => {
    const elapsed = Math.max(0, (nowMs - (previous ?? nowMs)) / 1000)
    previous = nowMs
    const seek = lastTime !== clock.time
    if (clock.paused || seek) {
      slow = fast = 0
    } else {
      // Enter below 20 FPS and recover above 40 FPS to avoid toggling near budget.
      slow = elapsed > 0.05 ? slow + 1 : 0
      fast = elapsed < 0.025 ? fast + 1 : 0
      if (slow >= 5) reduced = true
      if (fast >= 120) reduced = false
    }
    // Absorb isolated stalls. At sustained low FPS allow the story to keep up
    // down to 3 FPS, without jumping a whole shot on a very long frame.
    const dt = Math.min(slow >= 3 ? 1 / 3 : 0.1, elapsed)
    if (!clock.paused) clock.time = wrap(clock.time + dt)
    lastTime = clock.time
    // Navigation still needs real frame time when the story is paused.
    world.update?.(clock.time, dt)
    return reduced && !clock.paused
  }
}
