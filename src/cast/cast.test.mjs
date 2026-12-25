import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { spectators } from './placement.ts';
import { crowd } from './crowd.ts';
import { deerX } from './team.ts';
import { createCast } from './index.ts';
import { handoff } from './handoff.ts';

const seed = 1225;

test('seeded crowd preserves footprints, clear paths and sleigh access', () => {
  const people = spectators(seed);
  assert.equal(people.length, 3000);
  assert.deepEqual(spectators(seed), people);
  assert.notDeepEqual(spectators(seed + 1)[0], people[0]);
  assert.equal(new Set(people.map(p => p.phase)).size, people.length);
  let min2 = Infinity;
  for (const [i, p] of people.entries()) {
    assert.equal(p.id, i);
    const radius = Math.hypot(p.x, p.z);
    assert.ok(radius >= 20.5 && radius <= 49.5);
    assert.ok(Math.abs(p.x) >= 3.5 && Math.abs(p.z) >= 3.5);
    assert.ok(p.x < -4.5 || p.x > 17.5 || p.z < 24 || p.z > 32.5);
    for (let j = 0; j < i; j++) {
      const d2 = (p.x - people[j].x) ** 2 + (p.z - people[j].z) ** 2;
      if (d2 < 1.44) assert.notEqual(p.style, people[j].style);
      min2 = Math.min(min2, d2);
    }
  }
  assert.ok(min2 >= 1, `minimum spacing ${Math.sqrt(min2)} m`);
});

test('a few households wave while others turn to the handoff or continue chatting', () => {
  const root = new T.Group();
  const cloth = new T.MeshLambertMaterial({ vertexColors: true });
  const audience = crowd(root, seed, cloth);
  const camera = new T.PerspectiveCamera(112, 16 / 9, .1, 400);
  camera.position.set(0, 4, 49);
  camera.lookAt(0, 1, 28);
  const matrix = new T.Matrix4();
  function count(t) {
    audience.update(t, camera);
    let looking = 0, raised = 0, nearby = 0, greeters = 0;
    const glances = new Set();
    for (const mesh of root.children) {
      const pose = mesh.geometry.attributes.portrait;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        const e = matrix.elements;
        if (mesh.name.startsWith('Waving')) {
          greeters++;
          if (e[5] > .5) raised++;
        }
        if (!mesh.name.match(/Spectators .*LOD [01]$/) || Math.hypot(e[12], e[14] - 28) > 18) continue;
        const target = Math.atan2(-.67 - e[12], 28.33 - e[14]);
        const facing = Math.atan2(e[8], e[10]) + pose.getX(i);
        if (Math.cos(facing - target) > .96) looking++;
        nearby++;
        glances.add(pose.getX(i));
      }
    }
    return { nearby, looking, raised, greeters, unique: glances.size };
  }
  const before = count(45), delivery = count(60), after = count(66);
  assert.ok(delivery.looking > 2 * Math.max(before.looking, after.looking));
  assert.ok(delivery.looking < .8 * delivery.nearby && delivery.unique > .5 * delivery.nearby);
  assert.ok(delivery.raised > 2 * before.raised && delivery.raised < delivery.greeters / 2);
  assert.deepEqual(count(60), delivery);
  assert.deepEqual(count(150), delivery);
  for (const mesh of root.children) { mesh.dispose(); mesh.geometry.dispose(); }
  cloth.dispose();
});

test('irregular gatherings leave pockets of open snow inside the audience', () => {
  const people = spectators(seed);
  let sparse = 0, crowded = 0;
  // Sample 4 m patches entirely outside the reserved paths and sleigh court.
  for (let x = -48; x <= 48; x += 4) for (let z = -48; z <= 48; z += 4) {
    const radius = Math.hypot(x, z);
    if (radius < 23.5 || radius > 46.5 || Math.abs(x) < 5.5 || Math.abs(z) < 5.5) continue;
    if (x > -7 && x < 20 && z > 21 && z < 35) continue;
    const count = people.filter(p => Math.abs(p.x - x) < 2 && Math.abs(p.z - z) < 2).length;
    if (count <= 3) sparse++;
    if (count >= 12) crowded++;
  }
  assert.ok(sparse >= 15 && crowded >= 40, `sparse ${sparse}, crowded ${crowded}`);
});

function setup(lantern) {
  const scene = new T.Scene();
  if (lantern) scene.add(lantern);
  const camera = new T.PerspectiveCamera(40, 16 / 9, .12, 3200);
  const cast = createCast({ scene, camera, seed, clock: { time: 0 } });
  return { scene, camera, ...cast };
}

