import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three'
import { handoff } from '../cast/handoff.ts'
import { heightAt } from '../environment/index.ts'
import { bridgeCross, sampleTrack, trainPose } from '../railway/route.ts'
import { STACK_X, STACK_Y } from '../railway/train.ts'
import { plazaRadius, treeRadius } from '../town/layout.ts'
import { createDirector } from './index.ts'
import { followTrain, tour } from './tour.ts'

const camera = new PerspectiveCamera(36, 16 / 9, 0.5, 3200)
const aspects = [0.4, 9 / 20, 390 / 844, 9 / 16, 3 / 4, 1, 1.1, 4 / 3, 21 / 9, 32 / 9, 16 / 9]

function readFrame() {
  const { x, y, z } = camera.position
  const dir = camera.getWorldDirection(new Vector3())
  return [x, y, z, dir.x, dir.y, dir.z, camera.fov, camera.filmOffset]
}

function frame(t) {
  tour(camera, t)
  return readFrame()
}

function visible(x, y, z) {
  const p = new Vector3(x, y, z).project(camera)
  assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) < 0.95 && Math.abs(p.z) <= 1,
    `outside frame: ${x}, ${y}, ${z}`)
}

function trainPoint(t, offset, height, side = 0) {
  const { position, forward } = trainPose(t)
  return [position.x + forward.x * offset - forward.z * side, position.y + height,
    position.z + forward.z * offset + forward.x * side]
}

// Match the runtime cut back to the approaching train while Santa fills the frame.
function railTime(shot) {
  return shot < 54 ? shot : shot + 270
}

function uv(x, y, z) {
  const p = new Vector3(x, y, z).project(camera)
  return [(1 + p.x) / 2, (1 - p.y) / 2]
}

test('16:9 ridge view matches 02-B train, tree and inlet framing', () => {
  frame(0)
  const [starX, starY] = uv(0, 79.7, 0)
  const [footX, footY] = uv(0, 0, 0)
  const [noseX, noseY] = uv(...trainPoint(0, 8, 2))
  const [tailX, tailY] = uv(...trainPoint(0, -80, 2))
  // 02-B's star is at (.648, .079). Allow only the extra vertical room
  // needed to show the new mountain crests and the full five-coach train.
  assert.ok(Math.abs(starX - 0.648) < 0.001 && starY > 0.079 && starY < 0.104)
  assert.ok(Math.abs(footX - starX) < 0.01 && footY - starY > 0.26 && footY - starY < 0.265)
  assert.ok(Math.hypot(noseX - 0.551, noseY - 0.645) < 0.002)
  assert.ok(Math.hypot(tailX - 0.195, tailY - 0.531) < 0.002)
  assert.ok(Math.abs(noseX - tailX - 0.356) < 0.002)
  const [leftX, leftY] = uv(...trainPoint(0, -80, 0))
  const [rightX, rightY] = uv(...trainPoint(0, 8, 0))
  const slope = (rightY - leftY) / ((rightX - leftX) * camera.aspect)
  assert.ok(slope > 0.185 && slope < 0.188)
  // The coaches still sit on the tangent. Beyond them the deck should bend
  // visibly into the foreground, not simply acquire a steeper straight slope.
  const [midU, midV] = uv(...sampleTrack(70).position.toArray())
  const [endU, endV] = uv(...sampleTrack(117).position.toArray())
  const chordV = leftY + (endV - leftY) * (midU - leftX) / (endU - leftX)
  assert.ok(endU > 0.97 && endU < 1 && chordV - midV > 0.033)
  const [inletX, inletY] = uv(57, -8, 180)
  const deckY = rightY + slope * camera.aspect * (inletX - rightX)
  assert.ok(inletX > starX && inletY < deckY - 0.104)
  assert.ok(rightY - uv(0, 0, 115)[1] > 0.2)
})

test('the return catches the engine, then the dolly closes on the cab without losing the crown', () => {
  for (const [shot, u, v, noseU, noseV] of [
    [85, 0.605, 0.132, 0.392, 0.850],
    [5, 0.659, 0.101, 0.583, 0.649],
    [10, 0.671, 0.104, 0.594, 0.649],
    [12, 0.675, 0.102, 0.586, 0.622],
    [13, 0.676, 0.099, 0.583, 0.606],
    [15, 0.664, 0.093, 0.580, 0.616],
    [16, 0.637, 0.095, 0.598, 0.766],
  ]) {
    frame(shot)
    const [starX, starY] = uv(0, 79.7, 0)
    const [noseX, noseY] = uv(...trainPoint(railTime(shot), 8, 2))
    assert.ok(Math.hypot(starX - u, starY - v) < 0.002, `star at ${shot}s`)
    assert.ok(Math.hypot(noseX - noseU, noseY - noseV) < 0.002, `nose at ${shot}s`)
  }
  let previous = Infinity
  for (let i = 0; i <= 15 * 60; i++) {
    const t = i / 60
    frame(t)
    const distance = camera.position.distanceTo(trainPose(t).position)
    assert.ok(distance < previous, `dolly reversed at ${t}s`)
    previous = distance
  }
})

