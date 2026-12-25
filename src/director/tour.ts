import { Quaternion, Vector3, type PerspectiveCamera } from 'three'
import { locomotiveDistance, sampleTrack } from '../railway/route.ts'

// Eye, point of interest (metres), vertical field of view (degrees), lens shift (mm).
function mark(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov: number, shift = 0,
  narrowX = tx, widen = 0) {
  // Interpolate the sightline separately from the dolly. A distant target must
  // not pull the framing off a nearby subject during a change of focus.
  const d = Math.hypot(tx - x, ty - y, tz - z)
  return { x, y, z, dx: (tx - x) / d, dy: (ty - y) / d, dz: (tz - z) / d, fov, shift,
    pan: (narrowX - tx) / d, widen }
}

const step = 3
function ease(u: number) {
  const t = Math.min(1, Math.max(0, u))
  return t ** 3 * (10 + t * (6 * t - 15))
}

const marks = [
  // 0: Hold the lens through the ridge descent. Move ahead of the chimney
  // before dropping to cab height so the plume stays left of the town tree.
  mark(88, 81, 399,     24.805, -43.5, 0,   42, -9.272),
  mark(107, 79, 399,    29.442, -44.2, 0,   42, -9.926),
  mark(124, 74, 392,    18.964, -44.181, 0, 42, -9.323),
  mark(137, 64, 378,    -0.581, -41.337, 0, 42, -7.976),
  mark(145, 49, 355,   -13.056, -36.519, 0, 42, -7.225),
  mark(149, 39, 333,   -13.415, -35.765, 0, 43, -6.831),
  mark(155.5, 47, 328,   9.465, -37.015, 0, 46, -4.044),

  // 21: Let the chapel slide right as the piers rise into frame, then follow
  // the quay towards the tree.
  mark(143, 56, 302,    41, -12, 0,     47),
  mark(128, 65, 257,    19, -5, 0,      47),
  mark(91, 67, 201,      5, 17, 0,      43),
  mark(46, 61, 153,     0, 36.5, 0,     37),
  mark(8, 51, 136.8,    0, 38.5, 0,     39),
  mark(-19, 45, 111.3,  0, 38.5, 0,     46),

  // 39: Clear the last roofs before dropping into the crowd's centre aisle.
  mark(-28, 39, 89,     0, 32, 3,       52),
  mark(-21, 31, 51,     1, 16, 10,      55),
  mark(-12, 15, 45,     2, 6, 20,       55),
  mark(-5, 7, 42,       2, 2.5, 26,     52, 0, -0.6),
  mark(-1.8, 3.4, 38,   1.3, 1.6, 28,   49, 0, -1.45, 8),

  // 54: Settle at Santa's eye level, drifting past the parcel.
  mark(-1, 1.9, 34.5,   0, 1.15, 28,    44, 0, -1.46, 19),
  mark(-0.4, 1.65, 33,  -0.6, 1, 28,    41, 0, -0.65, 7),
  mark(0.4, 1.65, 32.6, -0.7, 1, 28,    40, 0, -0.48, 3),
  mark(1.2, 2.1, 33.3,  0, 1.15, 28,    43, 0, -0.59, 8),

  // 66: Crane up over the sleigh and retreat to the opening ridge.
  mark(4, 6, 38,        3, 2.3, 26,     49, 0, -1.7, 5),
  mark(11, 22, 45,      3, 9, 18,       53, 0, -1),
  mark(18, 45, 74,      0, 20, 2,       53),
  mark(23, 70, 131,     3, 36, 0,       49),
  mark(24, 90, 211,     6, 22, 0,       46),
  mark(31, 95, 287,     2, -3, 0,       46, -2),
  mark(58, 96, 351,     3.6, -27.9, 0,  45, -5),
  mark(77, 90, 394,    19.9, -37.3, 0,  42, -8),
]

function lens(camera: PerspectiveCamera, fov: number, shift = 0) {
  if (camera.fov === fov && camera.filmOffset === shift) return
  camera.fov = fov
  camera.filmOffset = shift
  camera.updateProjectionMatrix()
}

const bridge = sampleTrack(0)
const star = new Vector3(0, 79.7, 0)
const up = new Vector3(0, 1, 0)