test('one identity and outfit survive all LOD transitions and seeking', () => {
  const { camera, scene, update, dispose } = setup();
  const p = spectators(seed)[0];
  const matrix = new T.Matrix4();
  function pose(distance, level, t) {
    camera.position.set(p.x, 1, p.z + distance);
    camera.lookAt(p.x, 1, p.z);
    update(t, 0);
    const batch = scene.getObjectByName(`Spectators ${p.style} LOD ${level}`);
    assert.ok(batch.count > 0);
    batch.getMatrixAt(0, matrix);
    assert.ok(Math.abs(matrix.elements[12] - p.x) < .00001);
    assert.ok(Math.abs(matrix.elements[14] - p.z) < .00001);
    return [...matrix.toArray(), ...batch.instanceColor.array.slice(0, 3), ...batch.geometry.attributes.portrait.array.slice(2, 4)];
  }
  const near = pose(4, 0, 60);
  assert.deepEqual(pose(16, 1, 60), near);
  assert.deepEqual(pose(40, 2, 60), near);
  const skyline = pose(95, 3, 60);
  // Only the silhouette turns to the camera. Its height, dye and soles persist.
  for (const i of [5, 12, 13, 14, 16, 17, 18, 19, 20]) assert.equal(skyline[i], near[i]);
  for (let style = 0; style < 8; style++) {
    const batch = scene.getObjectByName(`Spectators ${style} LOD 3`);
    assert.ok(batch.geometry.index.count / 3 <= 12);
  }
  assert.notDeepEqual(pose(4, 0, 61), near);
  assert.deepEqual(pose(4, 0, 60), near);
  assert.deepEqual(pose(4, 0, 150), near);
  dispose();
  assert.equal(scene.children.length, 0);
});

test('both projected shadows extend from the boots away from the practical, including after a seek', () => {
  const lantern = new T.PointLight();
  lantern.position.set(-2.5, 4, 31);
  const { scene, update, dispose } = setup(lantern);
  const shadows = scene.getObjectByName('Tree light shadows');
  function projected(t) {
    update(t, 0);
    const matrices = [];
    for (const [i, hero] of ['Santa', 'Courier'].entries()) {
      const p = scene.getObjectByName(hero).getWorldPosition(new T.Vector3());
      const away = p.clone().sub(lantern.position).setY(0).normalize();
      const m = new T.Matrix4();
      shadows.getMatrixAt(shadows.count - 2 + i, m);
      const direction = new T.Vector3().setFromMatrixColumn(m, 2);
      const centre = new T.Vector3().setFromMatrixPosition(m).setY(0);
      assert.ok(centre.clone().addScaledVector(direction, -.255).distanceTo(p.setY(0)) < 1e-5);
      assert.ok(direction.normalize().dot(away) > .99999);
      matrices.push(m.toArray());
    }
    return matrices;
  }
  const start = projected(53), delivery = projected(60);
  assert.deepEqual(start[0], delivery[0]);
  assert.notDeepEqual(start[1], delivery[1]);
  assert.deepEqual(projected(67), start);
  assert.deepEqual(projected(150), delivery);
  lantern.position.set(2, 5, 27);
  const moved = projected(60);
  assert.notDeepEqual(moved[0], delivery[0]);
  assert.notDeepEqual(moved[1], delivery[1]);
  dispose();
});

test('courier plants each boot on a fixed print, even in reverse', () => {
  const { scene, update, dispose } = setup();
  const boots = scene.getObjectByName('Courier').children.filter(obj => obj.name === 'Courier boot');
  assert.equal(boots.length, 2);
  const tracks = scene.getObjectByName('Tracks in snow');
  const contacts = scene.getObjectByName('Cast contacts');
  const coat = scene.getObjectByName('Courier coat');
  const matrix = new T.Matrix4();
  const print = new T.Vector3();
  const centre = new T.Vector3();
  const hips = [];
  const initial = tracks.count;
  let previous = [];
  for (let frame = 0; frame <= 420; frame++) {
    update(53 + frame / 30, 0);
    hips.push(coat.rotation.x);
    const feet = boots.map(boot => boot.getWorldPosition(new T.Vector3()));
    assert.ok(feet.some(p => Math.abs(p.y) < 1e-6));
    feet.forEach((p, i) => {
      if (p.y < 1e-6 && previous[i]?.y < 1e-6) assert.ok(p.distanceTo(previous[i]) < 1e-5);
      centre.set(0, 0, .036).applyMatrix4(boots[i].matrixWorld).setY(0);
      contacts.getMatrixAt(contacts.count - 2 + i, matrix);
      assert.ok(print.setFromMatrixPosition(matrix).setY(0).distanceTo(centre) < 1e-5);
      if (p.y < 1e-6) {
        let distance = Infinity;
        for (let slot = initial - 2; slot < tracks.count; slot++) {
          tracks.getMatrixAt(slot, matrix);
          distance = Math.min(distance, print.setFromMatrixPosition(matrix).setY(0).distanceTo(centre));
        }
        assert.ok(distance < 1e-5, `missing print at frame ${frame}, foot ${i}`);
      }
    });
    previous = feet;
  }
  assert.equal(tracks.count, initial + 10);
  assert.ok(Math.max(...hips.slice(0, 150)) > .08);
  assert.ok(Math.min(...hips.slice(270)) < -.1);
  update(53, 0);
  assert.equal(tracks.count, initial);
  update(60, 0);
  assert.equal(tracks.count, initial + 10);
  dispose();
});