test('the curved pass preserves the tangent shot between marks, then releases to the harbour', () => {
  // Surveyed from the original straight pass, not recomputed from the new track.
  for (const [t, u, v, range] of [
    [4, 0.57914, 0.64643, 118.1333],
    [8, 0.59197, 0.65349, 96.4068],
    [11, 0.59028, 0.63599, 66.9092],
    [14, 0.58010, 0.58414, 33.3125],
    [16, 0.59809, 0.76604, 20.1032],
  ]) {
    frame(t)
    const nose = trainPoint(t, 8, 2)
    const [x, y] = uv(...nose)
    assert.ok(Math.hypot(x - u, y - v) < 0.0001, `nose at ${t}s`)
    assert.ok(Math.abs(camera.position.distanceTo(new Vector3(...nose)) - range) < 0.001)
  }
  for (const [t, u, v] of [[18, 0.560, 0.114], [21, 0.421, 0.169], [24, 0.459, 0.148]]) {
    frame(t)
    const [x, y] = uv(0, 79.7, 0)
    assert.ok(Math.hypot(x - u, y - v) < 0.002, `crown at ${t}s`)
  }
})

function skyFraction(t) {
  frame(t)
  // Trace screen columns rather than angles around the optical axis. The
  // shifted lens can put the western edge beyond that sweep on ultrawides.
  const { x, z } = camera.position
  const columns = 80
  let sum = 0
  for (let i = 0; i < columns; i++) {
    const ray = new Vector3((2 * i + 1) / columns - 1, 0.9, 0.5).unproject(camera).sub(camera.position)
    const flat = Math.hypot(ray.x, ray.z)
    let top = 1
    for (let d = 300; d < 2300; d += 8) {
      const px = x + ray.x * d / flat, pz = z + ray.z * d / flat
      top = Math.min(top, uv(px, heightAt(px, pz), pz)[1])
    }
    assert.ok(top < 1, `missing ridge in column ${i}`)
    sum += Math.max(0, top)
  }
  return sum / columns
}

test('the ridge descent keeps a strip of sky above the peaks', () => {
  for (const aspect of [4 / 3, 2, 21 / 9, 32 / 9, 16 / 9]) {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    const sky = skyFraction(0)
    assert.ok(sky > 0.06 && sky < 0.09, `opening sky fraction at ${aspect}: ${sky}`)
  }
  for (const t of [1, 3, 5, 10, 12, 15, 18, 21, 24]) {
    const sky = skyFraction(t)
    assert.ok(sky > 0.06 && sky < 0.22, `sky fraction at ${t}s: ${sky}`)
  }
})

test('the harbour stays below the crown on the crossing and return', () => {
  frame(24)
  const [towerX, towerY] = uv(107, 44.7, 185)
  const [channelX, channelY] = uv(55, -8, 159)
  assert.ok(towerX > 0.55 && towerX < 0.61 && towerY > 0.49 && towerY < 0.56)
  assert.ok(channelX < uv(0, 83, 0)[0] && channelY > 0.8 && channelY < 0.9)
  frame(81)
  visible(55, -8, 159)
  visible(0, 83, 0)
})

test('the harbour pan and portrait lens ease both ways over the water', () => {
  for (const aspect of [390 / 844, 9 / 16, 1, 16 / 9]) {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    for (const [start, end] of [[15, 30], [72, 85]]) {
      let yaw, fov
      for (let i = start * 60; i <= end * 60; i++) {
        const [, , , dx, , dz, lens] = frame(i / 60)
        const angle = Math.atan2(dx, -dz) * 180 / Math.PI
        if (i > start * 60) {
          assert.ok(Math.abs(angle - yaw) * 60 < 3.5, `pan at ${i / 60}s, ${aspect}`)
          assert.ok(Math.abs(lens - fov) * 60 < 4, `lens at ${i / 60}s, ${aspect}`)
        }
        if (i < 31 * 60 || i >= 75 * 60) visible(0, 83, 0)
        yaw = angle
        fov = lens
      }
    }
  }
})

