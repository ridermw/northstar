import * as T from 'three';
import type { Context, Part } from '../core/types';
import { crowd } from './crowd.ts';
import { dress } from './knit.ts';
import { handoff, landing, sole, walk, type CourierPose } from './handoff.ts';
import { team, deerX, hitchLane, hoofCenter } from './team.ts';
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
  function uploadTail(count: number) {
    const attr = batch.instanceMatrix;
    attr.clearUpdateRanges();
    attr.addUpdateRange((batch.count - count) * 16, count * 16);
    attr.needsUpdate = true;
  }
  return { batch, put, uploadTail, dispose() { map.dispose(); material.dispose(); } };
}

function contacts(root: T.Group, people: Spectator[], lantern: T.Vector3) {
  const soft = (x: number, z: number) => Math.max(0, 1 - x*x - z*z) ** 2;
  const shade = stamp(root, 'Tree light shadows', people.length + 2, (x, z) => {
    const core = soft(x / .68, (z + .51) / .43);
    const penumbra = soft(x, (z + .15) / .83);
    const cast = soft(x / .82, (z - .22) / .78);
    return [2, 4, 13, 134 * core + 67 * penumbra + 70 * cast];
  });
  function shadow(x: number, z: number, width: number, length: number, yaw: number, slot?: number) {
    shade.put(x + .255 * length * Math.sin(yaw), z + .255 * length * Math.cos(yaw), width, length, yaw, slot);
  }
  for (const p of people) shadow(p.x, p.z, 1.34 * p.width, 2.33 * p.height, Math.atan2(p.x, p.z));
  // Project a ray through the shoulders to the snow. The decal's dense core
  // sits at the boots; the last 75.5% covers the projected body and soft tip.
  function practical(x: number, z: number, width: number, shoulder: number, slot?: number) {
    const dx = x - lantern.x, dz = z - lantern.z;
    const projected = Math.hypot(dx, dz) * shoulder / Math.max(.5, lantern.y - shoulder);
    shadow(x, z, width, (projected + width * .29) / .755, Math.atan2(dx, dz), slot);
  }
  const santaSlot = shade.batch.count;
  shade.batch.count += 2;

  const contact = stamp(root, 'Cast contacts', 7 + deerX.length * 10,
    (x, z) => [1, 2, 8, 208 * soft(x, z)]);
  for (const s of [-1, 1]) contact.put(.202 * s, 28.078, .61, .87);
  contact.put(3, 28, 4.63, 2.62);
  for (const s of [-1, 1]) contact.put(3, 28 + .737 * s, 5.65, .46);
  // A toe pair and a broken ridge of snow pushed ahead of the hoof. Include
  // the earlier, slightly offset hoof falls between each pair of harnesses.
  const hoof = stamp(root, 'Cloven hoof marks', deerX.length * 16, (x, z) => {
    const toe = Math.hypot((Math.abs(x) - .235 - z * .073) / .189, z / .58);
    const grain = Math.cos(x * 53 + Math.sin(z * 47) * 3) * Math.sin(z * 36);
    const rim = Math.hypot(x / .61, (z - .065) / .74) + .074 * Math.sin(18 * x + 11 * z) + .047 * grain;
    if (toe < 1) return [7, 15, 34, 86 + 43 * toe + 12 * grain];
    if (rim < .79) return [16, 25, 51, 42 - 29 * rim];
    const lip = Math.max(0, 1 - Math.abs(rim - .93) * 6) * Math.max(0, .59 + z + .51 * x);
    const flecks = Math.max(0, grain - .48) * soft(x, (z - .62) / .38);
    return [199, 218, 244, lip * (47 + 29 * grain) + 181 * flecks];
  });
  for (const x of deerX) for (const s of [-1, 1]) {
    const z = 28 + s * hitchLane;
    contact.put(x + .14, z - .047, 2.77, 1.56, .082);
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const { x: foot, z: lane } = hoofCenter(x, z, side, end);
      contact.put(foot, lane, .42, .35);
      hoof.put(foot + .012, lane, .34, .39, Math.PI / 2 - side * .08);
      const scuff = Math.sin(foot * 4.2 + lane * 3);
      hoof.put(foot - .48 + .07 * scuff, lane + scuff * .068, .315 + .03 * scuff, .37, Math.PI / 2 - .25 * scuff);
    }
  }

  const footSlots = contact.batch.count;
  contact.batch.count += 2;
  const tracks = stamp(root, 'Tracks in snow', Math.ceil(people.length / 6) * 4 + 56, (x, z) => {
    // Pinch the instep and square off the heel. A broken rim on the toe side
    // catches light, with the tread shallower under the arch.
    const heel = Math.hypot((x / .558) ** 2, ((z + .465) / .291) ** 2);
    const toe = Math.hypot(x / .666, (z - .303) / .486);
    const arch = Math.hypot(x / .46, (z + .13) / .42);
    const grain = Math.sin(31 * x + 6 * z) * Math.cos(8 * x - 46 * z);
    const edge = Math.min(heel, toe, arch) + .051 * Math.sin(26 * z + 12 * x) + .064 * grain;
    if (edge > 1) {
      const lip = (34 + 27 * z + 21 * grain) * Math.max(0, 1 - 4 * (edge - 1));
      return [195, 217, 246, Math.max(0, lip)];
    }
    const chevron = Math.cos(32 * z - 7 * Math.abs(x));
    const pressure = arch < Math.min(toe, heel) ? .48 : 1;
    return [9, 17, 35, (26 + 31 * edge ** 3 + 12 * chevron + 9 * grain) * pressure];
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
  // One small set approaches the near runner, stops and turns to the seat.
  // Keep the snow directly between the two speakers clear until the delivery.
  for (let i = 0; i < 24; i++) {
    const t = i / 23, side = (i % 2 ? -.09 : .09) + .023 * Math.sin(i * 2.1);
    const x = -3.72 + 6.63 * t + .037 * Math.cos(i * 1.43);
    const z = 28.88 + .43 * Math.sin(Math.PI * t) + .47 * t;
    const yaw = Math.atan2(6.63, .43 * Math.PI * Math.cos(Math.PI * t) + .47);
    tracks.put(x + side * Math.cos(yaw), z - side * Math.sin(yaw), .207, .31, yaw + side + .111 * Math.sin(i * 4));
  }
  tracks.put(3.03, 29.105, .212, .306, 2.89);
  tracks.put(2.83, 29.065, .212, .306, -2.97);
  for (let i = -6; i < 0; i++) tracks.put(walk.start + i * .286, walk.z + (i % 2 ? .09 : -.09), .233, .344, 1.42);
  for (const side of [-1, 1]) {
    const offset = sole(side);
    tracks.put(walk.start + offset.x, offset.z, .233, .344, walk.yaw);
  }
  const oldTracks = tracks.batch.count;
  for (let i = 1; i <= walk.steps; i++) {
    const side = i % 2 ? -1 : 1;
    const offset = sole(side);
    tracks.put(walk.start + landing(i) + offset.x, offset.z, .233, .344, walk.yaw);
  }
  let lastX: number | undefined;
  const previousLight = new T.Vector3();
  function moveCourier({ x, steps, feet }: CourierPose) {
    tracks.batch.count = oldTracks + steps;
    const changed = lastX === undefined || !lantern.equals(previousLight);
    if (x === lastX && !changed) return;
    if (changed) {
      practical(0, 28, 1.87, 1.32, santaSlot);
      previousLight.copy(lantern);
    }
    lastX = x;
    practical(x, walk.z, 1.08, .82, shade.batch.count - 1);
    shade.uploadTail(changed ? 2 : 1);
    feet.forEach(({ x, z, lift }, i) => {
      const weight = 1 - 9 * lift;
      contact.put(x, z, .36 * weight, .49 * weight, walk.yaw, footSlots + i);
    });
    contact.uploadTail(2);
  }
  return { moveCourier, dispose() { shade.dispose(); contact.dispose(); tracks.dispose(); hoof.dispose(); } };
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
  const fabric = dress(court, trim);
  const reindeer = team(court, trim, ctx.camera);
  const practical = ctx.scene.children.find(child => child instanceof T.PointLight);
  const shadow = contacts(root, audience.people, practical?.position ?? new T.Vector3(-2.5, 4, 31));
  ctx.scene.add(root);

  function update(t: number) {
    audience.update(t, ctx.camera);
    shadow.moveCourier(act(t));
    reindeer.update(t);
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
      fabric?.dispose();
      reindeer.dispose();
      shadow.dispose();
    },
  };
}