test('the handoff camera catches an open-eyed Santa between blinks', () => {
  const { scene, update, dispose } = setup();
  const eyes = scene.getObjectByName('Santa gaze');
  const courierEyes = scene.getObjectByName('Courier gaze');
  const mitten = scene.getObjectByName('Waving mitten');
  update(57.38, 0);
  assert.ok(eyes.scale.y < .12);
  const wave = mitten.rotation.z;
  update(60, 0);
  assert.equal(eyes.scale.y, 1);
  assert.equal(courierEyes.scale.y, 1);
  assert.notEqual(mitten.rotation.z, wave);
  const gaze = eyes.getWorldPosition(new T.Vector3());
  const hand = () => mitten.localToWorld(new T.Vector3(0, .459, .082));
  const thanks = hand();
  assert.ok(thanks.x > .12 && thanks.x < .26 && thanks.y > 1.15 && thanks.z > 28.38);
  update(60.54, 0);
  assert.ok(courierEyes.scale.y < .12);
  assert.equal(eyes.scale.y, 1);
  update(61.26, 0);
  assert.ok(eyes.scale.y < .12);
  update(150, 0);
  assert.deepEqual(eyes.getWorldPosition(new T.Vector3()), gaze);
  assert.deepEqual(hand(), thanks);
  assert.equal(courierEyes.scale.y, 1);
  dispose();
});

test('courier delivers the parcel without a jump at the glove and repeats the pose next lap', () => {
  const { scene, camera, update, dispose } = setup();
  camera.position.set(.4, 1.65, 32.6);
  camera.lookAt(-.7, 1, 28);
  const position = name => scene.getObjectByName(name).getWorldPosition(new T.Vector3());
  function parcel(t) {
    update(t, 0);
    return position('Last parcel');
  }
  assert.deepEqual(position('Santa').toArray(), [0, 0, 28]);
  assert.ok(parcel(53).x < -2.8);
  for (const t of [54, 56.5, 58]) {
    const box = parcel(t);
    const courier = position('Courier');
    assert.ok(Math.abs(box.x - courier.x - .335) < 1e-6);
    assert.ok(Math.abs(box.y - courier.y - .927) < 1e-6);
  }
  assert.ok(parcel(58.999).distanceTo(parcel(59.001)) < 1e-5);
  for (const t of [59, 60, 61, 65]) {
    const box = parcel(t);
    const glove = position('Parcel glove');
    assert.equal(box.x, glove.x);
    assert.equal(box.z, glove.z);
    assert.ok(Math.abs(box.y - glove.y - .177) < 1e-6);
  }
  assert.deepEqual(parcel(150), parcel(60));
  assert.ok(parcel(67).distanceTo(position('Courier')) > 2);
  dispose();
});

test('the courier checks the grip before Santa reads the tag, without translating either eye socket', () => {
  const { scene, update, dispose } = setup();
  const courier = scene.getObjectByName('Courier gaze'), santa = scene.getObjectByName('Santa gaze');
  function focus(t) {
    update(t, 0);
    return [courier, santa].map(eye => {
      const shift = eye.geometry.morphAttributes.position[1];
      const iris = shift.count - 1;
      const v = new T.Vector3();
      eye.getVertexPosition(0, v);
      assert.equal(v.y, eye.geometry.attributes.position.getY(0));
      eye.getVertexPosition(iris, v);
      return v.y - eye.geometry.attributes.position.getY(iris);
    });
  }
  const grip = focus(58.75), tag = focus(60);
  assert.ok(grip[0] < 0 && tag[0] > .004);
  assert.ok(tag[1] < -.007 && focus(61.8)[1] > -.003);
  assert.deepEqual(focus(150), tag);
  dispose();
});