test('the opening, square and handoff are repeatable after pause, seek and wrap', () => {
  const opening = frame(0)
  assert.deepEqual(opening.slice(0, 3), [88, 81, 399])
  assert.equal(camera.fov, 42)
  assert.equal(camera.filmOffset, -9.272)
  const axis = new Vector3(24.805, -43.5, 0).sub(camera.position).normalize()
  assert.ok(axis.distanceTo(camera.getWorldDirection(new Vector3())) < 1e-10)
  visible(0, 83, 0)
  visible(39, 33, 289)
  const handoff = frame(60)
  visible(-3.15, 0.75, 28.33)
  visible(0, 0, 28.2)
  visible(0, 2.2, 28)
  assert.deepEqual(frame(60), handoff)
  frame(30)
  visible(0, 0, 0)
  visible(0, 83, 0)
  assert.deepEqual(frame(330), handoff)
  assert.deepEqual(frame(90), opening)
  assert.deepEqual(frame(360), opening)
})

test('the push into the square keeps the whole tree in view through 36 seconds', () => {
  let previous = 0
  for (let i = 30 * 60; i <= 36 * 60; i++) {
    frame(i / 60)
    visible(0, 83, 0)
    visible(0, 0, 0)
    // The front of the skirt sits closer to the camera than the trunk.
    const { x, z } = camera.position
    const scale = treeRadius / Math.hypot(x, z)
    assert.ok(uv(x * scale, 0, z * scale)[1] < 0.985, `branch crop at ${i / 60}s`)
    const top = new Vector3(0, 83, 0).project(camera)
    const foot = new Vector3(0, 0, 0).project(camera)
    const height = (top.y - foot.y) / 2
    assert.ok(height >= previous, `tree shrank at ${i / 60}s`)
    if (i === 33 * 60) assert.ok(height > 0.85)
    previous = height
  }
})

test('the walking courier, parcel and Santa share the frame through the retreat', () => {
  const court = new Group()
  court.position.z = 28
  const move = handoff(court, new MeshBasicMaterial())
  const courier = court.getObjectByName('Courier')
  const parcel = court.getObjectByName('Last parcel')
  const point = new Vector3()
  for (const aspect of [0.4, 390 / 844, 9 / 16, 1, 4 / 3, 16 / 9]) {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    for (let i = 48 * 30; i <= 69 * 30; i++) {
      const t = i / 30
      frame(t)
      move(t)
      courier.getWorldPosition(point)
      visible(point.x - 0.28, point.y + 0.86, point.z)
      parcel.getWorldPosition(point)
      visible(point.x, point.y, point.z)
      visible(0.44, 1.65, 28)
      visible(0, 2.2, 28)
      visible(0, 0, 28)
    }
  }
})

function checkContinuity(aspect) {
  camera.aspect = aspect
  camera.updateProjectionMatrix()
  const h = 0.001
  const joins = Array.from({ length: 30 }, (_, i) => (i + 1) * 3)
  for (const t of [...joins, 2, 16, 17, 18.65, 22, 23]) {
    const [a, b, c, d, e] = [-2, -1, 0, 1, 2].map(i => frame(t + i * h))
    for (let k = 0; k < c.length; k++) {
      const left = (3 * c[k] - 4 * b[k] + a[k]) / (2 * h)
      const right = (4 * d[k] - 3 * c[k] - e[k]) / (2 * h)
      assert.ok(Math.abs(left - right) < 0.0001, `velocity at ${t}s, channel ${k}`)
      const change = (a[k] - 2 * b[k] + 2 * d[k] - e[k]) / (h * h)
      assert.ok(Math.abs(change) < 0.06, `acceleration at ${t}s, channel ${k}`)
    }
  }
}

test('velocity and acceleration match at every mark, bridge adjustment and seam', () => {
  for (const aspect of aspects) checkContinuity(aspect)
})

test('named shots cut directly and tour rejoins at the current clock time', () => {
  const clock = { time: 0, paused: true }
  const director = createDirector({ camera, clock })
  assert.equal(director.mode, 'tour')
  for (const [mode, t] of [['reveal', 0], ['square', 30], ['santa', 60]]) {
    const expected = frame(t)
    clock.time = 12.25
    frame(clock.time)
    director.go(mode)
    assert.equal(director.mode, mode)
    assert.deepEqual(readFrame(), expected)
    director.update(clock.time, 0.1)
    assert.deepEqual(readFrame(), expected)
  }
  director.go('reveal')
  assert.equal(camera.filmOffset, -9.272)
  director.go('train')
  assert.equal(camera.filmOffset, 0)
  const train = readFrame()
  followTrain(camera, trainPose(clock.time), clock.time)
  assert.deepEqual(readFrame(), train)
  clock.time = 174
  director.go('tour')
  assert.equal(camera.position.z, 351)
  assert.equal(camera.filmOffset, -5)
  assert.equal(clock.time, 174)
  assert.ok(clock.paused)
})

