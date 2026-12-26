import { GridHelper, PerspectiveCamera, Scene } from 'three'
import { createClock, createFrame } from './clock.ts'
import { SEED } from './config.ts'
import { createFinish } from './finish.ts'
import { createCulledDraw } from './instances.ts'
import { createSurfacePrewarm } from './prewarm.ts'
import type { Context, Part } from './types'

// Even a same-aspect resize can clear the canvas without changing the lens.
const resized = new WeakSet<Context['renderer']>()

export function createContext(renderer: Context['renderer'], params: URLSearchParams): Context {
  // Keep depth precision for the clock face and layered windows across the inlet.
  const camera = new PerspectiveCamera(36, 1, 0.5, 3200)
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
  resized.add(renderer)
}

export function run(ctx: Context, world: Part, onError: (error: unknown) => void, params?: URLSearchParams) {
  const { renderer, scene, camera } = ctx
  const finish = params && createFinish(renderer, params)
  let prewarm = params?.get('quality') === 'low' ? undefined : createSurfacePrewarm(renderer)
  let frame = createFrame(ctx.clock, world)
  const page = renderer.domElement?.ownerDocument
  const rebase = () => { frame = createFrame(ctx.clock, world) }
  const adaptive = params?.get('adaptive') !== '0'
  let culledDraw: (() => void) | undefined
  const pose = camera.matrixWorld.clone()
  const lens = camera.projectionMatrix.clone()
  let presentedTime: number | undefined
  let presentedReduced = false
  const grid = scene.children.length ? null : new GridHelper(500, 25, 0xb3cce5, 0x445978)
  if (grid) scene.add(grid)

  page?.addEventListener('visibilitychange', rebase)
  renderer.setAnimationLoop(now => {
    try {
      if (page?.hidden) return
      const reduced = frame(now) && adaptive
      // Let navigation and audio tick, but keep the last composited image and
      // draw statistics while the deterministic world and camera are still.
      const sizeChanged = resized.delete(renderer)
      camera.updateMatrixWorld()
      const idle = ctx.clock.paused && !presentedReduced && !sizeChanged && ctx.clock.time === presentedTime &&
        pose.equals(camera.matrixWorld) && lens.equals(camera.projectionMatrix)
      if (!idle) {
        if (reduced) {
          culledDraw ??= createCulledDraw(ctx)
          culledDraw()
        } else renderer.render(scene, camera)
        finish?.apply()
        pose.copy(camera.matrixWorld)
        lens.copy(camera.projectionMatrix)
        presentedTime = ctx.clock.time
        presentedReduced = reduced
      }
      if (prewarm?.()) prewarm = undefined
    } catch (error) {
      renderer.setAnimationLoop(null)
      onError(error)
    }
  })

  return () => {
    prewarm = undefined
    page?.removeEventListener('visibilitychange', rebase)
    renderer.setAnimationLoop(null)
    if (grid) {
      scene.remove(grid)
      grid.dispose()
    }
    finish?.dispose()
    world.dispose?.()
  }
}
