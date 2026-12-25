import * as T from 'three';
import { compass, gold } from './handoff.ts';
import { Model, type Point } from './model.ts';
import { sweep } from './tailor.ts';
import { winterBreath } from './breath.ts';

const lacquer = 0xc0212d, velvet = 0x781326, bridle = 0x492328, ivory = 0xffd9a1;
const scarlet = 0xf33227, shearling = 0xffedc9;
export const deerX = [6.1, 8.64, 11.18, 13.72];
export const hitchLane = .748;

export function hoofCenter(x: number, z: number, side: number, end: number) {
  return { x: x + end * (.401 + .079 * side), z: z + side * .15 };
}

// A single stitched surface per cushion. The two diagonal seams meet at
// recessed brass buttons, with the velvet puffed up between the stitches.
function quilt(m: Model, rows: number, color: number, point: (u: number, v: number, rise: number) => Point) {
  const positions: number[] = [], indices: number[] = [];
  const width = 18, height = rows * 6;
  for (let j = 0; j <= height; j++) for (let i = 0; i <= width; i++) {
    const u = i / width - .5, v = j / height - .5;
    const a = Math.sin((i + j) * Math.PI / 6), b = Math.sin((i - j) * Math.PI / 6);
    const edge = Math.min(1, i, j, width - i, height - j);
    const depth = edge * (.023 + .052 * Math.sqrt(Math.abs(a * b)));
    positions.push(...point(u, v, depth));
    const k = j * (width + 1) + i;
    if (i < width && j < height) indices.push(k, k + 1, k + width + 1, k + 1, k + width + 2, k + width + 1);
    if (edge && (i + j) % 6 === 0 && (i - j) % 6 === 0) {
      m.ball(gold, point(u, v, .032), .027, .027, .027, 5);
    }
  }
  const padding = new T.BufferGeometry();
  padding.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  padding.setIndex(indices);
  padding.computeVertexNormals();
  m.add(padding, color);
  for (const direction of [-1, 1]) {
    for (let line = 1 - rows; line < 3; line++) {
      const stitch = (t: number) => point((line + t) / 3 - .5, direction * (t / rows - .5), .025);
      m.rod(velvet, stitch(Math.max(0, -line)), stitch(Math.min(3 - line, rows)), .008, .008, 4, true);
    }
  }
}

