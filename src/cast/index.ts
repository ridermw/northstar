import * as T from 'three';
import type { Context, Part } from '../core/types';
import { crowd } from './crowd.ts';
import { handoff } from './handoff.ts';
import { team, deerX } from './team.ts';
import type { Spectator } from './placement.ts';

function contacts(root: T.Group, people: Spectator[]) {
  const size = 32;
  const rgba = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) + .5) / size * 2 - 1;
    const y = (Math.floor(i / size) + .5) / size * 2 - 1;
    rgba.set([255, 255, 255, 172 * Math.max(0, 1 - x * x - y * y) ** 2], i * 4);
  }
  const map = new T.DataTexture(rgba, size, size);
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const material = new T.MeshBasicMaterial({ color: 0x0b1020, map, transparent: true, depthWrite: false });
  const shadowCount = people.length + 3 + 3 + deerX.length * 2 + 1;
  const shadows = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, shadowCount);
  // Darken the snow after the additive light pools, not the soles above them.
  shadows.renderOrder = 2;
  const matrix = new T.Matrix4();
  let n = 0;
  function oval(x: number, z: number, w: number, d: number, y = .018) {
    shadows.setMatrixAt(n++, matrix.makeScale(w, 1, d).setPosition(x, y, z));
  }
  for (const p of people) oval(p.x, p.z, 1.08 * p.width, .95 * p.width);
  oval(0, 28, 1.55, 1.3);
  for (const s of [-1, 1]) oval(.202 * s, 28.078, .59, .86, .067);
  oval(3, 28, 4.63, 2.62);
  for (const s of [-1, 1]) oval(3, 28 + .737 * s, 4.95, .46);
  for (const x of deerX) for (const s of [-1, 1]) oval(x, 28 + s * .748, 2.35, 1.15);
  oval(-3.15, 28.209, 1.04, .94);
  shadows.name = 'Cast contacts';
  root.add(shadows);
  let lastX = -3.15;
  function moveCourier(x: number) {
    if (x === lastX) return;
    lastX = x;
    shadows.setMatrixAt(n - 1, matrix.makeScale(1.04, 1, .94).setPosition(x, .018, 28.209));
    shadows.instanceMatrix.clearUpdateRanges();
    shadows.instanceMatrix.addUpdateRange((n - 1) * 16, 16);
    shadows.instanceMatrix.needsUpdate = true;
  }
  return { map, material, moveCourier };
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
      shadow.map.dispose();
      shadow.material.dispose();
    },
  };
}
