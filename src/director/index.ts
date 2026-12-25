import type { Context, Part } from '../core/types'
import { trainPose } from '../railway/index.ts'
import { followTrain, tour } from './tour.ts'

export type Mode = 'tour' | 'train' | 'square' | 'santa' | 'reveal'

const stills = { reveal: 0, square: 30, santa: 60 }

export function createDirector(ctx: Context): Part & { go: (mode: Mode) => void; mode: Mode } {
  let mode: Mode = 'tour'

  function update(t: number) {
    if (mode === 'train') followTrain(ctx.camera, trainPose(t), t)
    else tour(ctx.camera, mode === 'tour' ? t : stills[mode])
  }

  update(ctx.clock.time)
  return {
    get mode() { return mode },
    go(next) {
      mode = next
      update(ctx.clock.time)
    },
    update,
  }
}
