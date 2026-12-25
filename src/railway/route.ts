import { Vector3 } from 'three'

export const PERIOD = 360
export const BRIDGE_HALF = 160 * Math.hypot(1, 0.24)
export const RAIL_Y = 30
export const CAR_OFFSETS = [0, 11.7, 22.16, 34.96, 47.76, 60.56, 73.36]
const RADIUS = 116
const angle = Math.atan(0.24)
const quarter = Math.PI / 2
const start = new Vector3(0, RAIL_Y, 280)

// Round off the four corners of the trapezoid at constant radius. Distance
// zero is mid-viaduct. The arcs are clockwise in the XZ plane.
const eastCut = RADIUS * Math.tan((quarter + angle) / 2)
const westCut = RADIUS * Math.tan((quarter - angle) / 2)
const east = 330, west = 340, north = 260
const segments: { origin: Vector3; heading: number; startM: number; endM: number; curved: boolean }[] = []
let heading = angle, point = start, length = 0

function follow(metres: number, curved = false) {
  segments.push({ origin: point, heading, startM: length, endM: length + metres, curved })
  point = sampleSegment(segments[segments.length - 1], metres).position
  if (curved) heading -= metres / RADIUS
  length += metres
}

function sampleSegment(segment: (typeof segments)[number], d: number) {
  const { origin, heading, curved } = segment
  const turn = curved ? d / RADIUS : 0
  const chord = curved ? 2 * RADIUS * Math.sin(turn / 2) : d
  const a = heading - turn / 2
  return {
    position: new Vector3(origin.x + chord * Math.cos(a), RAIL_Y, origin.z + chord * Math.sin(a)),
    forward: new Vector3(Math.cos(heading - turn), 0, Math.sin(heading - turn)),
  }
}

follow(east / Math.cos(angle) - eastCut)
follow(RADIUS * (quarter + angle), true)
follow(280 + 0.24 * east + north - eastCut - RADIUS)
follow(RADIUS * quarter, true)
follow(east + west - 2 * RADIUS)
follow(RADIUS * quarter, true)
follow(280 - 0.24 * west + north - westCut - RADIUS)
follow(RADIUS * (quarter - angle), true)
follow(west / Math.cos(angle) - westCut)

export const routeLength = length
export const speed = length / PERIOD

export function sampleTrack(distance: number) {
  const d = ((distance % length) + length) % length
  const segment = segments.find(s => d < s.endM)!
  return sampleSegment(segment, d - segment.startM)
}

// Start with the middle of the 88 m consist at x=4. The nose is 8 m
// ahead of the locomotive's reference point, the tail is 80 m behind it.
export function locomotiveDistance(t: number) {
  return 4 / Math.cos(angle) + 36 + speed * (t % PERIOD)
}

export function trainPose(t: number) {
  return sampleTrack(locomotiveDistance(t))
}