function sleigh(m: Model) {
  m.box(velvet, [2.98, .516, 0], 2.66, .223, 1.41);
  m.box(lacquer, [1.818, 1.03, 0], .169, 1.22, 1.46, .23);
  m.box(lacquer, [4.226, .836, 0], .146, .835, 1.46, -.185);
  m.box(velvet, [3.36, .857, 0], .786, .481, 1.42);
  m.box(velvet, [2.971, 1.292, 0], .192, .931, 1.39, .154);
  quilt(m, 2, 0xef3641, (u, v, rise) => [3.39 + .717 * v, 1.094 + rise * 1.39, 1.327 * u]);
  quilt(m, 2, 0xdc2036, (u, v, rise) => [3.051 + .099 * v + rise, 1.417 - .624 * v, 1.311 * u]);
  quilt(m, 3, 0xc61a31, (u, v, rise) => [1.719 - .223 * v - rise, 1.081 + .953 * v, 1.349 * u]);
  for (const s of [-1, 1]) {
    const z = .652 * s;
    m.rod(gold, [1.827, .584, z], [1.597, 1.589, z], .032);
    m.rod(lacquer, [3.147, 1.084, z], [3.002, 1.747, z], .067, .072);
    m.rod(gold, [3.16, 1.084, z], [3.023, 1.745, z], .047);
  }
  m.rod(lacquer, [2.938, 1.719, -.685], [2.938, 1.719, .685], .102, .102, 12);
  m.rod(gold, [3.024, 1.766, -.68], [3.024, 1.766, .68], .031);
  m.rod(lacquer, [3.722, 1.086, -.66], [3.722, 1.086, .66], .097, .097, 10);
  m.rod(gold, [3.788, 1.149, -.661], [3.788, 1.149, .661], .023);
  m.rod(gold, [1.677, 1.622, -.77], [1.677, 1.622, .77], .086, .086, 12);
  m.rod(gold, [4.3, 1.238, -.77], [4.3, 1.238, .77], .077, .077, 12);
  // Cinched mail sack behind the driver. The wrapped presents stay under the fir.
  m.ball(0x99603c, [2.325, 1.104, 0], .582, .678, .622, 16);
  m.rod(0xb37647, [2.325, 1.641, 0], [2.238, 1.997, 0], .101, .226);
  m.ball(scarlet, [2.286, 1.76, 0], .18, .061, .183);
  m.ball(0x613223, [2.234, 1.998, 0], .189, .061, .189, 9, .248);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    m.ball(0xbd804b, [2.232 + .203 * Math.sin(a), 1.988 + .051 * Math.sin(a), .203 * Math.cos(a)], .092, .063, .093, 6);
    m.curve(0xca8b4e, .013, [2.325 + .565 * Math.sin(a), 1.27, .603 * Math.cos(a)],
      [2.325 + .451 * Math.sin(a), 1.536, .484 * Math.cos(a)], [2.286 + .13 * Math.sin(a), 1.755, .138 * Math.cos(a)]);
  }
  for (const s of [-1, 1]) {
    m.curve(scarlet, .028, [2.29, 1.76, .17], [2.29 + .191 * s, 1.828, .172],
      [2.29 + .212 * s, 1.731, .215], [2.29, 1.76, .17]);
    m.curve(lacquer, .029, [2.29, 1.76, .17], [2.29 + .092 * s, 1.688, .32], [2.29 + .142 * s, 1.555, .462]);
  }
  m.ball(gold, [2.29, 1.76, .2], .054, .054, .048, 6);

  for (const s of [-1, 1]) {
    const z = s * .737;
    const path = new T.Shape();
    path.moveTo(1.68, 1.625);
    path.bezierCurveTo(2.706, 1.649, 3.285, .531, 4.296, 1.244);
    path.lineTo(4.15, .47);
    path.lineTo(1.914, .47);
    path.closePath();
    const wall = new T.ExtrudeGeometry(path, { depth: .08, bevelEnabled: false });
    // Extruded panels are unindexed, unlike the turned pieces in the same batch.
    wall.setIndex(Array.from({length: wall.attributes.position.count}, (_, i) => i));
    m.add(wall.translate(0, 0, z - .04), lacquer);
    m.curve(gold, .081, [1.68, 1.625, z], [2.178, 1.536, z], [3.17, 1.112, z], [3.757, 1.032, z], [4.306, 1.245, z]);
    const trim = z + .046 * s;
    m.curve(0xffe294, .023, [1.68, 1.674, trim], [2.178, 1.585, trim], [3.17, 1.161, trim], [3.757, 1.081, trim], [4.306, 1.294, trim]);
    m.curve(velvet, .039, [1.72, 1.497, trim], [2.178, 1.407, trim], [3.17, .983, trim], [3.757, .903, trim], [4.282, 1.116, trim]);
    m.curve(gold, .018, [2.757, .899, trim], [3.521, .719, trim], [3.973, .808, trim], [4.008, .728, trim], [3.912, .707, trim]);
    m.curve(gold, .018, [2.353, 1.024, trim], [2.055, 1.222, trim], [1.958, 1.16, trim], [2.05, 1.087, trim]);
    m.ball(gold, [1.677, 1.622, z], .123, .123, .123, 10);
    m.ball(gold, [4.305, 1.247, z], .106, .106, .106, 10);
    m.ball(scarlet, [1.677, 1.622, z + .099 * s], .071, .071, .038, 8);
    m.ball(scarlet, [4.305, 1.247, z + .088 * s], .059, .059, .036, 8);
    m.rod(gold, [1.687, 1.614, trim], [1.911, .47, trim], .032);
    m.rod(gold, [4.304, 1.245, trim], [4.15, .47, trim], .032);
    m.rod(gold, [1.647, .438, z], [4.29, .438, z], .048);
    for (const x of [1.955, 2.937, 3.921]) {
      m.rod(gold, [x - .179, .08, z], [x, .457, z], .053);
      m.rod(gold, [x + .179, .08, z], [x, .457, z], .053);
    }
    m.curve(gold, .059, [1.207, .18, z], [1.571, .07, z], [2.997, .06, z], [4.311, .074, z],
      [4.722, .263, z], [4.792, .57, z], [4.582, .72, z], [4.46, .609, z], [4.542, .521, z]);
    m.box(0xa95525, [2.96, .024, z], 2.713, .048, .107);
    m.ball(gold, [1.207, .18, z], .077);
    m.curve(gold, .033, [1.207, .18, z], [1.389, .325, z], [1.747, .437, z]);
    for (let i = 0; i < 9; i++) m.ball(gold, [2.016 + .246 * i, .584, z * 1.066], .03, .03, .03, 5);
    m.add(new T.TorusGeometry(.209, .019, 5, 20).translate(2.552, .956, z + .075 * s), gold);
    compass(m, [2.552, .956, z + .082 * s], .207);
  }
}

