import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Model, type Point } from './model.ts';

// Two tiny relative targets move just the irises and catchlights behind the
// stationary lids. Eyelids, whites and pupils still share one draw per face.
export function eyes(name: string, parent: T.Mesh, material: T.Material, pivot: Point,
  lids: Model, pupils: Model, range: number) {
  const sockets = lids.geometry(), iris = pupils.geometry();
  const g = mergeGeometries([sockets, iris]);
  const count = g.attributes.position.count;
  const dx = new Float32Array(3 * count), dy = new Float32Array(dx.length);
  for (let i = sockets.attributes.position.count; i < count; i++) {
    dx[3 * i] = range;
    dy[3 * i + 1] = range;
  }
  sockets.dispose();
  iris.dispose();
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [new T.BufferAttribute(dx, 3), new T.BufferAttribute(dy, 3)];
  const mesh = new T.Mesh(g, material);
  mesh.position.set(...pivot);
  mesh.name = name;
  parent.add(mesh);
  return (x: number, y: number, blink: number) => {
    mesh.morphTargetInfluences![0] = x;
    mesh.morphTargetInfluences![1] = y;
    mesh.scale.y = 1 - .91 * blink;
    mesh.position.y = pivot[1] - .005 * blink;
  };
}
