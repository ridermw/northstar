import { inletDistance } from '../coast.ts'

export function randomStream(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// Axis-aligned reservations include the eaves, steps and projecting shop fronts.
export type Footprint = { x: number; z: number; halfX: number; halfZ: number }
export const hall = { x: -86, z: -14, halfX: 20, halfZ: 8.5 }
export const chapel = { x: 95, z: 14.5, halfX: 8, halfZ: 9.5 }
export const treeRadius = 18
export const plazaRadius = 54

export function overlaps(a: Footprint, b: Footprint) {
  return Math.abs(a.x - b.x) < a.halfX + b.halfX && Math.abs(a.z - b.z) < a.halfZ + b.halfZ
}

// Sample the corners, edges and centre: the inlet can bite into one side only.
export function clearOfInlet({ x, z, halfX, halfZ }: Footprint) {
  return [-1, 0, 1].every(dx => [-1, 0, 1].every(dz => inletDistance(x + dx * halfX, z + dz * halfZ) <= -3))
}

export function clearOfRoutes(f: Footprint) {
  const dx = Math.abs(f.x) - f.halfX, dz = Math.abs(f.z) - f.halfZ
  return dx >= 5 && dz >= 5 && Math.hypot(dx, dz) >= plazaRadius &&
    (dz >= 80 || Math.abs(Math.abs(f.x) - 24) >= f.halfX + 4)
}

export function townLots(seed: number) {
  const random = randomStream(seed)
  const frontage = randomStream(seed + 876)
  const lots = []
  const occupied: Footprint[] = [hall, chapel]
  for (const row of [-109, -90, -71, -52, -34, -15, 15, 34, 53, 73, 96]) {
    for (const side of [-1, 1]) {
      for (const col of [14.5, 35, 49.5, 63.5, 77.5, 91.5, 105.5, 119.5, 133.5, 147.5, 161.5, 175]) {
        const x = side * (col + (random() - 0.5) * (col < 40 ? 0.6 : 3.4))
        // The harbour streets bend with the old shoreline. Neighbours move
        // together, so party walls still meet while the rows lose their ruler.
        const bend = row > 50 ? 2.6 * Math.sin(x / 21 + 0.6) - 1.1 + 1.2 * Math.sin(x / 9.5 + row) : 0
        const z = row + bend + (random() - 0.5) * (row === -109 ? 1 : 3.5)
        const factory = col > 115 && row < 55 && random() < 0.53
        const turned = col > 40 && (random() < 0.25 || (col === 63.5 && Math.abs(row) < 40))
        const yaw = (turned ? -side * Math.PI / 2 : z > 0 && random() < 0.55 ? Math.PI : 0)
          + (random() - 0.5) * 0.14 - (row > 50 ? 0.11 * Math.cos(x / 21 + 0.6) : 0)
        const w = col < 20 ? 6.5 : (factory ? 8.6 : 6.3) + random() * 2.3
        const d = 8.7 + random() * 2.6
        const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw))
        const halfX = (w / 2 + 1) * c + (d / 2 + 1.4) * s
        const halfZ = (w / 2 + 1) * s + (d / 2 + 1.4) * c
        const lot = { x, z, halfX, halfZ, w, d, yaw, factory }
        if (Math.abs(x) + halfX > 185 || z - halfZ < -118 || z + halfZ > 108 ||
            !clearOfRoutes(lot) || occupied.some(other => overlaps(other, lot))) continue
        // Long-side shops and narrow fishermen's houses share the same plots.
        // Exchange the eave and porch allowances with the axes when turning.
        const crosswise = !turned && frontage() < (row > 65 ? 0.42 : 0.31)
        const setback = row > 65 ? frontage() ** 2 * 0.22 : frontage() * 0.09
        lots.push({ ...lot,
          yaw: crosswise ? yaw + Math.PI / 2 : yaw,
          w: (crosswise ? d + 0.8 : w) * (1 - setback),
          d: (crosswise ? w - 0.8 : d) * (1 - setback * 0.65),
        })
        occupied.push(lot)
      }
    }
  }
  // Leave a shallow forecourt north of the square for the market stalls.
  const kept = lots.filter(lot => clearOfInlet(lot) &&
    (lot.z > 0 || Math.hypot(Math.abs(lot.x) - lot.halfX, Math.abs(lot.z) - lot.halfZ) >= 56))
  // Every plot keeps its address. The house on it is built to a smaller scale,
  // most of all towards the water, and the freed ground goes to infill.
  return kept.map(lot => {
    const scale = (lot.z > 0 ? 0.74 : 0.8) + 0.13 * frontage()
    const w = lot.w * scale, d = lot.d * scale
    const c = Math.abs(Math.cos(lot.yaw)), s = Math.abs(Math.sin(lot.yaw))
    return { ...lot, w, d, scale,
      halfX: (w / 2 + 1) * c + (d / 2 + 1.4) * s, halfZ: (w / 2 + 1) * s + (d / 2 + 1.4) * c }
  })
}