// The marks frame the straight tangent at midspan. Swing the dolly with the
// curved deck while keeping the same nose distance and both screen bearings.
function trackBridge(camera: PerspectiveCamera, shot: number) {
  const distance = locomotiveDistance(shot)
  const { position: nose, forward } = sampleTrack(distance)
  nose.addScaledVector(forward, 8)
  nose.y += 2
  const offset = bridge.position.clone().addScaledVector(bridge.forward, distance + 8)
  offset.y += 2
  offset.sub(camera.position)

  // In the original view, the star can slide along its ray without moving
  // on screen. Choose the far intersection where its distance from the
  // tangent nose equals the real star-to-nose distance on the curved deck.
  const ray = star.clone().sub(camera.position).normalize()
  const goal = nose.clone().sub(star)
  const along = ray.dot(offset)
  const range = along + Math.sqrt(goal.lengthSq() - offset.lengthSq() + along * along)
  const chord = offset.clone().addScaledVector(ray, -range)

  // Match the chord's elevation about camera-right first, then its bearing
  // about world-up. This leaves the horizon level without an iterative fit.
  const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion)
  const depth = chord.z * right.x - chord.x * right.z
  const pitch = Math.atan2(chord.y, depth) - Math.asin(goal.y / Math.hypot(chord.y, depth))
  const rotation = new Quaternion().setFromAxisAngle(right, pitch)
  chord.applyQuaternion(rotation)
  const yaw = Math.atan2(goal.x * chord.z - goal.z * chord.x, goal.x * chord.x + goal.z * chord.z)
  rotation.premultiply(new Quaternion().setFromAxisAngle(up, yaw))

  const weight = 1 - ease((shot - 16) / 7)
  camera.position.lerp(nose.sub(offset.applyQuaternion(rotation)), weight)
  camera.quaternion.slerp(rotation.multiply(camera.quaternion), weight)
  // Lift over the deck after the cab leaves, then rejoin the harbour marks.
  camera.position.y += 1.24 * ease((shot - 16) / 2.65) * (1 - ease((shot - 18.65) / 4.35))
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
  // Time the portrait crop independently of the fast crossing of the harbour.
  // Hold it from 85s through 16s so the cab cannot slip outside a narrow frame.
  const crop = Math.min(1, Math.max(0, (1.32 - camera.aspect) * 1.15))
  const shot = ((i + n) % n + u) * step
  const returnCrop = ease((shot - 73) / 12)
  const back = (ease((30 - shot) / 14) + returnCrop) * crop
  // Release the ridge pan as the cab grows, without zooming out of the pass.
  const ridgePan = (ease((12 - shot) / 7) + returnCrop) * crop * 0.38
  // Wider screens include taller peaks at both edges. Give them headroom
  // on the ridge, then return to the same cab lens by the low pass.
  const peaks = Math.min(3, 2 * Math.max(0, camera.aspect - 16 / 9))
  const headroom = peaks * (ease((12 - shot) / 9) + returnCrop)
  // The courier walks in from the left. Keep both faces in the portrait crop,
  // then follow the parcel back to Santa as the courier steps away.
  const court = Math.min(1, Math.max(0, (1.55 - camera.aspect) / 1.03))
  camera.position.set(x, y, z)
  camera.lookAt(x + sample('dx') * (1 - ridgePan) + court * sample('pan'), y + sample('dy'), z + sample('dz'))
  const fov = sample('fov') + portrait * 16 + back * 10 + court * sample('widen') + headroom
  // Keep the landscape lens shift in projection units. Very tall phones need
  // the same horizontal coverage as 9:16 as the engine passes the camera.
  const width = Math.min(1, camera.aspect * 16 / 9)
  const narrow = width < 1 ? 360 / Math.PI * Math.atan(Math.tan(fov * Math.PI / 360) / width) : fov
  const vertical = fov + back * (narrow - fov)
  if (shot > 2 && shot < 23) trackBridge(camera, shot)
  // Shift the phone crop by up to 8% of its width towards the cab rather
  // than backing into the firs. Convert the fraction to lens shift in mm.
  const cab = ease((1.11 - camera.aspect) / 0.52) * ease((shot - 12) / 4) * (1 - ease((shot - 17) / 5))
  const shift = 0.08 * cab * camera.getFilmWidth() * 2 * camera.aspect * Math.tan(vertical * Math.PI / 360)
  lens(camera, vertical, sample('shift') * Math.min(1, camera.aspect) - shift)
}

export function followTrain(camera: PerspectiveCamera, pose: { position: Vector3; forward: Vector3 }, seconds = 0) {
  const p = pose.position
  const lap = (seconds % 360 + 360) % 360
  const distance = locomotiveDistance(lap)
  // Widen the heading chord through the southeast fillet without changing
  // the locomotive's own tangent or moving the camera off its fixed path.
  const arm = 8 + 4 * ease((distance - 147) / 35) * (1 - ease((distance - 225) / 42))
  const f = sampleTrack(distance + arm).position.sub(sampleTrack(distance - arm).position).normalize()
  // Drift from the headlamp towards the cab. Both swings close on the six-minute lap.
  const phase = lap * Math.PI / 180
  const lead = 15 - 3 * Math.sin(phase * 6)
  const side = 16 + 2 * Math.sin(phase * 9)
  const rise = 9 - Math.cos(phase * 6)
  camera.position.set(p.x + lead * f.x - side * f.z, p.y + rise, p.z + lead * f.z + side * f.x)

  // Tighten on the platform clock, then open back up before the low pilot
  // reaches the bottom edge at 191.8s. Preserve horizontal coverage on phones.
  const station = ease((lap - 168) / 8) - ease((lap - 182) / 8)
  const wide = Math.min(1, camera.aspect / 1.5)
  const tight = Math.min(1, camera.aspect / 1.65)
  const width = wide + station * (tight - wide)
  const openFov = Math.atan(Math.tan(44 * Math.PI / 360) / wide)
  const clockFov = Math.atan(Math.tan(40 * Math.PI / 360) / tight)
  camera.lookAt(p.x - 3 * width * f.x, p.y + 2.7, p.z - 3 * width * f.z)
  lens(camera, 360 / Math.PI * (openFov + station * (clockFov - openFov)))
}
