import * as T from 'three';
import type { Context, Part } from '../core/types';
import { crowd } from './crowd.ts';
import { handoff, landing, walk } from './handoff.ts';
import { team, deerX } from './team.ts';
import type { Spectator } from './placement.ts';

// Original procedural snow decals, shared by the entire square. The long axis
// runs along local +Z, with the texture's first row at the toe of the print.
function stamp(root: T.Group, name: string, count: number, pixel: (x: number, z: number) => number[]) {
  const size = 64;
  const rgba = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) + .5) / size * 2 - 1;
    const z = 1 - (Math.floor(i / size) + .5) / size * 2;
    rgba.set(pixel(x, z), i * 4);
  }
  const map = new T.DataTexture(rgba, size, size);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const batch = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI / 2), material, count);
  batch.name = name;
  batch.renderOrder = 2;
  batch.count = 0;
  root.add(batch);
  const matrix = new T.Matrix4();
  function put(x: number, z: number, w: number, d: number, yaw = 0, slot = batch.count++) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    batch.setMatrixAt(slot, matrix.set(w*c, 0, d*s, x, 0, 1, 0, .004, -w*s, 0, d*c, z, 0, 0, 0, 1));
  }
  return { batch, put, dispose() { map.dispose(); material.dispose(); } };
}

function contacts(root: T.Group, people: Spectator[]) {
  const soft = (x: number, z: number) => Math.max(0, 1 - x*x - z*z) ** 2;
  const shade = stamp(root, 'Tree light shadows', people.length + 2, (x, z) => {
    const core = soft(x / .68, (z + .51) / .43);
    const penumbra = soft(x, (z + .15) / .83);
    const cast = soft(x / .82, (z - .22) / .78);
    return [2, 4, 13, 134 * core + 67 * penumbra + 70 * cast];
  });
  function shadow(x: number, z: number, width: number, height: number, yaw: number, slot?: number) {
    const length = height * 2.33;
    shade.put(x + .255 * length * Math.sin(yaw), z + .255 * length * Math.cos(yaw), 1.34 * width, length, yaw, slot);
  }
  for (const p of people) shadow(p.x, p.z, p.width, p.height, Math.atan2(p.x, p.z));
  shadow(0, 28, 1.59, 1.48, .65);
  shadow(walk.start, walk.z, 1, .93, -.56);

  const contact = stamp(root, 'Cast contacts', 5 + deerX.length * 10,
    (x, z) => [1, 2, 8, 208 * soft(x, z)]);
  for (const s of [-1, 1]) contact.put(.202 * s, 28.078, .61, .87);
  contact.put(3, 28, 4.63, 2.62);
  for (const s of [-1, 1]) contact.put(3, 28 + .737 * s, 5.65, .46);
  for (const x of deerX) for (const s of [-1, 1]) {
    const z = 28 + s * .748;
    contact.put(x + .14, z + .16, 2.77, 1.62, -.21);
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      contact.put(x + end * (.401 + .079 * side), z + side * .15, .42, .35);
    }
  }

  const tracks = stamp(root, 'Tracks in snow', Math.ceil(people.length / 6) * 4 + 24, (x, z) => {
    // Two lobes, a scalloped heel and a brighter lip of compressed snow.
    const tread = Math.min(Math.hypot(x / .71, (z - .28) / .51), Math.hypot(x / .61, (z + .45) / .3));
    const edge = tread + .035 * Math.sin(26 * z + 12 * x);
    if (edge > 1) return [210, 225, 255, 53 * Math.max(0, 1 - 4 * (edge - 1))];
    return [9, 17, 35, 39 + 33 * edge ** 2 + 10 * Math.cos(33 * z)];
  });
  for (let i = 0; i < people.length; i += 6) {
    const p = people[i];
    const yaw = p.yaw + .28 * Math.sin(p.phase);
    for (let j = 1; j <= 4; j++) {
      const side = j % 2 ? .09 : -.09, back = j * .31 * p.height;
      tracks.put(p.x + side * Math.cos(yaw) - back * Math.sin(yaw), p.z - side * Math.sin(yaw) - back * Math.cos(yaw),
        .24 * p.width, .34 * p.width, yaw + side);
    }
  }
  for (let i = 1; i <= 6; i++) {
    const side = i % 2 ? 1 : -1;
    tracks.put(.195 * side + .051 * i * i, 28.02 - .435 * i, .393, .56, -.23 * i + .12 * side);
  }
  for (let i = -6; i < 0; i++) tracks.put(walk.start + i * .286, walk.z + (i % 2 ? .09 : -.09), .233, .344, 1.42);
  const oldTracks = tracks.batch.count;
  for (let i = 1; i <= walk.steps; i++) {
    const side = i % 2 ? -1 : 1;
    tracks.put(walk.start + landing(i) + .034 + side * .032, walk.z + .013 - side * .084, .233, .344, 1.21);
  }
  let lastX = walk.start;
  function moveCourier({ x, steps }: { x: number; steps: number }) {
    tracks.batch.count = oldTracks + steps;
    if (x === lastX) return;
    lastX = x;
    const slot = shade.batch.count - 1;
    shadow(x, walk.z, 1, .93, -.56, slot);
    shade.batch.instanceMatrix.clearUpdateRanges();
    shade.batch.instanceMatrix.addUpdateRange(slot * 16, 16);
    shade.batch.instanceMatrix.needsUpdate = true;
  }
  return { moveCourier, dispose() { shade.dispose(); contact.dispose(); tracks.dispose(); } };
}

export function createCast(ctx: Context): Part {
  const root = new T.Group();
  root.name = 'Cast';
  const court = new T.Group();
  court.position.z = 28;
  root.add(court);
  const cloth = new T.MeshLambertMaterial({ vertexColors: true });
  cloth.color.setRGB(3.1, 2.3, 1.68);
  const trim = new T.MeshLambertMaterial({ vertexColors: true });
  trim.color.setRGB(5.46, 3.5, 2.19);
  const audience = crowd(root, ctx.seed, cloth);
  const act = handoff(court, trim);
  const nod = team(court, trim);
  const shadow = contacts(root, audience.people);
  ctx.scene.add(root);

  function update(t: number) {
    audience.update(t, ctx.camera);
    shadow.moveCourier(act(t));
    nod(t);
  }
  update(ctx.clock.time);
  return {
    update,
    dispose() {
      ctx.scene.remove(root);
      root.traverse(obj => {
        if (obj instanceof T.InstancedMesh) obj.dispose();
        if (obj instanceof T.Mesh) obj.geometry.dispose();
      });
      cloth.dispose();
      trim.dispose();
      shadow.dispose();
    },
  };
}
