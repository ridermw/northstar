import { slope } from '../embankment.ts'
import { BRIDGE_HALF, routeLength, sampleTrack } from '../railway/route.ts'
import { overlaps, randomStream } from './layout.ts'
import type { Footprint } from './layout.ts'

const offsets = [-110, -100, -90, -80, -73, -65, -57, -49, -41, -34, -27, -21, -14, -8, -4, 0, 4, 8, 14, 22, 33, 44, 58, 77, 92, 106]
const length = routeLength - 2 * BRIDGE_HALF
const rows = Math.ceil(length / 3.25)

type Trunk = { x: number; z: number; h: number }
export type Terrace = Footprint & {
  w: number; d: number; yaw: number; floor: number; foot: number; upper: boolean
}

// The railway bank is a public slope() sampled on a fixed grid. Reading the same
// grid, triangle by triangle, seats each house on the snow that is drawn. The
// tree draws are repeated in step so that no roof grows through a pine; a test
// compares both with the finished embankment.
export function northShore(seed: number) {
  const random = randomStream(seed + 9)
  const bank: { x: number; z: number; y: number[] }[] = []
  const pines: Trunk[] = []
  for (let i = 0; i <= rows; i++) {
    const s = i * length / rows
    const { position: p, forward: f } = sampleTrack(BRIDGE_HALF + s)
    const straight = Math.abs(p.x) < 215 && Math.abs(f.z) < 1e-6 && p.z < -200
    const row = { x: p.x, z: p.z, y: [] as number[] }
    if (straight) bank.push(row)
    for (const [j, offset] of offsets.entries()) {
      const d = Math.abs(offset)
      const station = p.z <= -259 && Math.abs(p.x) < 62 && offset <= 0
      const y = slope(s, offset, station)
      row.y[j] = y
      const forest = 0.45 + 0.34 * Math.sin(s / 23 + d / 18) + 0.14 * Math.sin(s / 7 - d / 13)
      random()
      if (y > -0.5 && (!station || d > 32) && (offset < -7 || offset > 47) && random() < forest + 0.24) {
        const h = 7 + random() ** 1.5 * 17
        const x = p.x - offset * f.z + random() * 2 - 1, z = p.z + offset * f.x + random() * 2 - 1
        if (x > -200 && x < 80 && z > -245 && z < -120) pines.push({ x, z, h })
      }
    }
  }
  bank.sort((a, b) => a.x - b.x)
  const turn = Math.sign(sampleTrack(routeLength / 2).forward.x) || 1

  function ground(x: number, z: number) {
    let i = 1
    while (i < bank.length - 1 && bank[i].x < x) i++
    // Rows run along the track, whichever way it crosses the map.
    const a = turn > 0 ? bank[i - 1] : bank[i], b = turn > 0 ? bank[i] : bank[i - 1]
    const offset = (z - a.z) * turn
    let j = 1
    while (j < offsets.length - 1 && offsets[j] < offset) j++
    const u = (x - a.x) / (b.x - a.x), v = (offset - offsets[j - 1]) / (offsets[j] - offsets[j - 1])
    const p = a.y[j - 1], q = b.y[j - 1], r = b.y[j], s = a.y[j]
    return u > v ? p + u * (q - p) + v * (r - q) : p + v * (s - p) + u * (r - s)
  }
  return { ground, pines }
}

// Sites are chosen by eye from the opening ridge. The first pines in front of a
// house decide whether its lit front can be seen.
const ridge = { x: 88, y: 81, z: 399 }
function inView(x: number, y: number, z: number, pines: Trunk[], ground: (x: number, z: number) => number) {
  return !pines.some(p => {
    const k = (p.z - ridge.z) / (z - ridge.z)
    if (k >= 0.998) return false
    const across = Math.abs(ridge.x + (x - ridge.x) * k - p.x)
    if (across > 0.3 * p.h) return false
    const up = (ridge.y + (y - ridge.y) * k - ground(p.x, p.z)) / p.h
    return up > 0 && up < 1 && across < 0.3 * p.h * (1 - up)
  })
}

// Two terraces on the far shore. Boat sheds stand on stone quays by the water
// with houses climbing behind them; then, above a dark wooded band, smaller
// houses are dug into the slope below the railway.
export function northTerraces(seed: number) {
  const { ground, pines } = northShore(seed)
  const random = randomStream(seed + 2203)
  const lots: Terrace[] = []
  let quay = 0
  for (let i = 0; i < 80000 && lots.length < 140; i++) {
    // Broad houses choose first; narrow ones then fill the gaps.
    const scale = i < 40000 ? 1 : 0.74
    const x = -184 + 247 * random(), z = -234.5 + 56 * random()
    const w = (4.9 + 2 * random()) * scale, d = (5 + 2.2 * random()) * scale
    const yaw = (random() < 0.3 ? Math.PI / 2 : 0) + (random() - 0.5) * 0.36 + 0.1 * Math.sin(x / 17)
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw))
    const halfX = (w * c + d * s) / 2 + 0.35, halfZ = (w * s + d * c) / 2 + 0.35
    const lot = { x, z, halfX, halfZ }
    if (Math.abs(x) - halfX < 6 || x + halfX > 64 || x - halfX < -185 || z - halfZ < -235) continue
    let low = 99, high = -99
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const y = ground(x + a * halfX / 2, z + b * halfZ / 2)
      low = Math.min(low, y)
      high = Math.max(high, y)
    }
    const shallows = low < -6
    if (shallows ? low < -12.6 || high < -8.6 || high > -2 || quay >= 34 : high - low > 8.6) continue
    // The band between the terraces keeps its trees.
    const upper = low > 13
    if (!upper && high > 13.5) continue
    if (lots.some(other => overlaps(other, lot))) continue
    if (pines.some(p => Math.hypot(Math.max(0, Math.abs(p.x - x) - halfX), Math.max(0, Math.abs(p.z - z) - halfZ)) < 0.4)) continue
    const floor = Math.max(-6.1, low + (high - low) * 0.55)
    if (!shallows && !inView(x, floor + 2, z + halfZ, pines, ground) && !inView(x, floor + 4.5, z + halfZ, pines, ground)) continue
    if (shallows) quay++
    // Dug into the bank behind, on a stone basement in front.
    lots.push({ ...lot, w, d, yaw, upper, foot: low - 0.6, floor })
  }
  return lots
}

// Lanterns on posts follow two uneven lanes, one above the water and one along
// the upper street. Each stands on the bank, clear of houses and pines.
export function northLanterns(seed: number, lots: Terrace[]) {
  const { ground, pines } = northShore(seed)
  const random = randomStream(seed + 2309)
  const lamps: { x: number; y: number; z: number }[] = []
  for (const level of [1.2, 5.5, 17.5, 22]) for (let x = -180; x < 62; x += 3.4 + 4.4 * random()) {
    const height = level + 1.6 * Math.sin(x / 15 + level) + random()
    for (let z = -182; z > -234; z--) {
      const y = ground(x, z)
      if (y < height) continue
      const post = { x, z, halfX: 0.25, halfZ: 0.25 }
      if (Math.abs(x) < 6 || y > height + 4 || lots.some(lot => overlaps(lot, post))) break
      if (pines.some(p => Math.hypot(p.x - x, p.z - z) < 0.9) || !inView(x, y + 3.2, z, pines, ground)) break
      if (!lamps.some(lamp => Math.hypot(lamp.x - x, lamp.z - z) < 3)) lamps.push({ x, y, z })
      break
    }
  }
  return lamps
}