// A low brow tine sweeps over the nose, while the taller beam bends back
// before forking. Stagger the two crowns so they read in a side view.
function antler(head: Model, index: number, side: number) {
  // Keep the inside of the wheel pair's rack clear as they look back at once.
  const inner = (index === 0 && side === 1) || (index === 4 && side === -1);
  const span = .369 + .072 * Math.cos(index * 1.71) - (inner ? .083 : 0);
  const height = .864 + .112 * Math.sin(index * 2.2) + side * .035;
  const rake = -.43 + .072 * side + .091 * Math.cos(index * 2.64);
  const root: Point = [-.053, .215, .091 * side];
  const burr: Point = [-.093, .353, .181 * side];
  const bend: Point = [rake * .62, height * .553, span * .84 * side];
  const elbow: Point = [rake, height * .763, span * side];
  const crown: Point = [rake + .11, height, span * 1.119 * side];
  const brow: Point = [.129, .423, .218 * side];
  const wood = 0x995539, honey = 0xd69554, bone = 0xffcd88;
  head.ball(wood, root, .078, .058, .064, 7);
  sweep(head, honey, [
    [...root, .061, .052, .38], [...burr, .052, .048, .61], [...bend, .048, .04, .78],
    [...elbow, .046, .038], [...crown, .039, .03, 1.31],
    [rake + .273, height + .09, span * .978 * side, .019, .018, 1.48],
    [rake + .36, height + .158, span * .887 * side, 0, 0, 1.64],
  ], 7, 3);
  const branching = index % 3 !== 1 || side === 1;
  if (branching) {
    sweep(head, bone, [[...crown, .032, .03, .66], [rake + .09, height + .094, span * 1.18 * side, .022, .02],
      [rake + .137, height + .196, span * 1.178 * side, 0, 0]], 6);
  }
  const back = index % 2 || inner ? .146 : .213;
  sweep(head, bone, [[...elbow, .039, .031, .58], [rake - back * .81, height * .846, span * 1.15 * side, .024, .018],
    [rake - back, height * .986, span * 1.19 * side, 0, 0]], 6);
  head.rod(honey, bend, [rake * .49, height * .814, span * .742 * side], .031, .006, 6);
  sweep(head, honey, [[...burr, .038, .033, .69], [...brow, .029, .028], [.249, .469, .186 * side, .023, .019, 1.24],
    [.319, .601, .164 * side, 0, 0, 1.51]], 6);
  head.rod(bone, brow, [.112, .569, .267 * side], .023, .004, 5);
}

