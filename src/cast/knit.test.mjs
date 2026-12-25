import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { loadSurfaces, surface } from '../materials.ts';
import { createCast } from './index.ts';

function setup() {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(40, 16 / 9, .12, 3200);
  const cast = createCast({ scene, camera, seed: 1225, clock: { time: 60 } });
  return { ...cast, mesh: name => scene.getObjectByName(name) };
}

test('hand-stitched panels borrow both surface sets, without texturing skin, eyes, hardware or wrapping', async () => {
  const bank = loadSurfaces(false, { async loadAsync() { return new T.Texture(); } });
  await bank.ready;
  const maps = [...Object.values(surface('fleece')), ...Object.values(surface('wool'))];
  let released = 0;
  for (const map of maps) map.addEventListener('dispose', () => released++);
  const cast = setup();
  const fabric = cast.mesh('Santa').material;
  assert.equal(fabric.normalMap, surface('fleece').normal);
  for (const name of ['Santa', 'Santa head', 'Waving mitten', 'Receiving sleeve', 'Courier head', 'Courier coat', 'Courier sleeves']) {
    const mesh = cast.mesh(name);
    assert.equal(mesh.material, fabric);
    const { position, uv, yarn } = mesh.geometry.attributes;
    assert.deepEqual(new Set(yarn.array), new Set([-1, 0, 1]));
    assert.equal(position.count, yarn.count);
    assert.equal(position.count, uv.count);
    assert.ok(uv.array.every(Number.isFinite));
    // Every triangle must have a single yarn type. Interpolating a material
    // ID across a seam would leave a strip of untextured cloth.
    const indices = mesh.geometry.index.array;
    for (let i = 0; i < indices.length; i += 3) {
      assert.equal(yarn.getX(indices[i]), yarn.getX(indices[i + 1]));
      assert.equal(yarn.getX(indices[i]), yarn.getX(indices[i + 2]));
    }
  }
  for (const name of ['Last parcel', 'Santa gaze', 'Courier gaze', 'Split beard', 'Bentwood sleigh and traces']) {
    assert.notEqual(cast.mesh(name).material, fabric);
    assert.equal(cast.mesh(name).geometry.attributes.yarn, undefined);
  }
  let disposed = false;
  fabric.addEventListener('dispose', () => { disposed = true; });
  cast.dispose();
  assert.ok(disposed);
  assert.equal(released, 0);
  for (const map of maps) assert.deepEqual(map.repeat.toArray(), [1, 1]);
  bank.dispose();
  assert.equal(released, maps.length);
});

test('low quality skips garment UVs and renders the same vertex-coloured silhouette', async () => {
  const bank = loadSurfaces(true);
  await bank.ready;
  const cast = setup();
  const santa = cast.mesh('Santa');
  assert.equal(santa.material, cast.mesh('Last parcel').material);
  assert.equal(santa.material.normalMap, null);
  assert.equal(santa.geometry.attributes.uv, undefined);
  assert.equal(santa.geometry.attributes.yarn, undefined);
  assert.ok(santa.geometry.attributes.color.count > 0);
  cast.dispose();
  bank.dispose();
});
