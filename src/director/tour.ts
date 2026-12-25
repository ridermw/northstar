import type { PerspectiveCamera, Vector3 } from 'three'

// Eye, point of interest (metres), vertical field of view (degrees).
function mark(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov: number) {
  // Interpolate the sightline separately from the dolly. A distant target must
  // not pull the framing off a nearby subject during a change of focus.
  const d = Math.hypot(tx - x, ty - y, tz - z)
  return { x, y, z, dx: (tx - x) / d, dy: (ty - y) / d, dz: (tz - z) / d, fov }
}

const step = 3
const marks = [
  // 0: Ease east with the carriages, then catch the engine at the far arch.
  mark(32, 79, 417,    -53, -18, 0,      37),
  mark(42, 78, 415,    -41, -16, 0,      37),
  mark(55, 76, 408,    -18, -11, 0,      38),
  mark(70, 73, 398,     37,   4, 110,    39),
  mark(89, 63, 382,    103,  28, 260,    41),
  mark(110, 47, 357,    119, 32, 305,   42),
  mark(131, 48, 333,    132, 33, 299,   46),

  // 21: Cross the deck, lifting the gaze to the skyline and then the crown.
  mark(139, 56, 296,    60, 24, 47,     48),
  mark(121, 65, 243,    2, 31, 0,       46),
  mark(86, 65, 192,     0, 35, 0,       44),
  mark(46, 57, 153,     0, 39, 0,       42),
  mark(8, 48, 123,      0, 41, 0,       44),
  mark(-19, 41, 97,     0, 39, 0,       48),

  // 39: Clear the last roofs before dropping into the crowd's centre aisle.
  mark(-28, 35, 72,     0, 27, 3,       52),
  mark(-21, 29, 51,     1, 16, 10,      55),
  mark(-12, 15, 45,     2, 6, 20,       55),
  mark(-5, 7, 42,       2, 2.5, 26,     52),
  mark(-1.8, 3.4, 38,   1.3, 1.6, 28,   49),

  // 54: Settle at Santa's eye level, drifting past the parcel.
  mark(-1, 1.9, 34.5,   0, 1.15, 28,    44),
  mark(-0.4, 1.65, 33,  -0.6, 1, 28,    41),
  mark(0.4, 1.65, 32.6, -0.7, 1, 28,    40),
  mark(1.2, 2.1, 33.3,  0, 1.15, 28,    43),

  // 66: Crane up over the sleigh and retreat to the opening ridge.
  mark(4, 6, 38,        3, 2.3, 26,     49),
  mark(11, 22, 45,      3, 9, 18,       53),
  mark(18, 45, 74,      0, 20, 2,       53),
  mark(18, 65, 127,     0, 37, 0,       49),
  mark(4, 88, 202,      0, 40, 0,       45),
  mark(8, 96, 281,    -24, 24, 0,       41),
  mark(16, 90, 355,   -45, 7, 0,       40),
  mark(23, 82, 402,   -52, -12, 0,     38),
]

function lens(camera: PerspectiveCamera, fov: number) {
  if (camera.fov === fov) return
  camera.fov = fov
  camera.updateProjectionMatrix()
}

export function tour(camera: PerspectiveCamera, seconds: number) {
  const n = marks.length
  const phase = (seconds % (step * n)) / step
  const i = Math.floor(phase)
  const u = phase - i
  const a = marks[(i + n - 1) % n], b = marks[(i + n) % n]
  const c = marks[(i + n + 1) % n], d = marks[(i + n + 2) % n]

  // Blend the quadratics through ABC and BCD. Both meet at B and C;
  // smoothstep gives equal velocity and acceleration across each join.
  const blend = u * u * (3 - 2 * u)
  function sample(key: keyof typeof b) {
    const left = a[key] - 2 * b[key] + c[key]
    const right = b[key] - 2 * c[key] + d[key]
    return b[key] + u * (c[key] - b[key]) + 0.5 * u * (u - 1) * (left + blend * (right - left))
  }

  const x = sample('x'), y = sample('y'), z = sample('z')
  const portrait = Math.min(1,Math.max(0,(1.05-camera.aspect)*1.7))
  const back = Math.max(0,Math.min(1,(z-330)/70))*portrait
  camera.position.set(x, y, z)
  camera.lookAt(x + sample('dx')*(1-back*.57), y + sample('dy'), z + sample('dz'))
  lens(camera, sample('fov') + portrait*(16+back*12))
}

export function followTrain(camera: PerspectiveCamera, pose: { position: Vector3; forward: Vector3 }) {
  const { position: p, forward: f } = pose
  // Ride just outside the bend. Leave space behind the stack for the coaches.
  const distance = Math.max(1, 1.4 / camera.aspect)
  const x = p.x - 3 * f.x, y = p.y + 2.7, z = p.z - 3 * f.z
  camera.position.set(x + distance * (18 * f.x - 16 * f.z), y + distance * 5.3,
    z + distance * (18 * f.z + 16 * f.x))
  camera.lookAt(x, y, z)
  lens(camera, 40)
}
