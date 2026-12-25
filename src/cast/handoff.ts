import * as T from 'three';
import { makeCourier } from './courier.ts';
import { Model, shadow, type Point } from './model.ts';
import { portrait } from './portrait.ts';
import { dust, fleece, knit, piping, sweep } from './tailor.ts';

const red = 0xd82328, fur = 0xfff2d4, leather = 0x361e23;
const scarlet = knit(red), ivory = fleece(fur), lining = fleece(0xfff9ef);
export const gold = 0xffc560;

export function compass(m: Model, [x, y, z]: Point, r: number) {
  m.rod(0xa94a20, [x, y, z - .028], [x, y, z], r, r, 16);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, len = r * (i === 0 ? 1.35 : i % 2 ? .68 : 1);
    m.rod(gold, [x, y, z], [x + Math.sin(a) * len, y + Math.cos(a) * len, z + .01], r * .26, 0, 4);
  }
  m.ball(gold, [x, y, z + .01], r * .31);
}

function paper(m: Model, color: number, size: number, bottom: number, top: number) {
  // Rounded corners and a rolled lip are part of the wrapping, not a second
  // larger box. The side wall has extra rings where the lid casts its shadow.
  const rings = [[bottom, size - .006, .61], [bottom + .004, size, .84], [bottom + .009, size, 1],
    [top - .017, size, .98], [top - .005, size, bottom < 0 ? .49 : 1], [top, size - .005, 1.09]];
  const positions: number[] = [], indices: number[] = [], light: number[] = [];
  const n = 16;
  for (const [row, [y, r, shade]] of rings.entries()) {
    for (let j = 0; j < n; j++) {
      const corner = Math.floor(j / 4), angle = (corner + (j % 4) / 3) * Math.PI / 2;
      const x = (corner < 2 ? 1 : -1) * (r - .008) + .008 * Math.sin(angle);
      const z = (corner === 0 || corner === 3 ? 1 : -1) * (r - .008) + .008 * Math.cos(angle);
      positions.push(x, y, z);
      light.push(shade);
      if (row === 0) continue;
      const a = (row - 1) * n + j, b = (row - 1) * n + (j + 1) % n;
      indices.push(a, b, a + n, b, b + n, a + n);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  m.add(g, color, light);
  const face = new T.BoxGeometry(size * 2 - .009, top - bottom, size * 2 - .009, 6, 1, 6);
  face.translate(0, (top + bottom) / 2, 0);
  m.add(face, color);
}

function gift(m: Model) {
  paper(m, 0xd38b38, .156, -.1175, .079);
  paper(m, 0xffc365, .162, .075, .12);
  const satin = 0xb62231;
  // The ribbon follows the step in the lid, with a dark selvedge and a narrow
  // copper thread set in from either side. Its ends tuck under the knot.
  m.box(0x903027, [0, -.02, 0], .062, .197, .314);
  m.box(0x903027, [0, -.02, 0], .314, .197, .062);
  m.box(satin, [0, -.021, 0], .054, .198, .318);
  m.box(satin, [0, -.021, 0], .318, .198, .054);
  m.box(red, [0, .099, 0], .054, .048, .33);
  m.box(red, [0, .099, 0], .33, .051, .054);
  for (const s of [-1, 1]) {
    m.box(0xf1864f, [.019 * s, -.021, 0], .004, .2, .32);
    m.box(0xf1864f, [0, -.021, .019 * s], .32, .2, .004);
    m.box(0xff9958, [.019 * s, .099, 0], .004, .05, .332);
    m.box(0xff9958, [0, .099, .019 * s], .332, .053, .004);
    const h = .211 - .008 * s;
    sweep(m, 0xc91d2b, [
      [0, .144, 0, .014, .02, .53], [.052 * s, h - .014, -.012, .012, .037, 1.13],
      [.103 * s, h, 0, .013, .042, 1.35], [.126 * s, .17, .018, .012, .039, .88],
      [.088 * s, .137, .026, .011, .034, .48], [0, .138, 0, .009, .017, .64],
    ], 10, 4);
    m.curve(0xff885a, .003, [0, .148, .018], [.052 * s, h - .014, .025],
      [.103 * s, h, .042], [.126 * s, .17, .057], [.088 * s, .137, .06]);
    sweep(m, 0xb41427, [[0, .14, 0, .015, .017], [.051 * s, .141, -.066 * s, .007, .031],
      [.108 * s, .127, -.109 * s, .006, .028]]);
  }
  m.ball(0xea3532, [0, .154, .011], .037, .033, .046, 14);
  m.ball(0xfaba5c, [0, .155, .055], .014, .014, .006);
  // Embossed four-point stars between the two lines of ribbon.
  for (const side of [-1, 1]) {
    for (const [x, y, scale] of [[.053, .028, .85], [.121, .026, 1], [.089, -.014, 1.35], [.051, -.065, .74], [.126, -.063, .79]]) {
      if (side > 0 && y > -.05) continue;
      m.ball(0xffd47a, [x * side, y, .157], .004 * scale, .014 * scale, .002, 6);
      m.ball(0xffd47a, [x * side, y, .157], .014 * scale, .004 * scale, .002, 6);
      m.ball(0xffc964, [.157, y, x * side], .002, .014 * scale, .004 * scale, 6);
      m.ball(0xffc964, [.157, y, x * side], .002, .004 * scale, .014 * scale, 6);
    }
  }
  m.box(0x894322, [.088, .023, .163], .102, .138, .004, -.21);
  m.box(0xffdf9e, [.085, .031, .167], .102, .136, .004, -.21);
  m.box(fur, [.085, .031, .17], .091, .126, .003, -.21);
  m.ball(0x8f1725, [.082, .016, .174], .035, .035, .005, 16);
  m.add(new T.TorusGeometry(.03, .005, 5, 16).translate(.082, .016, .18), 0xce352d);
  m.ball(0xae5225, [.094, .081, .174], .011, .011, .004);
  m.curve(0xac241b, .004, [0, .144, .017], [.046, .128, .112], [.083, .124, .163], [.094, .081, .178]);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, r = i === 0 ? .027 : i % 2 ? .014 : .021;
    m.rod(gold, [.082, .016, .18], [.082 + r * Math.sin(a), .016 + r * Math.cos(a), .18], .006, 0, 4);
  }
}

function greatcoat(suit: Model) {
  const copper = 0xc16a30, wine = 0x80152b;
  sweep(suit, scarlet, [
    [0, .468, 0, .453, .453], [0, .573, 0, .443, .443], [0, .741, 0, .414, .414],
    [0, .791, 0, .405, .404, .77], [0, .842, 0, .383, .383, .55], [0, .936, 0, .376, .374, .54],
    [0, .988, 0, .408, .381, .81], [0, 1.034, 0, .413, .388, .97], [0, 1.139, 0, .423, .368, .57],
    [0, 1.211, 0, .413, .347, .62],
    [0, 1.36, 0, .287, .249, .4], [0, 1.43, 0, 0, 0],
  ], 40);
  sweep(suit, ivory, [
    [0, .42, 0, .408, .408, .53], [0, .438, 0, .457, .457, .78], [0, .486, 0, .47, .47],
    [0, .529, 0, .465, .465], [0, .548, 0, .433, .433, .79],
  ], 40, 2);
  suit.rod(0x732531, [0, .42, 0], [0, .432, 0], .41, .42, 32);
  piping(suit, copper, [0, .556, 0], .447, .013);
  piping(suit, gold, [0, .564, 0], .447, .006);
  for (let i = 1; i < 24; i++) {
    const a = i * Math.PI / 12;
    const point = (angle: number, y: number): Point => {
      const r = .451 - (y - .55) * .173;
      return [r * Math.sin(angle), y, r * Math.cos(angle)];
    };
    suit.ball(0xffbc57, point(a, .618), .014, .032, .014, 7);
    for (const s of [-1, 1]) {
      suit.rod(0xe98542, point(a + s * .074, .644), point(a, .6), .008, .005, 5);
      suit.rod(gold, point(a + s * .056, .605), point(a, .587), .006, .004, 5);
    }
  }
  suit.rod(leather, [0, .811, 0], [0, .968, 0], .409, .398, 40);
  for (const [y, r] of [[.826, .41], [.952, .4]]) {
    piping(suit, 0x935039, [0, y, 0], r, .005);
  }
  for (const s of [-1, 1]) {
    suit.curve(wine, .012, [.207 * s, .815, .345], [.237 * s, .711, .345], [.31 * s, .554, .322]);
    suit.curve(0xff7445, .004, [.189 * s, .815, .356], [.219 * s, .711, .357], [.292 * s, .554, .341]);
    suit.curve(gold, .008, [.07 * s, .813, .39], [.069 * s, .654, .427], [.068 * s, .545, .443]);
    suit.ball(copper, [.185 * s, .89, .36], .023);
    suit.ball(gold, [.185 * s, .89, .371], .015);
    suit.add(new T.BoxGeometry(.046, .184, .033).rotateY(s * .758).translate(.279 * s, .893, .296), 0x753726);
    for (const y of [.828, .95]) suit.ball(copper, [.291 * s, y, .309], .01);
  }
  sweep(suit, ivory, [[0, .536, .444, .046, .02], [0, .663, .422, .046, .021], [0, .818, .396, .046, .02]]);
  for (const y of [.609, .693, .777]) suit.ball(copper, [0, y, .454 - (y - .609) * .165], .019);
  suit.box(copper, [0, .886, .406], .234, .128, .039);
  suit.box(gold, [0, .886, .425], .209, .102, .012);
  suit.ball(0x853c21, [0, .886, .427], .104, .104, .033, 22);
  suit.add(new T.TorusGeometry(.09, .013, 8, 32).translate(0, .886, .456), gold);
  suit.rod(0x1d4543, [0, .886, .446], [0, .886, .466], .082, .082, 32);
  compass(suit, [0, .886, .469], .063);
  suit.ball(0xfff6ac, [0, .886, .488], .011);

  // A short storm cape overlaps the sleeve heads, with a shearling roll at the neck.
  sweep(suit, knit(0xaf172a), [
    [0, 1.139, 0, .46, .36, .42], [0, 1.17, 0, .491, .377, .79],
    [0, 1.308, 0, .461, .345], [0, 1.4, 0, .373, .309], [0, 1.461, 0, .237, .229, .6],
  ], 36);
  piping(suit, copper, [0, 1.164, 0], .489, .013, .77);
  piping(suit, 0xffb15a, [0, 1.183, 0], .49, .006, .77);
  piping(suit, ivory, [0, 1.39, 0], .323, .086, .86);
  for (const s of [-1, 1]) {
    dust(suit, 6, t => {
      const a = .78 + .54 * t;
      return [.381 * s * Math.sin(a), 1.448 - .005 * Math.cos(a), .328 * Math.cos(a)];
    }, .013);
    suit.curve(wine, .011, [.347 * s, 1.183, .265], [.341 * s, 1.271, .251], [.271 * s, 1.394, .21]);
    suit.curve(0xff9745, .006, [.336 * s, 1.183, .276], [.33 * s, 1.271, .26], [.263 * s, 1.394, .218]);
    suit.ball(copper, [.302 * s, 1.255, .283], .033);
    suit.ball(gold, [.302 * s, 1.257, .299], .022);
    for (let i = 0; i < 9; i++) {
      const angle = .723 + i * .081;
      suit.ball(0xe68a44, [.484 * s * Math.sin(angle), 1.204, .373 * Math.cos(angle)], .007, .012, .007, 5);
    }
  }
}

function santa(parent: T.Group, material: T.Material) {
  const suit = new Model();
  for (const s of [-1, 1]) {
    const x = s * .184;
    const toe = x + s * .018;
    // A broad, flat welt plants the boots even in the pool of lantern light.
    suit.add(new T.CylinderGeometry(.152, .159, .081, 18)
      .scale(1, 1, 1.48).translate(toe, .039, .078), 0x211721);
    suit.add(new T.CylinderGeometry(.154, .156, .018, 18)
      .scale(1, 1, 1.48).translate(toe, .083, .078), 0x85503b);
    suit.rod(leather, [x, .078, 0], [x, .59, 0], .128, .138);
    suit.ball(0x472b2c, [toe, .112, .077], .15, .101, .225, 16);
    suit.rod(0x734035, [x, .258, 0], [x, .327, 0], .141, .145, 16);
    piping(suit, 0xbd6e39, [x, .318, 0], .143, .005);
    suit.curve(0x88523d, .006, [toe - .124, .119, .2], [toe - .082, .172, .208],
      [toe, .19, .212], [toe + .082, .172, .208], [toe + .124, .119, .2]);
    suit.box(gold, [x, .295, .142], .091, .063, .022);
    suit.box(leather, [x, .295, .154], .059, .035, .009);
    for (let i = -3; i <= 3; i++) {
      const a = i * .36;
      suit.ball(0xc79259, [toe + .154 * Math.sin(a), .084, .078 + .228 * Math.cos(a)], .005, .005, .006, 5);
    }
    suit.rod(ivory, [x, .352, 0], [x, .398, 0], .151, .146, 16);
    dust(suit, 7, t => {
      const a = s * (.81 * t - .28);
      return [toe + .153 * Math.sin(a), .087, .078 + .226 * Math.cos(a)];
    }, .008);
  }
  greatcoat(suit);
  const elbow: Point = [-.474, .626, .059];
  sweep(suit, scarlet, [
    [...elbow, .119, .126, .68], [-.488, .715, .045, .137, .125, .83],
    [-.485, .758, .036, .126, .127, .7], [-.483, .891, .021, .141, .139],
    [-.419, 1.151, .016, .164, .155], [-.367, 1.264, 0, .152, .145, .72],
    [-.302, 1.318, 0, .112, .112, .58],
  ], 18);
  suit.ball(knit(0xb91e2d), elbow, .132);
  sweep(suit, scarlet, [
    [.298, 1.243, 0, .15, .154, .49], [.392, 1.239, .011, .172, .169, .9],
    [.471, 1.2, .037, .153, .154], [.547, 1.146, .067, .13, .133, .77],
  ], 18);
  suit.ball(scarlet, [.535, 1.15, .068], .135);
  const coat = suit.mesh('Santa', material, parent);
  shadow(coat.geometry, [0, 1.361, .313], [.372, .337, .19], .63);
  shadow(coat.geometry, [0, .904, .37], [.177, .158, .074], .36);
  for (const side of [-1, 1]) {
    shadow(coat.geometry, [.392 * side, 1.096, .128], [.136, .291, .148], .49);
    shadow(coat.geometry, [.184 * side, .364, .065], [.254, .18, .297], .44);
  }

  const sleeve = new Model();
  sleeve.rod(scarlet, [0, 0, 0], [0, .195, 0], .12, .091, 16);
  sleeve.rod(0xa31929, [0, .083, 0], [0, .129, 0], .116, .114, 16);
  piping(sleeve, gold, [0, .107, 0], .116, .007);
  sleeve.rod(ivory, [0, .13, 0], [0, .189, 0], .114, .109, 18);
  piping(sleeve, lining, [0, .177, 0], .095, .018);
  sleeve.rod(0x891324, [0, .189, 0], [0, .283, 0], .079, .062, 16);
  const wrist = sleeve.mesh('Receiving sleeve', material, parent, elbow);
  const glove = new Model();
  glove.ball(knit(0x9b1326), [0, -.02, .009], .137, .081, .151, 18);
  glove.ball(knit(0x781927), [.043, -.029, -.071], .105, .086, .119, 14);
  glove.ball(knit(0xbe1c2e), [.186, .038, .047], .046, .095, .057, 14, -.47);
  glove.ball(knit(0xac1324), [.132, -.018, .043], .065, .051, .061, 12);
  glove.ball(knit(0xc41e2d), [.026, .014, .158], .095, .049, .051, 16);
  glove.ball(knit(0xb31626), [.035, .063, .189], .084, .049, .035, 16, .15);
  glove.curve(0xed8146, .005, [-.048, .052, .193], [.01, .047, .219], [.077, .055, .216], [.115, .076, .194]);
  glove.curve(0xf99b57, .005, [-.087, -.026, .129], [-.028, -.018, .176], [.053, -.016, .182], [.122, .014, .131]);
  const receiving = glove.mesh('Parcel glove', material, parent);
  shadow(receiving.geometry, [.035, .055, .087], [.166, .099, .117], .62);
  const arm = new Model();
  sweep(arm, scarlet, [
    [0, 0, 0, .129, .129, .76], [0, .08, .012, .14, .14], [0, .115, .018, .131, .131, .91],
    [0, .142, .021, .121, .124, .68], [0, .175, .028, .129, .128], [0, .203, .033, .119, .119],
    [0, .23, .038, .112, .112, .73], [0, .322, .056, .107, .107, .58],
  ], 16);
  arm.curve(0x8d1723, .006, [0, .042, .138], [0, .126, .153], [0, .236, .153]);
  arm.rod(0xa31929, [0, .211, .037], [0, .275, .049], .121, .116, 16);
  arm.rod(gold, [0, .23, .04], [0, .244, .043], .123, .123, 16);
  arm.rod(lining, [0, .268, .05], [0, .36, .07], .128, .131, 18);
  for (const y of [.274, .35]) piping(arm, ivory, [0, y, y * .18], .113, .023);
  arm.ball(knit(0xa71a27), [0, .459, .082], .105, .147, .076, 14);
  arm.ball(knit(0xb41d2c), [-.084, .425, .114], .05, .088, .051, 10, .45);
  arm.curve(0xf27a50, .004, [.08, .379, .078], [.104, .461, .078], [.074, .559, .082],
    [0, .604, .082], [-.075, .56, .082], [-.099, .492, .082]);
  for (const x of [-.026, 0, .026]) {
    arm.curve(0xcd4141, .004, [x, .401, .013], [.88 * x, .46, .006], [.68 * x, .482, .008]);
  }
  arm.ball(0x772434, [.008, .468, .15], .07, .078, .016, 14, -.24);
  arm.ball(0xd05e34, [.008, .468, .157], .064, .07, .016, 14, -.24);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    arm.box(gold, [.008 + .057 * Math.sin(a), .468 + .063 * Math.cos(a), .165], .006, .019, .005, .27 - a);
  }
  for (const tilt of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    arm.ball(fur, [.008, .468, .173], .005, .041, .005, 6, tilt);
  }
  const waving = arm.mesh('Waving mitten', material, parent, [.55, 1.15, .07]);
  shadow(waving.geometry, [0, .366, .091], [.16, .095, .154], .38);

  return { waving, receiving, wrist, ...portrait(parent, material) };
}

