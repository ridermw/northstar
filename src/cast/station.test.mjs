import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { createPassengers } from './station.ts';

function platform() {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera();
  camera.position.set(18, 39, -276);
  const part = createPassengers({ scene, camera, seed: 1225, clock: { time: 175 } });
  scene.updateMatrixWorld();
  return { scene, camera, batches: scene.children[0].children, ...part };
}

test('four parties stay on the platform and clear of the canopy and train', () => {
  const { batches, update, dispose } = platform();
  const matrix = new T.Matrix4(), point = new T.Vector3();
  const centres = [], depths = [];
  let triangles = 0;
  for (const mesh of batches) {
    triangles += mesh.count * mesh.geometry.index.count / 3;
    if (!mesh.name.startsWith('Platform elves')) continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      centres.push(matrix.elements[12]);
      depths.push(matrix.elements[14]);
    }
  }
  centres.sort((a, b) => a - b);
  assert.equal(centres.length, 41);
  assert.ok(Math.max(...depths) - Math.min(...depths) > .45);
  const gaps = centres.slice(1).map((x, i) => x - centres[i]);
  assert.equal(gaps.filter(d => d > 3).length, 3);
  assert.ok(Math.min(...gaps) > 1);
  assert.ok(triangles < 15000);
  for (let t = 171; t <= 189; t += .25) {
    update(t, 0);
    for (const mesh of batches) {
      const vertices = mesh.geometry.getAttribute('position');
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        if (mesh.name.startsWith('Platform elves')) assert.ok(matrix.elements[10] < 0);
        matrix.multiplyMatrices(mesh.matrixWorld, matrix);
        let bottom = Infinity;
        for (let j = 0; j < vertices.count; j++) {
          point.fromBufferAttribute(vertices, j).applyMatrix4(matrix);
          assert.ok(Math.abs(point.x) < 55 && point.z > -256.25 && point.z < -254.75);
          bottom = Math.min(bottom, point.y);
        }
        if (mesh.name !== 'Platform greetings') assert.ok(Math.abs(bottom - 30.995) < .005);
      }
    }
  }
  dispose();
});

test('station waves reproduce on a seek after leaving the north shore', () => {
  const { scene, camera, update, dispose } = platform();
  const hands = scene.getObjectByName('Platform greetings');
  const pose = () => hands.instanceMatrix.array.slice(0, hands.count * 16);
  const greeting = pose();
  update(175.4, 0);
  assert.notDeepEqual(pose(), greeting);
  camera.position.z = 300;
  update(0, 0);
  assert.equal(hands.parent.visible, false);
  camera.position.z = -276;
  update(175, 0);
  assert.equal(hands.parent.visible, true);
  assert.deepEqual(pose(), greeting);
  dispose();
  assert.equal(scene.children.length, 0);
});