test('dolly stays clear of the roof, train, tree and spectator envelopes', () => {
  for (let i = 0; i < 90 * 60; i++) {
    const shot = i / 60
    const [x, y, z] = frame(shot)
    const radius = Math.hypot(x, z)
    assert.ok(y > 1.5 && y > heightAt(x, z) + 1.5 && radius > treeRadius)
    assert.ok(camera.position.distanceTo(trainPose(railTime(shot)).position) > 20)
    if (radius >= plazaRadius) assert.ok(y > 27)
    if (Math.abs(z - 280 - 0.24 * x) < 9) assert.ok(y > 45)
    if (Math.abs(bridgeCross(x, z)) < 9) assert.ok(y > 45, `curved deck at ${shot}s`)
    if (y < 3) assert.ok(Math.abs(x) < 3 && z > 32)
  }
})

test('the star and locomotive stay in shot from the return over the ridge to the low pass', () => {
  for (const aspect of aspects) {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    for (let i = -5 * 60; i <= 16 * 60; i++) {
      const shot = (90 + i / 60) % 90
      frame(shot)
      visible(0, 83, 0)
      if (shot <= 16) assert.ok(uv(0, 83, 0)[0] < 0.9, `crown crowded at ${shot}s, ${aspect}`)
      visible(...trainPoint(railTime(shot), STACK_X, STACK_Y))
      for (const side of [-2, 2]) visible(...trainPoint(railTime(shot), -7.49, 5.2, side))
      for (const offset of [-7, 8]) for (const height of [0, 5]) for (const side of [-2, 0, 2]) {
        visible(...trainPoint(railTime(shot), offset, height, side))
      }
    }
  }
  frame(15)
  const { position, forward } = trainPose(15)
  const delta = camera.position.clone().sub(position)
  assert.ok(camera.position.y < 40 && delta.length() < 32 && delta.dot(forward) > 15)
})

test('the stack passes left of the crown before the plume drops below the tree', () => {
  for (const aspect of aspects) {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    for (let i = 10 * 60; i <= 18 * 60; i++) {
      const t = i / 60
      frame(t)
      const [starX, starY] = uv(0, 79.7, 0)
      const footY = uv(0, 0, 0)[1]
      const height = footY - starY
      const [stackX, stackY] = uv(...trainPoint(t, STACK_X, STACK_Y))
      // A wider phone lens shrinks both subjects. Use the projected tree
      // height as the ruler and allow the rising steam room below the skirt.
      const clear = (starX - stackX) * aspect > 0.64 * height || stackY > footY + 0.25 * height
      assert.ok(clear, `stack at ${t}s, ${aspect}`)
    }
  }
})

test('follow keeps cab and nose in frame without backing into scenery on narrow screens', () => {
  for (const aspect of [...aspects, 1.5, 1.65]) {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    let opening
    for (let i = 0; i <= 3600; i++) {
      const t = i / 10
      const pose = trainPose(t)
      followTrain(camera, pose, t)
      camera.updateMatrixWorld()
      const { position: p, forward: f } = pose
      const { x, y, z } = camera.position
      const side = (z - p.z) * f.x - (x - p.x) * f.z
      assert.ok(side >= 13 && side <= 25 && Math.hypot(x - p.x, z - p.z) <= 27 && y >= 38)
      for (const offset of [-7, 8]) visible(p.x + f.x * offset, p.y + 3, p.z + f.z * offset)
      for (const edge of [-1.715, 1.715]) visible(...trainPoint(t, 8, 0.14, edge))
      visible(...trainPoint(t, 4.96, 6.36))
      if (t === 0) opening = readFrame()
      if (t === 360) assert.deepEqual(readFrame(), opening)
    }
  }
})

test('the ride eases into and out of each bend without a camera velocity jump', () => {
  const fps = 60
  const previous = new Vector3(), velocity = new Vector3(), step = new Vector3()
  const sight = new Vector3(), previousSight = new Vector3(), turn = new Vector3(), previousTurn = new Vector3()
  for (let i = -1; i <= 360 * fps + 1; i++) {
    const t = i / fps
    followTrain(camera, trainPose(t), t)
    step.subVectors(camera.position, previous).multiplyScalar(fps)
    camera.getWorldDirection(sight)
    turn.subVectors(sight, previousSight).multiplyScalar(fps)
    if (i > 0) {
      assert.ok(step.distanceTo(velocity) * fps < 1, `acceleration at ${t}s`)
      assert.ok(turn.distanceTo(previousTurn) * fps < 0.025, `heading change at ${t}s`)
    }
    previous.copy(camera.position)
    velocity.copy(step)
    previousSight.copy(sight)
    previousTurn.copy(turn)
  }
})
