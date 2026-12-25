import type { Context, Part } from '../core/types'
import { TownKit } from './batches.ts'
import { oldTown } from './buildings.ts'
import { greatFir } from './fir.ts'

// All town meshes, materials and textures are generated here. No imported art.
export function createTown({ scene, seed, renderer }: Context): Part {
  const kit = new TownKit()
  greatFir(kit, seed)
  oldTown(kit, seed)
  return kit.finish(scene, renderer)
}
