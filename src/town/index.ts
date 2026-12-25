import type { Context, Part } from '../core/types'
import { TownKit } from './batches.ts'
import { oldTown } from './buildings.ts'
import { greatFir } from './fir.ts'

// Geometry, lights, windows, brick, needles and glass are generated here. Full
// detail also borrows two CC0 1.0 scans from Poly Haven through ../materials.ts:
// - Dark Wooden Planks by Amal Kumar, https://polyhaven.com/a/dark_wooden_planks
// - Snow 02 by Rob Tuytel, https://polyhaven.com/a/snow_02
// Processing notes are in ../assets/surfaces/README.md.
export function createTown({ scene, seed, renderer }: Context): Part {
  const kit = new TownKit()
  oldTown(kit, seed, greatFir(kit, seed))
  return kit.finish(scene, renderer)
}
