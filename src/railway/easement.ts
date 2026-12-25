import { Vector3 } from 'three'

// Distances are chainage, not chord length. Each spiral varies its signed
// curvature linearly with distance. Integrating the resulting quadratic
// heading keeps speed constant and the joints tangent and curvature continuous.
type Section = {
  at: number; end: number; x: number; z: number; heading: number; curvature: number; rate: number
}

// Five-point Gauss-Legendre rule on [-1, 1]. Only used on the short transitions;
// constant-radius portions use the exact chord, including the long east bend.
const nodes = [0, -0.5384693101056831, 0.5384693101056831, -0.906179845938664, 0.906179845938664]
const weights = [0.5688888888888889, 0.4786286704993665, 0.4786286704993665, 0.2369268850561891, 0.2369268850561891]

function advance(section: Section, station: number) {
  const { at, heading, curvature, rate } = section
  let { x, z } = section
  const d = station - at
  const turn = d * (curvature + 0.5 * rate * d)
  if (rate === 0) {
    const chord = curvature ? 2 * Math.sin(turn / 2) / curvature : d
    x += chord * Math.cos(heading + turn / 2)
    z += chord * Math.sin(heading + turn / 2)
  } else {
    for (let i = 0; i < nodes.length; i++) {
      const t = (nodes[i] + 1) * d / 2
      const theta = heading + t * (curvature + 0.5 * rate * t)
      const step = weights[i] * d / 2
      x += step * Math.cos(theta)
      z += step * Math.sin(theta)
    }
  }
  return { x, z, heading: heading + turn, curvature: curvature + rate * d }
}

export function eastApproach(angle: number, originZ: number, railY: number) {
  const sections: Section[] = []
  const c = Math.cos(angle), s = Math.sin(angle)
  const start = 53
  let at = start
  let pose = { x: at * c, z: originZ + at * s, heading: angle, curvature: 0 }
  function to(end: number, curvature: number) {
    const section = { ...pose, at, end, rate: (curvature - pose.curvature) / (end - at) }
    sections.push(section)
    pose = { ...advance(section, end), curvature }
    at = end
  }

  // Leave the opening consist on the tangent. Spread the first reversal over
  // 34 m so the train turns gradually as the camera drops beside the boiler.
  to(65, 1 / 124)
  to(78, 1 / 124)
  to(112, -1 / 140)
  to(158, -1 / 140)
  to(181, 1 / 128)

  // Survey ties: solve the last shoulder station and fillet radius for
  // x=330 and z+station=613.83847910813842 on the original northbound line.
  // Half the exit spiral's turn comes off the circular section.
  const shoulder = 181.740217040607, radius = 123.086046958980
  const exit = 20
  to(shoulder, 1 / 128)
  to(shoulder + 22, -1 / radius)
  to(at + radius * (pose.heading + Math.PI / 2) - exit / 2, -1 / radius)
  to(at + exit, 0)

  function point(station: number) {
    return advance(sections.find(section => station <= section.end)!, station)
  }
  function sample(station: number) {
    const p = point(station)
    return {
      position: new Vector3(p.x, railY, p.z),
      forward: new Vector3(Math.cos(p.heading), 0, Math.sin(p.heading)),
    }
  }

  // Project onto the bridge normal by solving (world - rail) dot tangent = 0.
  // Continue the approach to 181 m for the bank transition. Beyond that point
  // use its tangent, not the return line on the other side of the valley.
  const last = point(181)
  const ex = Math.cos(last.heading), ez = Math.sin(last.heading)
  function coordinate(x: number, z: number, cross: boolean) {
    let station = c * x + s * (z - originZ)
    if (station <= start) return cross ? c * (z - originZ) - s * x : station
    const beyond = ex * (x - last.x) + ez * (z - last.z)
    if (beyond >= 0) return cross ? ex * (z - last.z) - ez * (x - last.x) : 181 + beyond
    station = Math.min(station, 181)
    let lateral = 0
    for (let i = 0; i < 5; i++) {
      const p = point(station), dx = x - p.x, dz = z - p.z
      const fx = Math.cos(p.heading), fz = Math.sin(p.heading)
      lateral = fx * dz - fz * dx
      const along = fx * dx + fz * dz
      if (Math.abs(along) < 1e-9) break
      const correction = along / Math.max(0.5, 1 - p.curvature * lateral)
      station = Math.max(start, Math.min(181, station + correction))
    }
    return cross ? lateral : station
  }
  return { start, end: at, sample, coordinate }
}