function deer(m: Model, x: number, z: number, index: number, parent: T.Group, material: T.Material) {
  const coat = [0x9e512c, 0xbf7949, 0x88462e, 0xad663b, 0x804531, 0x9a5732, 0xc58250, 0x935033][index];
  const chest: Point = [x + .367, .998, z];
  m.ball(coat, [x, .959, z], .699, .323, .277, 16);
  sweep(m, shearling, [[x - .545, 1.084, z, .066, .084, .72], [x - .655, 1.122, z, .087, .079],
    [x - .767, 1.193, z, 0, 0]], 8);
  m.rod(coat, chest, [x + .668, 1.547, z], .262, .163, 10, true);
  m.ball(ivory, [x + .55, 1.063, z], .224, .37, .239, 10, -.38);
  m.ball(shearling, [x + .625, 1.033, z], .167, .329, .194, 8, -.26);
  m.rod(scarlet, [x + .482, 1.202, z], [x + .553, 1.327, z], .267, .229, 12);
  m.rod(gold, [x + .54, 1.307, z], [x + .551, 1.328, z], .239, .235, 12, true);
  m.ball(gold, [x + .777, 1.098, z], .091, .099, .091, 8);
  m.rod(bridle, [x + .777, 1.085, z], [x + .777, 1.106, z], .093, .093, 8, true);
  m.ball(bridle, [x + .777, .998, z], .025, .025, .025, 5);
  m.add(new T.TorusGeometry(.318, .045, 5, 14).rotateY(Math.PI / 2)
    .scale(1, 1.022, .86).translate(x + .102, .963, z), lacquer);

  for (const side of [-1, 1]) {
    m.ball(gold, [x + .106, .948, z + side * .298], .069, .069, .044, 7);
    const join: Point = [x + .369, 1.082, z + side * .257];
    m.rod(bridle, [x + .11, .95, z + side * .283], join, .035, .035, 5, true);
    m.rod(bridle, join, [x + .47, 1.252, z + side * .233], .035, .035, 5, true);
    m.ball(gold, [x + .525, 1.252, z + side * .247], .055, .063, .045, 6);
    m.ball(0x9d1e2a, [x + .525, 1.252, z + side * .283], .027, .032, .016, 6);
    m.rod(ivory, [x + .58, 1.151, z + side * .205], [x + .534, .866, z + side * .22], .074, .009, 5);
    for (let j = 0; j < 3; j++) {
      m.ball(ivory, [x - .184 - j * .117, 1.058 + (j % 2) * .052, z + side * (.246 - .023 * j)], .039, .021, .013, 5);
    }
    for (const end of [-1, 1]) {
      const h = x + end * .401;
      const { x: toe, z: k } = hoofCenter(x, z, side, end);
      const knee: Point = [h - .075, .468, k];
      const foot: Point = [toe, .11, k];
      m.ball(coat, [h, .842, k], .178, .287, .132, 7);
      m.rod(coat, [h, .877, k], knee, .131, .059, 7, true);
      m.ball(coat, knee, .071, .071, .071, 5);
      m.rod(coat, knee, foot, .06, .047, 6, true);
      m.rod(ivory, [foot[0], .122, k], [foot[0] + (knee[0] - foot[0]) * .224, .19, k], .054, .055, 6, true);
      m.rod(bridle, [foot[0], 0, k], [foot[0], .133, k], .089, .057, 6);
    }
  }

  const head = new Model();
  head.ball(coat, [.016, .068, 0], .235, .222, .194, 15, -.32);
  head.ball(ivory, [.224, -.046, 0], .183, .128, .157, 12, -.39);
  head.ball(coat, [.191, .059, 0], .199, .096, .124, 8, -.52);
  head.ball(0x30202a, [.361, -.034, 0], .079, .069, .135, 8, -.37);
  head.ball(0x8b6660, [.388, .007, 0], .033, .019, .067, 5, -.42);
  for (let i = -1; i <= 1; i++) {
    sweep(head, coat, [[.01, .219, i * .045, .069, .047, .63], [.081, .259, i * .049, .058, .039, 1.2],
      [.15 + i * .022, .245, i * .059, 0, 0, 1.4]], 6, 2);
  }
  head.add(new T.TorusGeometry(.149, .021, 5, 12).rotateY(Math.PI / 2)
    .rotateZ(-.36).translate(.21, .003, 0), lacquer);
  for (const s of [-1, 1]) {
    head.ball(ivory, [.088, .158, s * .151], .076, .034, .028, 6, .29);
    head.ball(0x54252a, [.098, .111, s * .178], .049, .059, .026, 9);
    head.ball(0x201424, [.104, .116, s * .188], .039, .045, .021, 9);
    head.ball(0xfff3d6, [.112, .132, s * .203], .016, .016, .012, 5);
    head.ball(0x170f19, [.395, -.028, s * .109], .023, .023, .017, 5);
    head.curve(0x743727, .006, [.228, -.095, s * .144], [.31, -.115, s * .129], [.371, -.108, s * .085]);
    head.ball(gold, [.209, 0, s * .16], .042, .042, .026, 6);
    head.rod(bridle, [-.116, .136, s * .171], [.211, -.005, s * .157], .018, .018, 5, true);
    antler(head, index, s);
  }
  return head.mesh(`Reindeer ${index}`, material, parent, [x + .651, 1.483, z]);
}

