import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Context, Part } from '../core/types';
import { trainPose } from '../railway/route.ts';
import { randomStream } from '../town/layout.ts';
import { elf } from './crowd.ts';
import { Model } from './model.ts';

// Original Northstar procedural figures, travel cases and snow contacts.
const deck = 30.89 + .21 / 2;
const centreZ = -255.5;
const styles = [0, 1, 2, 4, 7];

interface Passenger {
  x: number;
  z: number;
  side: number;
  height: number;
  width: number;
  body: T.InstancedMesh;
  slot: number;
  hand: number;
  yaw: number;
  phase: number;
  tempo: number;
  neighbour: number;
  delay: number;
}

function traveller(style: number) {
  const body = elf(style, 1);
  const features = new Model();
  for (const side of [-1, 1]) {
    features.ball(0x291b22, [.064 * side, .912, .137], .021, .03, .019, 4);
  }
  features.ball(0xe68a62, [0, .876, .163], .03, .026, .032, 4);
  const face = features.geometry();
  const geometry = mergeGeometries([body, face]);
  body.dispose();
  face.dispose();
  return geometry;
}

function mitten() {
  const arm = new Model();
  arm.rod(0xb72a27, [0, 0, 0], [0, .169, 0], .069, .056, 6, true);
  arm.rod(0xffd477, [0, .133, 0], [0, .17, 0], .071, .072, 6, true);
  arm.ball(0xffedc6, [0, .215, 0], .071, .083, .066, 6);
  return arm.geometry();
}

function suitcase() {
  const bag = new Model();
  bag.box(0x995133, [0, .196, 0], .55, .392, .251);
  bag.box(0x623124, [0, .286, 0], .565, .025, .265);
  for (const side of [-1, 1]) {
    bag.box(0x542b28, [.173 * side, .199, 0], .055, .399, .269);
    bag.box(0xffcc72, [.173 * side, .265, -.139], .071, .069, .018);
    bag.box(0x40212a, [.079 * side, .434, 0], .033, .1, .042);
  }
  bag.box(0x40212a, [0, .482, 0], .189, .036, .043);
  bag.box(0xffe4a6, [.051, .339, -.145], .101, .136, .013, -.22);
  return bag.geometry();
}

