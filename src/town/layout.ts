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

export function clearOfRoutes(f: Footprint) {
  const dx = Math.abs(f.x) - f.halfX, dz = Math.abs(f.z) - f.halfZ
  return dx >= 5 && dz >= 5 && Math.hypot(dx, dz) >= plazaRadius &&
    (dz >= 80 || Math.abs(Math.abs(f.x) - 24) >= f.halfX + 4)
}

export function townLots(seed: number) {
  const random = randomStream(seed)
  const lots = []
  const occupied: Footprint[] = [hall, chapel]
  for (const row of [-109, -90, -71, -52, -34, -15, 15, 34, 53, 73, 96]) {
    for (const side of [-1, 1]) {
      for (const col of [14.5, 36, 53, 70, 87, 104, 121, 138, 155, 173]) {
        const x = side * (col + (random() - 0.5) * (col < 40 ? 0.6 : 3.4))
        const z = row + (random() - 0.5) * (row === -109 ? 1 : 3.5)
        const factory = col > 115 && row < 55 && random() < 0.53
        const turned = col > 40 && (random() < 0.25 || (col === 70 && Math.abs(row) < 40))
        const yaw = (turned ? -side * Math.PI / 2 : z > 0 && random() < 0.55 ? Math.PI : 0)
          + (random() - 0.5) * 0.14
        const w = col < 20 ? 7.1 : (factory ? 10 : 8.2) + random() * 2.7
        const d = 10.7 + random() * 2.9
        const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw))
        const halfX = (w / 2 + 1) * c + (d / 2 + 1.4) * s
        const halfZ = (w / 2 + 1) * s + (d / 2 + 1.4) * c
        const lot = { x, z, halfX, halfZ, w, d, yaw, factory }
        if (Math.abs(x) + halfX > 185 || z - halfZ < -118 || z + halfZ > 108 ||
            !clearOfRoutes(lot) || occupied.some(other => overlaps(other, lot))) continue
        lots.push(lot)
        occupied.push(lot)
      }
    }
  }
  return lots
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
    for (const r of [58.4, 59.2, 60.5, 62, 63.5]) {
      const stall = { x: -s * r, z: -c * r, halfX, halfZ, yaw }
      if (!clearOfRoutes(stall) || occupied.some(b => overlaps(b, stall))) continue
      stalls.push(stall)
      occupied.push(stall)
      degrees += 6.5
      break
    }
  }
  return stalls
}