// Street lamps stand at the edge of the two long lanes and in the gaps between
// rows. Uneven spacing leaves stretches of blue snow between their pools.
export function streetLamps(houses: House[], seed: number) {
  const random = randomStream(seed + 419)
  const occupied: Footprint[] = [hall, chapel, ...houses, ...marketLots(houses), ...annexLots(houses, seed)]
  const lamps: { x: number; z: number; bright: number }[] = []
  function place(x: number, z: number, bright: number) {
    const post = { x, z, halfX: 0.6, halfZ: 0.6 }
    if (!clearOfRoutes(post) && Math.abs(Math.abs(x) - 24) > 3.9) return
    if (Math.hypot(x, z) < plazaRadius + 3 || Math.min(Math.abs(x), Math.abs(z)) < 6) return
    if (!clearOfInlet(post) || occupied.some(lot => overlaps(lot, post))) return
    if (lamps.some(lamp => Math.hypot(lamp.x - x, lamp.z - z) < 10)) return
    lamps.push({ x, z, bright })
  }
  for (const side of [-1, 1]) for (let z = -112; z < 106; z += 11 + random() * 9) {
    place(side * (24 + (random() < 0.5 ? -3.3 : 3.3)), z, 0.8 + random() * 0.2)
  }
  for (const z of [-99, -80, -61, -43, -25, 25, 44, 63, 84]) {
    for (let x = -176 + random() * 12; x < 178; x += 13 + random() * 21) {
      place(x, z + (random() - 0.5) * 4, 0.45 + random() * 0.45)
    }
  }
  return lamps
}

// The north arc faces the arriving camera. Try successively deeper setbacks
// around projecting porches, leaving the near side open for the descent.
export function marketLots(houses: Footprint[]) {
  const occupied = [hall, chapel, ...houses]
  const stalls = []
  for (let degrees = -127; degrees <= 127; degrees += 0.5) {
    const yaw = degrees * Math.PI / 180
    const c = Math.cos(yaw), s = Math.sin(yaw)
    const halfX = 3 * Math.abs(c) + 2.23 * Math.abs(s)
    const halfZ = 3 * Math.abs(s) + 2.23 * Math.abs(c)
    for (const r of [58.4, 59.2, 60.5, 62, 63.5, 65, 66.5]) {
      const stall = { x: -s * r, z: -c * r, halfX, halfZ, yaw }
      if (!clearOfRoutes(stall) || !clearOfInlet(stall) || occupied.some(b => overlaps(b, stall))) continue
      stalls.push(stall)
      occupied.push(stall)
      degrees += 6.5
      break
    }
  }
  return stalls
}

type House = ReturnType<typeof townLots>[number]
// A wing without hosts is a free-standing infill cottage.
type Annex = Footprint & { hosts: House[] }

// Party walls overlap their host by a few decimetres to close the joint even
// when the houses face slightly different ways. Other lots remain off limits.
export function annexLots(houses: House[], seed: number) {
  const random = randomStream(seed + 210)
  const occupied: Footprint[] = [hall, chapel, ...houses, ...marketLots(houses)]
  const wings: Annex[] = []
  function place(wing: Annex) {
    if (Math.abs(wing.x) + wing.halfX > 185) return
    if (!clearOfRoutes(wing) || !clearOfInlet(wing) || wing.z + wing.halfZ > 108 || wing.z - wing.halfZ < -118 ||
        occupied.some(lot => !wing.hosts.some(host => host === lot) && overlaps(lot, wing))) return
    occupied.push(wing)
    wings.push(wing)
  }

  const blocks = houses.map(host => {
    const turned = Math.abs(Math.sin(host.yaw)) > 0.5
    return { host, x: host.x, z: host.z, w: turned ? host.d : host.w, d: turned ? host.w : host.d }
  })
  for (const a of blocks) {
    const b = blocks.find(b => b.x > a.x && b.x - a.x < 23 && Math.abs(a.z - b.z) < 4)
    if (!b || random() > (a.z > 50 ? 0.84 : 0.56)) continue
    const left = a.x + a.w / 2, right = b.x - b.w / 2
    const back = Math.max(a.z - a.d / 2, b.z - b.d / 2)
    const front = Math.min(a.z + a.d / 2, b.z + b.d / 2) + random() * 1.5
    const depth = Math.min(front - back, 5.4 + random() * 4)
    if (right - left < 3 || depth < 4.2) continue
    place({ x: (left + right) / 2, z: front - depth / 2, halfX: (right - left) / 2 + 1.13,
      halfZ: depth / 2 + 1.1, hosts: [a.host, b.host] })
  }
  // Front rooms extend into the wider setback on the last two streets.
  for (const a of blocks) {
    if (a.z < 69 || random() > 0.62) continue
    const start = a.z + a.d / 2 - 1.52
    const depth = Math.min(108 - start, 5.5 + random() * 3.8)
    if (depth < 4.8) continue
    place({ x: a.x + (random() - 0.5) * 1.6, z: start + depth / 2,
      halfX: Math.min(a.w / 2 - 0.4, 3.1 + random() * 1.3), halfZ: depth / 2, hosts: [a.host] })
  }
  // Cottages, sheds and back-lane workshops settle into whatever is left.
  const infill = randomStream(seed + 1733)
  for (let i = 0, built = 0; i < 6000 && built < 112; i++) {
    const x = (infill() - 0.5) * 340, z = -108 + infill() * 212
    const across = infill() < 0.5
    const long = 2.9 + infill() * 1.1, short = 2.2 + infill() * 0.7
    const lot = { x, z, halfX: across ? long : short, halfZ: across ? short : long }
    if (Math.hypot(x, z) < 68 || (z < 0 && infill() < 0.45)) continue
    const before = wings.length
    place({ ...lot, hosts: [] })
    built += wings.length - before
  }
  // The old quarter between the clock hall and the western harbour is the most
  // crowded: narrow houses take the gaps the broader cottages left.
  for (let i = 0, built = 0; i < 9000 && built < 46; i++) {
    const x = -184 + infill() * 150, z = -112 + infill() * 218
    const lot = { x, z, halfX: 1.95 + infill() * 0.5, halfZ: 2.3 + infill() * 0.7 }
    if (infill() < 0.5) [lot.halfX, lot.halfZ] = [lot.halfZ, lot.halfX]
    if (Math.hypot(x, z) < 68) continue
    const before = wings.length
    place({ ...lot, hosts: [] })
    built += wings.length - before
  }
  return wings
}