function snowContact() {
  const pixels = new Uint8Array(32 * 32 * 4);
  for (let i = 0; i < 1024; i++) {
    const x = (i % 32 - 15.5) / 16, z = (Math.floor(i / 32) - 15.5) / 16;
    pixels.set([255, 255, 255, 184 * Math.max(0, 1 - x*x - z*z) ** 2], i * 4);
  }
  const map = new T.DataTexture(pixels, 32, 32);
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return new T.MeshBasicMaterial({ color: 0x0d1932, map, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}

export function createPassengers(ctx: Context): Part {
  const root = new T.Group();
  root.name = 'North station passengers';
  root.position.set(0, deck, centreZ);
  const random = randomStream(ctx.seed + 407);
  const fabric = new T.MeshLambertMaterial({ vertexColors: true });
  fabric.color.setRGB(3.65, 2.68, 1.93);
  const contact = snowContact();
  const parties = [[-40, 9], [-24, 10], [-7.6, 11], [13.6, 11]];
  const count = parties.reduce((n, [, size]) => n + size, 0);
  function batch(name: string, geometry: T.BufferGeometry, capacity: number, material: T.Material = fabric) {
    const mesh = new T.InstancedMesh(geometry, material, capacity);
    mesh.name = name;
    mesh.count = 0;
    mesh.boundingSphere = new T.Sphere(new T.Vector3(), 43);
    root.add(mesh);
    return mesh;
  }
  const bodies = styles.map(style => batch(`Platform elves ${style}`, traveller(style), count));
  const hands = batch('Platform greetings', mitten(), count);
  const luggage = batch('Travel cases', suitcase(), parties.length * 2);
  const shadows = batch('Platform contacts', new T.PlaneGeometry().rotateX(-Math.PI / 2), count + parties.length * 2, contact);
  shadows.renderOrder = 2;
  const matrix = new T.Matrix4(), elbow = new T.Matrix4();
  const people: Passenger[] = [];
  for (const [start, size] of parties) {
    let x = start;
    let previous = -1;
    for (let i = 0; i < size; i++) {
      // Leave a suitcase-sized gap between the smaller families in each party.
      if (i === 3 || i === size - 2) {
        const z = .12 - .24 * random();
        const angle = .58 * (random() - .5), c = Math.cos(angle), s = Math.sin(angle);
        luggage.setMatrixAt(luggage.count, matrix.set(c, 0, s, x - .31, 0, 1, 0, 0, -s, 0, c, z, 0, 0, 0, 1));
        luggage.setColorAt(luggage.count++, new T.Color(random() < .5 ? 0xffffff : 0x67e9e4));
        shadows.setMatrixAt(shadows.count++, matrix.makeScale(1.04, 1, .67).setPosition(x - .31, .004, z));
        x += .59;
      }
      // Keep the same longitudinal gaps while alternating a front rank of
      // greeters and a recessed knot of travellers around the cases.
      const knot = Math.sin(start * .73 + i * 1.37);
      const z = .267 * knot + .086 * (random() - .5);
      const choice = Math.floor(random() * styles.length);
      const wardrobe = choice === previous ? (choice + 2) % styles.length : choice;
      previous = wardrobe;
      const side = styles[wardrobe] === 0 ? 1 : styles[wardrobe] === 4 ? -1 : 0;
      const body = bodies[wardrobe];
      const height = random() < .23 ? .71 + .13 * random() : .909 + .264 * random();
      const width = Math.min(1.03, height * (.9 + .19 * random()));
      people.push({ x, z, side, height, width, body, slot: body.count++, hand: side ? hands.count++ : -1,
        neighbour: i % 2 ? .56 : -.56, delay: 2.2 * knot + i % 3,
        yaw: Math.PI + .48 * (random() - .5), phase: 2 * Math.PI * random(), tempo: 1.81 + 1.14 * random() });
      const shade = .87 + .17 * Math.sin(x * 2.31);
      body.setColorAt(body.count - 1, new T.Color(shade * (1 + knot * .18), shade, shade * (1 - .25 * knot)));
      shadows.setMatrixAt(shadows.count++, matrix.makeScale(1.08 * width, 1, .84 * width).setPosition(x, .004, z));
      x += 1.12 + .36 * random();
    }
  }
  ctx.scene.add(root);

  function pose(t: number) {
    // Watch the locomotive approach from the east, not the moving camera.
    const engine = trainPose(t).position;
    for (const p of people) {
      const distance = engine.x - p.x + p.delay;
      const attention = engine.z < -240 ? 1 - T.MathUtils.smoothstep(Math.abs(distance), 10, 32) : 0;
      const beat = p.phase + p.tempo * t;
      const chat = p.neighbour * (.67 + .33 * Math.sin(.51 * beat)) * (1 - attention);
      const yaw = p.yaw + chat - .5 * attention * Math.tanh(distance / 8) + .072 * Math.sin(.63 * beat);
      const c = p.width * Math.cos(yaw), s = p.width * Math.sin(yaw);
      const lean = .043 * Math.sin(beat), nod = .025 * Math.cos(1.27 * beat);
      matrix.set(c, lean, s, p.x, 0, p.height, 0, 0, -s, nod, c, p.z, 0, 0, 0, 1);
      p.body.setMatrixAt(p.slot, matrix);
      if (p.side) {
        const wave = Math.sin(2.36 * beat + .51 * Math.sin(beat));
        const pause = .5 + .5 * Math.cos(.62 * beat);
        const raised = attention * (.47 + .53 * pause);
        const angle = -2.61 + raised * (2.31 + .39 * wave);
        elbow.makeRotationZ(p.side * angle).setPosition(.223 * p.side, .742, .105);
        hands.setMatrixAt(p.hand, matrix.multiply(elbow));
      }
    }
    for (const body of bodies) body.instanceMatrix.needsUpdate = true;
    hands.instanceMatrix.needsUpdate = true;
  }
  pose(ctx.clock.time);
  function update(t: number) {
    root.visible = ctx.camera.position.distanceTo(root.position) < 220;
    if (root.visible) pose(t);
  }
  return { update, dispose() {
    ctx.scene.remove(root);
    for (const mesh of [...bodies, hands, luggage, shadows]) {
      mesh.dispose();
      mesh.geometry.dispose();
    }
    contact.map?.dispose();
    contact.dispose();
    fabric.dispose();
  } };
}
