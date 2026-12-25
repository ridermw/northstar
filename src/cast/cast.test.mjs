import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { spectators } from './placement.ts';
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
      min2 = Math.min(min2, (p.x - people[j].x) ** 2 + (p.z - people[j].z) ** 2);
    }
  }
  assert.ok(min2 >= 1, `minimum spacing ${Math.sqrt(min2)} m`);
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

function setup() {
  const scene = new T.Scene();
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
    return [...matrix.toArray(), ...batch.instanceColor.array.slice(0, 3)];
  }
  const near = pose(4, 0, 60);
  assert.deepEqual(pose(16, 1, 60), near);
  assert.deepEqual(pose(40, 2, 60), near);
  const skyline = pose(95, 3, 60);
  // Only the silhouette turns to the camera. Its height, dye and soles persist.
  for (const i of [5, 12, 13, 14, 16, 17, 18]) assert.equal(skyline[i], near[i]);
  for (let style = 0; style < 8; style++) {
    const batch = scene.getObjectByName(`Spectators ${style} LOD 3`);
    assert.ok(batch.geometry.index.count / 3 <= 12);
  }
  assert.notDeepEqual(pose(4, 0, 61), near);
  assert.deepEqual(pose(4, 0, 60), near);
  dispose();
  assert.equal(scene.children.length, 0);
});

test('courier plants each boot on a fixed print, even in reverse', () => {
  const { scene, update, dispose } = setup();
  const boots = scene.getObjectByName('Courier').children.filter(obj => obj.name === 'Courier boot');
  assert.equal(boots.length, 2);
  const tracks = scene.getObjectByName('Tracks in snow');
  const initial = tracks.count;
  let previous = [];
  for (let frame = 0; frame <= 420; frame++) {
    update(53 + frame / 30, 0);
    const feet = boots.map(boot => boot.getWorldPosition(new T.Vector3()));
    assert.ok(feet.some(p => Math.abs(p.y) < 1e-6));
    feet.forEach((p, i) => {
      if (p.y < 1e-6 && previous[i]?.y < 1e-6) assert.ok(p.distanceTo(previous[i]) < 1e-5);
    });
    previous = feet;
  }
  assert.equal(tracks.count, initial + 10);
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
  update(60.54, 0);
  assert.ok(courierEyes.scale.y < .12);
  assert.equal(eyes.scale.y, 1);
  update(61.26, 0);
  assert.ok(eyes.scale.y < .12);
  update(150, 0);
  assert.deepEqual(eyes.getWorldPosition(new T.Vector3()), gaze);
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
    // Allow a centimetre of compression where a wool mitten holds the paper.
    for (const side of [-1, 1]) {
      const gap = clearance('Courier sleeves', side);
      assert.ok(gap > -.01 && (t > 59 || gap < .006), `courier ${side} at ${t}s: ${gap} m`);
    }
    const gap = clearance('Parcel glove');
    assert.ok(gap > -.01 && (t < 59 || gap < .006), `Santa at ${t}s: ${gap} m`);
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

test('the wheel pair turns independently above planted runners and hooves', () => {
  const { scene, update, dispose } = setup();
  const team = scene.getObjectByName('Bentwood sleigh and traces');
  const near = scene.getObjectByName('Reindeer 4');
  const far = scene.getObjectByName('Reindeer 0');
  const vertices = team.geometry.getAttribute('position');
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
