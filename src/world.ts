import { Color, DirectionalLight, Fog, HemisphereLight, PointLight } from 'three'
import type { Context, Part } from './core/types'
import { createEnvironment } from './environment'
import { createRailway } from './railway'
import { createTown } from './town'
import { createCast } from './cast'
import { createPassengers } from './cast/station'
import { createDirector } from './director'
import { createWaterfront } from './waterfront'
import { createEmbankment } from './embankment'
import { createValley } from './valley'
import type { Pine } from './valley/pines'
import { createPlayer } from './ui/player'
import { createProps, type loadProps } from './props'

export function createWorld(ctx: Context, models: ReturnType<typeof loadProps>['models'] = {}): Part {
  const { scene } = ctx
  scene.background = new Color(0x101c33)
  scene.fog = new Fog(0x243754, 200, 1300)
  const moon = new DirectionalLight(0xbfd7ff, 0.92)
  moon.position.set(-60, 82, -32)
  const sky = new HemisphereLight(0x94b5ea, 0x606078, 0.72)
  const lantern = new PointLight(0xffce93, 5.8, 13, 1.8)
  lantern.position.set(-2.5,4,31)
  scene.add(moon, sky, lantern)

  const director = createDirector(ctx)
  const low = new URLSearchParams(location.search).get('quality') === 'low'
  const railway = createRailway(ctx)
  const station = createPassengers(ctx)
  const bankTrees:Pine[]=[]
  const parts: Part[] = [createEnvironment(ctx,low?'low':'high'), createTown(ctx),
    createEmbankment(ctx,bankTrees), createValley(ctx,low,bankTrees), createWaterfront(ctx), createCast(ctx),
    createProps(ctx,models)]
  const player = createPlayer(ctx,director)
  const { camera, renderer, clock } = ctx
  const pose = camera.matrixWorld.clone(), lens = camera.projectionMatrix.clone()
  let previousTime:number|undefined, previousMode = director.mode, lastHeight = 0, lastWidth = 0
  return {
    update(t, dt) {
      director.update?.(t,dt)
      player.update?.(t,dt)
      camera.updateMatrixWorld()
      const {width,height} = renderer.domElement
      if (clock.paused && previousTime === t && previousMode === director.mode &&
          lastHeight===height && lastWidth===width && pose.equals(camera.matrixWorld) &&
          lens.equals(camera.projectionMatrix)) return
      previousTime=t; previousMode=director.mode; lastWidth=width; lastHeight=height
      pose.copy(camera.matrixWorld); lens.copy(camera.projectionMatrix)
      const shot = t%90
      for (const part of parts) part.update?.(t, dt)
      // During the handoff the railway is entirely behind the camera. Rejoin
      // the approach there so every 90-second flight opens on the same train.
      const railTime=director.mode==='train' ? t : shot<54 ? shot : shot+270
      railway.update?.(railTime,dt)
      station.update?.(railTime,dt)
    },
    dispose() {
      player.dispose?.()
      director.dispose?.()
      for (const part of parts.reverse()) part.dispose?.()
      railway.dispose?.()
      station.dispose?.()
      scene.remove(moon, sky, lantern)
    },
  }
}
