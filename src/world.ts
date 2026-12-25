import { Color, DirectionalLight, Fog, HemisphereLight, PointLight } from 'three'
import type { Context, Part } from './core/types'
import { createEnvironment } from './environment'
import { createRailway } from './railway'
import { createTown } from './town'
import { createCast } from './cast'
import { createDirector } from './director'
import { createWaterfront } from './waterfront'
import { createEmbankment } from './embankment'
import { createPlayer } from './ui/player'

export function createWorld(ctx: Context): Part {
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
  const parts: Part[] = [director, createEnvironment(ctx,low?'low':'high'), createTown(ctx),
    createEmbankment(ctx), createWaterfront(ctx), createCast(ctx), createPlayer(ctx, director)]
  return {
    update(t, dt) {
      const shot = t%90
      for (const part of parts) part.update?.(t, dt)
      // During the handoff the railway is entirely behind the camera. Rejoin
      // the approach there so every 90-second flight opens on the same train.
      railway.update?.(director.mode==='train' ? t : shot<54 ? shot : shot+270,dt)
    },
    dispose() {
      for (const part of parts.reverse()) part.dispose?.()
      railway.dispose?.()
      scene.remove(moon, sky, lantern)
    },
  }
}