test('the parcel has a grip throughout the transfer, clear of faces, curls and sleeves', () => {
  const court = new T.Group();
  const material = new T.MeshLambertMaterial();
  const pose = handoff(court, material);
  const box = court.getObjectByName('Last parcel');
  const v = new T.Vector3();
  // Signed clearance to the rigid paper box, ignoring the soft bow, cord and tag.
  function clearance(name, side = 0) {
    const part = court.getObjectByName(name);
    const points = part.geometry.attributes.position;
    let nearest = Infinity;
    for (let i = 0; i < points.count; i++) {
      if (side * points.getX(i) < 0) continue;
      v.fromBufferAttribute(points, i).applyMatrix4(part.matrixWorld).sub(box.position);
      nearest = Math.min(nearest, Math.max(Math.abs(v.x) - .156, Math.abs(v.y) - .118, Math.abs(v.z) - .156));
    }
    return nearest;
  }
  for (let tick = 53 * 30; tick <= 67 * 30; tick++) {
    const t = tick / 30;
    pose(t);
    court.updateMatrixWorld();
    for (const part of ['Courier head', 'Santa head', 'Split beard', 'Receiving sleeve', 'Santa']) {
      const gap = clearance(part);
      assert.ok(gap > 0, `${part} intersects at ${t}s by ${-gap} m`);
    }
    // Only the soft nap should compress into the paper, not the glove body.
    for (const side of [-1, 1]) {
      const gap = clearance('Courier sleeves', side);
      assert.ok(gap > -.004 && (t > 59 || gap < .004), `courier ${side} at ${t}s: ${gap} m`);
    }
    const gap = clearance('Parcel glove');
    assert.ok(gap > -.004 && (t < 59 || gap < .004), `Santa at ${t}s: ${gap} m`);
  }
  court.traverse(obj => { if (obj.isMesh) obj.geometry.dispose(); });
  material.dispose();
});

test('the courier keeps a boot on the snow; the eight-deer team remains grounded', () => {
  const { scene, update, dispose } = setup();
  const bounds = new T.Box3();
  const courier = scene.getObjectByName('Courier');
  const team = scene.getObjectByName('Bentwood sleigh and traces');
  const heads = team.parent.children.filter(child => child.name.startsWith('Reindeer '));
  assert.equal(heads.length, 8);
  for (let frame = 0; frame <= 140; frame++) {
    update(53 + frame / 10, 0);
    scene.updateMatrixWorld();
    assert.ok(Math.abs(bounds.setFromObject(courier, true).min.y) < .01);
  }
  bounds.setFromObject(team, true);
  assert.ok(Math.abs(bounds.min.y) < .02);
  assert.ok(bounds.min.x > 1 && bounds.max.x < 15);
  dispose();
});

test('both of Santa’s boot soles have flat contact across the toe and heel', () => {
  const { scene, dispose } = setup();
  const vertices = scene.getObjectByName('Santa').geometry.getAttribute('position');
  for (const side of [-1, 1]) {
    const sole = new T.Box3();
    for (let i = 0; i < vertices.count; i++) {
      if (vertices.getX(i) * side > 0 && Math.abs(vertices.getY(i)) < .003) {
        sole.expandByPoint(new T.Vector3().fromBufferAttribute(vertices, i));
      }
    }
    assert.ok(sole.max.z - sole.min.z > .45);
    assert.ok(sole.max.x - sole.min.x > .3);
  }
  dispose();
});

test('each planted hoof pushes snow forward, and all snow marks stay outside the branches', () => {
  const { scene, update, dispose } = setup();
  update(60, 0);
  const matrix = new T.Matrix4(), mark = new T.Vector3();
  for (const name of ['Tracks in snow', 'Cloven hoof marks']) {
    const batch = scene.getObjectByName(name);
    assert.ok(batch.count <= batch.instanceMatrix.count);
    for (let i = 0; i < batch.count; i++) {
      batch.getMatrixAt(i, matrix);
      mark.setFromMatrixPosition(matrix);
      assert.ok(Math.hypot(mark.x, mark.z) - matrix.getMaxScaleOnAxis() * .71 > 18);
    }
  }
  const hooves = scene.getObjectByName('Cloven hoof marks');
  assert.equal(hooves.count, 64);
  const seen = new Set();
  for (let i = 0; i < hooves.count; i += 2) {
    hooves.getMatrixAt(i, matrix);
    mark.setFromMatrixPosition(matrix);
    const x = deerX.find(c => Math.abs(c - mark.x) < .5);
    const dz = Math.abs(mark.z - 28) - .748;
    assert.ok(x && Math.abs(Math.abs(dz) - .15) < .001);
    assert.ok(matrix.elements[8] > .38);
    seen.add(`${x}/${mark.z > 28}/${dz > 0}/${mark.x > x}`);
  }
  assert.equal(seen.size, 32);
  dispose();
});

