import type { PerspectiveCamera, Vector3 } from 'three'

// Eye, point of interest (metres), vertical field of view (degrees), lens shift (mm).
function mark(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov: number, shift = 0) {
  // Interpolate the sightline separately from the dolly. A distant target must
  // not pull the framing off a nearby subject during a change of focus.
  const d = Math.hypot(tx - x, ty - y, tz - z)
  return { x, y, z, dx: (tx - x) / d, dy: (ty - y) / d, dz: (tz - z) / d, fov, shift }
}

const step = 3
const marks = [
  // 0: Shift the lens left instead of panning west. The viaduct stays shallow
  // against the inlet, then steepens as the camera swings alongside the cab.
  mark(92.6, 84, 405,   25.4, -39.62, 0, 40.94, -9.19),
  mark(109, 81, 405,    25.9, -36.9, 0, 40, -9),
  mark(124, 76, 399,    16.6, -32.7, 0, 39, -8),
  mark(134, 65, 384,   -10, -26.3, 0,   37, -5),
  mark(140, 48, 358,   -56, -22.6, 0,   36, -1),
  mark(143, 39, 338,   -56.6, -29, 0,   39),
  mark(148, 46, 330,   135, 39, 300,    44),

  // 21: Cross the deck, lifting the gaze to the skyline and then the crown.
  mark(139, 56, 296,    60, 24, 47,     48),
  mark(121, 65, 243,    2, 31, 0,       46),
  mark(86, 65, 192,     0, 35, 0,       44),
  mark(46, 57, 153,     0, 39, 0,       42),
  mark(8, 48, 123,      0, 41.5, 0,     43),
  mark(-19, 41, 97,     0, 40.5, 0,     49.5),

  // 39: Clear the last roofs before dropping into the crowd's centre aisle.
  mark(-28, 35, 72,     0, 29, 3,       52),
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
  mark(25, 94, 284,    -0.9, 3.45, 0,   46, -2),
  mark(58, 96, 351,     3.6, -27.9, 0,  45, -5),
  mark(77, 90, 394,    19.9, -37.3, 0,  42, -8),
]

function lens(camera: PerspectiveCamera, fov: number, shift = 0) {
  if (camera.fov === fov && camera.filmOffset === shift) return
  camera.fov = fov
  camera.filmOffset = shift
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
  const portrait = Math.min(1, Math.max(0, (1.05 - camera.aspect) * 1.7))
  // Ease the portrait crop in before the bridge and hold it through the pass.
  const ridge = Math.max(0, Math.min(1, (z - 240) / 90))
  const crop = Math.min(1, Math.max(0, (1.32 - camera.aspect) * 1.15))
  const back = ridge ** 3 * (10 + ridge * (6 * ridge - 15)) * crop
  camera.position.set(x, y, z)
  camera.lookAt(x + sample('dx') * (1 - back * 0.38), y + sample('dy'), z + sample('dz'))
  const fov = sample('fov') + portrait * 16 + back * 10
  // Keep the landscape lens shift in projection units. Very tall phones need
  // the same horizontal coverage as 9:16 as the engine passes the camera.
  const width = Math.min(1, camera.aspect * 16 / 9)
  const narrow = width < 1 ? 360 / Math.PI * Math.atan(Math.tan(fov * Math.PI / 360) / width) : fov
  lens(camera, fov + back * (narrow - fov), sample('shift') * Math.min(1, camera.aspect))
}

export function followTrain(camera: PerspectiveCamera, pose: { position: Vector3; forward: Vector3 }, seconds = 0) {
  const { position: p, forward: f } = pose
  // Drift from the headlamp towards the cab. Both swings close on the six-minute lap.
  const phase = (seconds % 360) * Math.PI / 180
  const lead = 15 - 3 * Math.sin(phase * 6)
  const side = 16 + 2 * Math.sin(phase * 9)
  const rise = 9 - Math.cos(phase * 6)
  camera.position.set(p.x + lead * f.x - side * f.z, p.y + rise, p.z + lead * f.z + side * f.x)

  // Widen the lens instead of backing through the forest on narrow screens.
  const width = Math.min(1, camera.aspect / 1.65)
  camera.lookAt(p.x - 3 * width * f.x, p.y + 2.7, p.z - 3 * width * f.z)
  lens(camera, 360 / Math.PI * Math.atan(Math.tan(Math.PI / 9) / width))
}
