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
  return (nowMs: number) => {
    const dt = Math.min(0.1, Math.max(0, (nowMs - (previous ?? nowMs)) / 1000))
    previous = nowMs
    if (!clock.paused) clock.time = wrap(clock.time + dt)
    // Navigation still needs real frame time when the story is paused.
    world.update?.(clock.time, dt)
  }
}