test('the wheel pair turns independently above planted runners and hooves', () => {
  const { scene, update, dispose } = setup();
  const team = scene.getObjectByName('Bentwood sleigh and traces');
  const near = scene.getObjectByName('Reindeer 4');
  const far = scene.getObjectByName('Reindeer 0');
  const vertices = team.geometry.getAttribute('position');
  // Midpoints sit in the open gaps between the animals. Each side of each
  // harness needs slack below the .948 m studs but above the knees.
  for (const [i, x] of deerX.entries()) {
    const from = i ? deerX[i - 1] + .106 : 4.301;
    const middle = (from + x + .106) / 2;
    for (const lane of [-1.058, -.438, .438, 1.058]) {
      let low = Infinity, high = -Infinity;
      for (let j = 0; j < vertices.count; j++) {
        if (Math.abs(vertices.getX(j) - middle) > .1 || Math.abs(vertices.getZ(j) - lane) > .12) continue;
        low = Math.min(low, vertices.getY(j));
        high = Math.max(high, vertices.getY(j));
      }
      assert.ok(low > .5 && low < high && high < .85, `trace at ${middle}, ${lane}: ${low}..${high}`);
    }
  }
  const runners = [new T.Box3(), new T.Box3()];
  const feet = new Set();
  for (let i = 0; i < vertices.count; i++) {
    if (Math.abs(vertices.getY(i)) > .001) continue;
    const x = vertices.getX(i), z = vertices.getZ(i);
    if (x < 5) runners[Number(z > 0)].expandByPoint(new T.Vector3().fromBufferAttribute(vertices, i));
    else {
      const deer = deerX.find(center => Math.abs(center - x) < .7);
      assert.notEqual(deer, undefined);
      feet.add(`${deer}:${z > 0}:${Math.abs(z) > .748}:${x > deer}`);
    }
  }
  for (const runner of runners) assert.ok(runner.max.x - runner.min.x > 2.5);
  assert.equal(feet.size, 32);
  update(66, 0);
  const pose = near.rotation.y;
  assert.ok(Math.abs(pose - far.rotation.y) > .4);
  update(60, 0);
  assert.ok(Math.abs(pose - near.rotation.y) > .4);
  update(66, 0);
  assert.equal(near.rotation.y, pose);
  dispose();
});

test('the wheel pair can look back without crossing antlers, while ears and breath reproduce after seeking', () => {
  const { scene, camera, update, dispose } = setup();
  camera.position.set(4, 6, 38);
  camera.lookAt(3, 2.3, 26);
  const breath = scene.getObjectByName('Winter breath');
  const ears = scene.getObjectByName('Listening ears');
  const heads = [0, 4].map(i => scene.getObjectByName(`Reindeer ${i}`));
  const v = new T.Vector3();
  assert.equal(ears.count, 16);
  function pose(t) {
    update(t, 0);
    return {
      heads: heads.map(head => head.matrix.toArray()),
      ears: ears.instanceMatrix.array.slice(),
      clouds: breath.instanceMatrix.array.slice(0, breath.count * 16),
      alpha: breath.geometry.attributes.density.array.slice(0, breath.count),
    };
  }
  const look = pose(66);
  assert.ok(look.alpha.length > 0 && look.alpha.every(a => a >= 0 && a < .36));
  assert.ok(new Set(look.alpha).size > 4);
  const listening = pose(60);
  assert.notDeepEqual(look.ears, listening.ears);
  assert.notDeepEqual(look.clouds, listening.clouds);
  for (let tick = 630; tick <= 690; tick++) {
    update(tick / 10, 0);
    let far = -Infinity, near = Infinity;
    for (const head of heads) {
      const p = head.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) < .29) continue;
        const z = v.fromBufferAttribute(p, i).applyMatrix4(head.matrix).z;
        if (head === heads[0]) far = Math.max(far, z);
        else near = Math.min(near, z);
      }
    }
    assert.ok(near - far > .04, `wheel pair antler gap ${near - far} at ${tick / 10}`);
  }
  assert.deepEqual(pose(156), look);
  camera.position.z = 130;
  update(66, 0);
  assert.equal(breath.visible, false);
  let released = false;
  breath.material.addEventListener('dispose', () => { released = true; });
  dispose();
  assert.ok(released);
});
