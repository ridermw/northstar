import { GridHelper, PerspectiveCamera, Scene } from 'three'
import { createClock, createFrame } from './clock.ts'
import { SEED } from './config.ts'
import type { Context, Part } from './types'

export function createContext(renderer: Context['renderer'], params: URLSearchParams): Context {
  const camera = new PerspectiveCamera(36, 1, 0.12, 3200)
  camera.position.set(0, 58, 410)
  camera.lookAt(0, 12, 0)
  return { scene: new Scene(), camera, renderer, seed: SEED, clock: createClock(params) }
}

export function resize({ renderer, camera }: Context, width: number, height: number, dpr: number) {
  width = Math.max(1, width)
  height = Math.max(1, height)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(dpr)
  renderer.setSize(width, height, false)
}

export function run(ctx: Context, world: Part, onError: (error: unknown) => void) {
  const { renderer, scene, camera } = ctx
  const frame = createFrame(ctx.clock, world)
  const grid = scene.children.length ? null : new GridHelper(500, 25, 0xb3cce5, 0x445978)
  if (grid) scene.add(grid)

  renderer.setAnimationLoop(now => {
    try {
      frame(now)
      renderer.render(scene, camera)
    } catch (error) {
      renderer.setAnimationLoop(null)
      onError(error)
    }
  })

  return () => {
    renderer.setAnimationLoop(null)
    if (grid) {
      scene.remove(grid)
      grid.dispose()
    }
    world.dispose?.()
  }
}