// Flat leather with a lighter cut edge. Both ends terminate at the harness
// studs; the slack hangs clear of the flanks and the curled runners.
function trace(m: Model, side: number, pair: number, outside: boolean) {
  const offset = outside ? side : -side;
  const z = hitchLane * side + .31 * offset;
  const from = pair ? deerX[pair - 1] + .106 : 4.301;
  const to = deerX[pair] + .106;
  const sag = .117 * (to - from) + .033 * Math.sin(pair * 1.68 + offset);
  const startZ = pair ? z : .739 * side;
  function point(t: number, rise = 0, out = 0): Point {
    const bow = 4 * t * (1 - t);
    const lane = T.MathUtils.lerp(startZ, z, 1 - (1 - t) ** 3);
    return [T.MathUtils.lerp(from, to, t), .948 - sag * bow + rise, lane + offset * (.047 * bow + out)];
  }
  const width = outside ? .037 : .029;
  sweep(m, bridle, [0, .2, .4, .6, .8, 1].map(t => [...point(t), width, .016]), 8);
  if (!pair && outside) {
    m.ball(gold, point(0), .077, .077, .053, 10);
    m.add(new T.TorusGeometry(.062, .013, 6, 12).translate(...point(0, 0, .038)), 0xc07533);
  }
  if (!outside) return;
  m.curve(0xb76835, .007, ...[0, .2, .4, .6, .8, 1].map(t => point(t, .026, .01)));
  // An adjustment strap passes through a brass keeper near the breast band.
  const cinch = .827;
  const tilt = Math.atan(4 * sag * (2 * cinch - 1) / (to - from));
  m.box(0x823f28, point(cinch, 0, .017), .228, .066, .018, tilt);
  m.box(gold, point(cinch, 0, .025), .091, .094, .019, tilt);
  m.box(bridle, point(cinch, 0, .036), .065, .062, .009, tilt);
  m.box(gold, point(cinch, 0, .044), .016, .069, .009, tilt);
  for (const t of [.789, .862]) m.ball(gold, point(t, 0, .029), .013, .013, .009, 6);
}