export const walk = { start: -3.15, distance: 2.147, steps: 10, z: 28.209, yaw: 1.21 };

const sinYaw = Math.sin(walk.yaw), cosYaw = Math.cos(walk.yaw);

// In world space the centre of the sole is 36 mm ahead of the ankle.
export function sole(side: number) {
  return { x: .036 * sinYaw + side * .09 * cosYaw, z: walk.z + .036 * cosYaw - side * .09 * sinYaw };
}

export type CourierPose = { x: number; steps: number; feet: { x: number; z: number; lift: number }[] };

export function landing(step: number) {
  if (step <= 0) return 0;
  return step >= walk.steps - 1 ? walk.distance : (step + .5) * walk.distance / walk.steps;
}

export function handoff(parent: T.Group, material: T.Material) {
  const { waving, receiving, wrist, head, gaze, beard } = santa(parent, material);
  const up = new T.Vector3(0, 1, 0), reach = new T.Vector3();
  const forearm = new T.Vector3(0, .459, .082).normalize();
  const { courier, torso, arms, messenger, glance } = makeCourier(parent, material);
  courier.rotation.y = walk.yaw;
  const legs = [-1, 1].map(side => {
    const leg = new Model();
    leg.rod(leather, [0, -.262, 0], [0, 0, 0], .069, .076, 16);
    leg.rod(0x85503b, [0, -.193, 0], [0, -.16, 0], .074, .076, 16);
    leg.rod(0xe28f37, [0, -.161, 0], [0, -.149, 0], .076, .076, 16);
    leg.box(gold, [.073 * side, -.176, .012], .01, .028, .032);
    const shin = leg.mesh('Courier leg', material, courier, [side * .09, .33, 0]);
    const shoe = new Model();
    shoe.ball(leather, [0, .074, .036], .082, .067, .13, 16);
    shoe.add(new T.CylinderGeometry(.082, .083, .035, 18).scale(1, 1, 1.62).translate(0, .017, .036), 0x231624);
    piping(shoe, 0x995332, [0, .037, .036], .079, .006, 1.62);
    shoe.curve(0x935335, .004, [-.071, .065, .094], [0, .083, .162], [.071, .065, .094]);
    const boot = shoe.mesh('Courier boot', material, courier);
    return { shin, boot, side, offset: sole(side) };
  });
  const feet = legs.map(({ offset }) => ({ x: walk.start + offset.x, z: offset.z, lift: 0 }));
  const box = new Model();
  gift(box);
  const parcel = box.mesh('Last parcel', material, parent);
  shadow(parcel.geometry, [0, .121, .005], [.157, .022, .114], .56);
  shadow(parcel.geometry, [0, -.117, 0], [.192, .045, .202], .51);

  return (t: number) => {
    // The demo revisits the court every 90 seconds, settling on the tag at 60.
    const time = t % 90;
    const ease = (a: number, b: number) => T.MathUtils.smoothstep(time, a, b);
    const approach = ease(53, 58);
    const transfer = ease(59, 61);
    const retreat = ease(62, 67);
    const progress = (approach - retreat) * walk.steps;
    const stride = walk.distance / walk.steps;
    const beat = progress * Math.PI;
    courier.position.set(walk.start + stride * progress, -.027 * Math.sin(beat) ** 2, walk.z - 28);
    const drive = ease(53, 53.7) - ease(57.3, 58);
    const back = ease(62, 62.7) - ease(66.3, 67);
    const offer = ease(57.8, 58.78) - ease(59.52, 60.49);
    const pitch = .048 * drive - .072 * back + .079 * offer - .046 * Math.sin(2 * beat);
    torso.rotation.x = pitch;
    const hip = .33 - torso.position.y;
    // Each planted foot stays on its own print until the other one lands.
    // Reversing progress retraces the approach, including after a seek.
    legs.forEach(({ shin, boot, side, offset }, i) => {
      const start = 2 * Math.floor((progress - i) / 2) + i;
      const swing = T.MathUtils.smoothstep(progress, start, start + 1);
      const from = landing(start - 1), to = landing(start + 1);
      const step = from + (to - from) * swing;
      const foot = feet[i];
      foot.x = walk.start + step + offset.x;
      foot.lift = .065 * Math.sin(swing * Math.PI);
      const dx = step - progress * stride;
      boot.position.set(side * .09 + dx * cosYaw, foot.lift - courier.position.y, dx * sinYaw);
      shin.position.set(side * .09, torso.position.y + hip * Math.cos(pitch), hip * Math.sin(pitch));
      reach.subVectors(shin.position, boot.position);
      reach.y -= .068;
      shin.scale.y = reach.length() / .262;
      shin.quaternion.setFromUnitVectors(up, reach.normalize());
    });
    // Loosen the grip sideways first. A straight shoulder swing would drag the
    // nearer thumb through the paper and Santa's fingers on the way down.
    const loosen = ease(59, 59.83) - ease(60.45, 61.62);
    arms.scale.x = 1 + .167 * loosen;
    arms.rotation.x = 1.61 * ease(59.74, 62.3) + .08 * back * Math.sin(beat);
    arms.position.z = -.056 * loosen;
    const watch = ease(54, 58) - ease(61, 64);
    const read = ease(57, 59) - ease(61, 63);
    messenger.position.z = -.052 * (1 - transfer) - .019 * watch;
    messenger.position.y = .827 + .036 * watch - torso.position.y;
    const nod = ease(59.97, 60.39) - ease(60.39, 60.93);
    messenger.rotation.x = -.17 - .22 * watch + .121 * nod + .036 * Math.sin(beat) - .74 * pitch;
    messenger.rotation.y = -.19 + .137 * watch + .055 * Math.sin(2.1 * time);
    messenger.rotation.z = .05 * Math.sin(beat) - .064 * read;
    const squint = ease(55.71, 55.8) - ease(55.84, 55.95) + ease(60.42, 60.52) - ease(60.56, 60.73);
    // The courier checks the grip, then looks up for the answering nod.
    const check = ease(57.87, 58.31) - ease(59.02, 59.42);
    glance(.38 + .35 * watch, .15 + .57 * watch - 1.26 * check, squint);
    const blink = ease(57.28, 57.37) - ease(57.4, 57.52) + ease(61.16, 61.25) - ease(61.27, 61.41);
    const tag = ease(57.38, 58.25) - ease(60.48, 61.16);
    gaze(-.85 * watch + .36 * tag, -.19 * watch - .57 * tag, blink);
    const thanks = ease(60.44, 60.99) - ease(60.99, 61.74);
    head.rotation.y = -.58 * watch + .068 * Math.sin(1.4 * time) + .024 * thanks;
    head.rotation.x = .14 * watch + .212 * read + .061 * Math.sin(transfer * 2 * Math.PI) + .084 * thanks;
    head.rotation.z = .055 * watch - .073 * Math.sin(transfer * Math.PI);
    // The loose ends hang against the mantle instead of following the chin into it.
    beard.rotation.x = -.11 - head.rotation.x * 1.19;
    beard.rotation.y = -.58 * head.rotation.y;
    beard.rotation.z = .21 * transfer * watch + .036 * thanks;
    // Finish greeting the courier, then bring the free hand to his heart.
    // Bend forward before crossing the chest so the cuff clears the cape.
    const lower = ease(56.82, 58.83) - ease(61.5, 63.46);
    const across = ease(57.64, 59.31) - ease(61.09, 62.75);
    const wave = Math.sin(4.8 * time + .54 * Math.sin(time * 1.9));
    waving.position.z = .07 + .108 * across;
    waving.rotation.set(
      T.MathUtils.lerp(.12 + .094 * Math.sin(4.8 * time - 1.1), 1.36 - .09 * thanks, lower),
      T.MathUtils.lerp(.22 * wave, -.31, across),
      T.MathUtils.lerp(-.42 + .4 * wave * (1 - lower), .921 + .037 * thanks, across),
    );
    waving.rotateOnAxis(forearm, 1.54 * across);
    receiving.rotation.z = -.06 * Math.sin(transfer * Math.PI);
    receiving.position.set(-.668 + .066 * transfer, .654 + .096 * ease(57.82, 58.67) + .119 * transfer, .33 + .064 * transfer);
    reach.subVectors(receiving.position, wrist.position);
    wrist.scale.y = reach.length() / .31;
    wrist.quaternion.setFromUnitVectors(up, reach.normalize());
    if (time < 59) parcel.position.set(courier.position.x + .335, .927 + courier.position.y, .33);
    else parcel.position.copy(receiving.position).setY(receiving.position.y + .177);
    return { x: courier.position.x, steps: Math.floor(approach * walk.steps), feet };
  };
}
