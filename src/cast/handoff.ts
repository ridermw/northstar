import * as T from 'three';
import { makeCourier } from './courier.ts';
import { Model, type Point } from './model.ts';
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

function gift(m: Model) {
  m.box(0xe99939, [0, -.017, 0], .312, .201, .312);
  m.box(0xa95122, [0, .074, 0], .315, .014, .315);
  m.box(0xffc65a, [0, .1, 0], .324, .041, .324);
  m.box(gold, [0, -.105, 0], .314, .008, .314);
  m.box(red, [0, 0, 0], .053, .243, .328);
  m.box(red, [0, 0, 0], .328, .246, .053);
  for (const s of [-1, 1]) {
    m.box(0xff7853, [.019 * s, 0, 0], .004, .245, .33);
    m.box(0xff7853, [0, 0, .019 * s], .33, .248, .004);
    sweep(m, 0xe82731, [
      [0, .143, 0, .009, .014, .45], [.064 * s, .199, -.01, .008, .029],
      [.103 * s, .201, 0, .008, .036], [.116 * s, .171, .018, .009, .033, .75],
      [.084 * s, .14, .026, .008, .028, .38], [0, .138, 0, .009, .017, .64],
    ]);
    m.curve(0xff7a47, .003, [0, .148, .019], [.066 * s, .202, .017],
      [.103 * s, .2, .034], [.114 * s, .17, .05], [.081 * s, .141, .053]);
    sweep(m, 0xb41427, [[0, .14, 0, .015, .017], [.055 * s, .14, -.075 * s, .007, .032],
      [.109 * s, .123, -.109 * s, .006, .027]]);
  }
  m.ball(red, [0, .153, .006], .032, .029, .039, 16);
  // Embossed four-point stars between the two lines of ribbon.
  for (const side of [-1, 1]) {
    for (const [x, y, scale] of [[.053, .028, .85], [.121, .026, 1], [.089, -.014, 1.35], [.051, -.065, .74], [.126, -.063, .79]]) {
      if (side > 0 && y > -.05) continue;
      m.ball(0xffd47a, [x * side, y, .157], .005 * scale, .017 * scale, .002, 6);
      m.ball(0xffd47a, [x * side, y, .157], .013 * scale, .004 * scale, .002, 6);
    }
  }
  m.box(0x985027, [.087, .032, .164], .094, .13, .005, -.21);
  m.box(fur, [.085, .035, .169], .094, .13, .007, -.21);
  m.ball(0xb52923, [.082, .018, .175], .027, .027, .006, 16);
  m.ball(0xae5225, [.094, .081, .174], .01, .01, .003);
  m.curve(0xac241b, .004, [0, .144, .017], [.046, .128, .112], [.083, .124, .158], [.094, .081, .178]);
  for (const tilt of [0, Math.PI / 4, Math.PI / 2, -Math.PI / 4]) {
    m.ball(gold, [.082, .018, .182], .003, .018, .002, 6, tilt);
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
  suit.mesh('Santa', material, parent);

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
  glove.ball(knit(0xbe1c2e), [.181, .038, .047], .046, .095, .057, 14, -.47);
  glove.ball(knit(0xac1324), [.132, -.018, .043], .065, .051, .061, 12);
  glove.ball(knit(0xc41e2d), [.026, .021, .158], .095, .049, .051, 16);
  glove.ball(knit(0xb31626), [.035, .063, .182], .084, .049, .035, 16, .15);
  glove.curve(0xed8146, .006, [-.048, .052, .191], [.01, .047, .214], [.077, .055, .209], [.115, .076, .189]);
  glove.curve(0xf99b57, .005, [-.087, -.026, .129], [-.028, -.018, .176], [.053, -.016, .182], [.122, .014, .131]);
  const receiving = glove.mesh('Parcel glove', material, parent);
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
    arms.scale.x = 1 + .13 * loosen;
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
    glance.scale.y = 1 - .91 * squint;
    glance.position.y = .144 + .005 * watch - .006 * squint;
    const blink = ease(57.28, 57.37) - ease(57.4, 57.52) + ease(61.16, 61.25) - ease(61.27, 61.41);
    gaze.scale.y = 1 - .91 * blink;
    gaze.position.set(-.008 * watch, .224 - .011 * read - .005 * blink, .283);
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