function listeningEars(parent: T.Group, material: T.Material) {
  const pinna = new Model();
  sweep(pinna, 0x9b5938, [[0, 0, 0, .041, .045, .53], [0, .097, 0, .079, .047],
    [.014, .176, 0, .066, .038], [.061, .278, .011, 0, 0]], 8);
  for (const side of [-1, 1]) {
    pinna.ball(0xe79d74, [.011, .139, .038 * side], .048, .085, .018, 8, -.142);
    pinna.ball(0xf5cf9d, [.014, .092, .047 * side], .026, .051, .013, 6, -.17);
  }
  const ears = new T.InstancedMesh(pinna.geometry(), material, deerX.length * 4);
  ears.name = 'Listening ears';
  ears.boundingSphere = new T.Sphere(new T.Vector3(10, 1.65, 0), 6);
  ears.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(ears);
  const rotation = new T.Euler(), local = new T.Matrix4(), world = new T.Matrix4();
  function pose(head: T.Mesh, i: number, time: number, cue: number, alert: number) {
    head.updateMatrix();
    for (let ear = 0; ear < 2; ear++) {
      const side = ear ? 1 : -1;
      const sound = cue - .17 * ear;
      const perk = T.MathUtils.smoothstep(sound, 59.41, 59.73) - T.MathUtils.smoothstep(sound, 60.1, 60.93);
      const flick = Math.max(0, Math.sin(time * 1.59 + i * 1.99 + side * 2.11)) ** 46;
      rotation.set(side * (.65 - .23 * alert + .27 * flick), side * (.17 + .27 * perk),
        .94 - .49 * perk - .23 * alert + .36 * flick + .086 * Math.sin(time * 2.13 + i));
      local.makeRotationFromEuler(rotation).setPosition(-.112, .144, side * .127);
      ears.setMatrixAt(i * 2 + ear, world.multiplyMatrices(head.matrix, local));
    }
  }
  return { pose, ears };
}

export function team(parent: T.Group, material: T.Material, camera: T.PerspectiveCamera) {
  const m = new Model();
  sleigh(m);
  const heads: T.Mesh[] = [];
  for (const s of [-1, 1]) {
    for (const [pair, x] of deerX.entries()) {
      heads.push(deer(m, x, hitchLane * s, heads.length, parent, material));
      trace(m, s, pair, true);
      trace(m, s, pair, false);
    }
  }
  m.mesh('Bentwood sleigh and traces', material, parent);
  const { pose, ears } = listeningEars(parent, material);
  const breath = winterBreath(parent, camera, heads);
  function update(seconds: number) {
    const t = seconds % 90;
    heads.forEach((head, i) => {
      const sniff = Math.max(0, Math.sin(t * (.63 + .027 * i) + 3.8 * i)) ** 6;
      const cue = t - (i % 4) * .31 - (i >= 4 ? .38 : 0);
      const alert = T.MathUtils.smoothstep(cue, 60.7, 61.6) - T.MathUtils.smoothstep(cue, 65, 68);
      // The wheel pair hears the courier leave. Stagger the turn so the
      // nearer rack opens in silhouette as the camera clears the seat.
      const look = T.MathUtils.smoothstep(cue, 63.25, 65.1) - T.MathUtils.smoothstep(cue, 66.18, 67.95);
      const glance = i === 4 ? .82 : i === 5 ? .28 : i === 0 ? -.33 : 0;
      const listen = T.MathUtils.smoothstep(cue, 59.66, 60.27) - T.MathUtils.smoothstep(cue, 60.5, 61.85);
      head.position.y = 1.483 + .016 * Math.sin(t * 2.25 + i * 1.73) + .031 * alert;
      head.rotation.x = .036 * Math.sin(t * 1.27 + i * 2.16) + .13 * glance * look;
      head.rotation.z = .085 * Math.sin(t * 1.8 + i * 1.61) - .075 - .24 * sniff * (1 - alert) + .17 * alert + .18 * glance * look;
      head.rotation.y = .159 * Math.sin(t * (1.11 + .038 * i) + i * 3.4) + (i >= 4 ? -.12 : .12) * (alert + listen) - glance * look;
      pose(head, i, t, cue, alert);
    });
    ears.instanceMatrix.needsUpdate = true;
    breath.update(t);
  }
  return { update, dispose: breath.dispose };
}
