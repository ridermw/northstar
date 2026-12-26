import type { WebGLRenderer } from 'three'
import { surface } from '../materials.ts'

// The facing enters the train camera before the vaults. Borrow only complete
// sets from this world's bank; the bank still owns their lifetime.
export function createSurfacePrewarm(renderer: WebGLRenderer) {
  const sets = [surface('stone'), surface('granite')]
  // The handoff material falls back to the plain coat if either scan is missing.
  const fleece = surface('fleece'), wool = surface('wool')
  if (fleece && wool) sets.push(fleece, wool)
  const queue = sets.flatMap(set =>
    set ? [set.arm, set.normal, set.color] : [])
  if (!queue.length) return

  // Called after visible frames, including idle ticks. True retires the queue.
  // Leave the first two frames for startup, then upload every other tick.
  let wait = 2
  return () => {
    if (wait-- > 0) return false
    wait = 1
    try {
      if (renderer.getContext().isContextLost()) return false
      while (queue.length) {
        const texture = queue.shift()!
        if (renderer.properties.has(texture)) continue
        renderer.initTexture(texture)
        break
      }
      return queue.length === 0
    } catch (error) {
      // A speculative upload must not stop playback. Let normal rendering retry.
      console.warn('Skipping surface texture warmup', error)
      return true
    }
  }
}
