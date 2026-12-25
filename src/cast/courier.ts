import * as T from 'three';
import { Model, shadow, type Point } from './model.ts';
import { eyes } from './eyes.ts';
import { dust, fleece, knit, piping, sweep } from './tailor.ts';

const coat = knit(0x0d6757), trim = 0xffbb42, lining = 0xffe3ad, leather = 0x54272a;
const saffron = knit(trim), sherpa = fleece(lining);

function satchel(m: Model) {
  m.curve(0x944028, .025, [.116, .712, .105], [0, .592, .197], [-.134, .477, .168], [-.203, .427, -.012]);
  m.box(0x75331f, [-.216, .407, -.066], .118, .179, .23);
  m.box(0xab5128, [-.273, .448, -.066], .025, .108, .23);
  m.box(0x8b3a21, [-.286, .404, -.066], .015, .084, .045);
  m.ball(trim, [-.296, .404, -.066], .011, .019, .019);
  for (const side of [-1, 1]) {
    const z = -.066 + side * .11;
    m.curve(0xd47c39, .006, [-.274, .493, z], [-.274, .332, z], [-.176, .332, z], [-.176, .48, z]);
    for (let j = 0; j < 4; j++) m.box(trim, [-.287, .41, -.066 + side * (.034 + .021 * j)], .004, .004, .011);
  }
}

function uniform(m: Model) {
  sweep(m, coat, [
    [0, .31, 0, .222, .222], [0, .374, 0, .235, .224], [0, .486, 0, .196, .187, .58],
    [0, .623, 0, .178, .168], [0, .699, 0, .188, .16], [0, .76, 0, .122, .129, .5],
  ], 22);
  m.rod(saffron, [0, .302, 0], [0, .336, 0], .232, .234, 24);
  piping(m, sherpa, [0, .337, 0], .232, .007);
  for (let i = 0; i < 18; i++) {
    const a = i * Math.PI / 9;
    m.ball(trim, [.227 * Math.sin(a), .397, .22 * Math.cos(a)], .012, .022, .012, 6);
  }
  m.rod(leather, [0, .467, 0], [0, .523, 0], .21, .205, 20);
  m.box(trim, [0, .496, .206], .087, .062, .017);
  m.box(leather, [0, .496, .215], .052, .035, .01);
  satchel(m);
  m.rod(coat, [0, .691, 0], [0, .89, -.053], .133, .107, 18);
  piping(m, knit(0xf99220), [0, .78, -.021], .137, .045);
  piping(m, saffron, [0, .741, 0], .155, .049);
  piping(m, knit(0xf48522), [0, .716, 0], .174, .028);
  sweep(m, saffron, [[.096, .55, .181, .042, .019], [.086, .614, .187, .046, .018],
    [.078, .683, .171, .042, .022, .68], [.058, .721, .165, .038, .027, .58]]);
  // The loose end hangs clear of the satchel clasp on the aisle side.
  sweep(m, saffron, [[-.165, .52, -.144, .053, .022], [-.158, .586, -.127, .051, .022],
    [-.172, .688, -.096, .046, .021, .76], [-.138, .749, -.082, .039, .027, .65]]);
  for (const y of [.553, .58]) m.curve(coat, .006, [-.203, y, -.145], [-.164, y, -.156], [-.123, y, -.148]);
  for (let k = -1; k <= 1; k++) m.rod(saffron, [-.165 + k * .028, .521, -.144], [-.17 + k * .031, .486, -.155], .009);
  for (let k = -1; k <= 1; k++) m.box(trim, [.093 + k * .027, .53, .182], .014, .046, .018, .18);
  for (const y of [.58, .601]) m.box(coat, [.085, y, .194], .083, .011, .007, .2);
}

function hat(head: Model) {
  sweep(head, knit(0x158366), [
    [0, 1.028, 0, .207, .207, .54], [0, 1.111, -.005, .183, .176],
    [-.02, 1.189, -.033, .135, .128], [-.071, 1.255, -.069, .091, .079],
    [-.127, 1.274, -.113, .043, .049], [-.187, 1.232, -.159, 0, 0],
  ], 24);
  head.curve(0x0d5b43, .005, [-.201, 1.078, -.016], [-.195, 1.131, -.023],
    [-.162, 1.228, -.052], [-.166, 1.274, -.087]);
  dust(head, 8, t => [-.122 + .101 * t, 1.325 + .009 * Math.sin(Math.PI * t), -.081 + .033 * t], .01);
  head.ball(fleece(trim), [-.184, 1.234, -.161], .065, .069, .064, 14);
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI * 2 / 9;
    head.ball(fleece(trim), [-.184 + .044 * Math.sin(a), 1.234 + .045 * Math.cos(a), -.16], .026, .027, .031, 7);
  }
  // A winged envelope pin sits on the side turned toward the aisle.
  const pin = (x: number, y: number, d: number): Point => [-.819 * d + .574 * x, 1.126 + y, .574 * d + .819 * x];
  head.add(new T.BoxGeometry(.108, .071, .028).rotateY(-.96).translate(...pin(0, 0, .182)), leather);
  head.add(new T.BoxGeometry(.097, .06, .009).rotateY(-.96).translate(...pin(0, 0, .2)), lining);
  for (const side of [-1, 1]) {
    head.rod(0xc55427, pin(0, -.012, .206), pin(.048 * side, .027, .206), .004);
    for (let k = 0; k < 3; k++) {
      head.rod(trim, pin(.051 * side, .021 - .018 * k, .186),
        pin((.105 - .016 * k) * side, .049 - .026 * k, .177), .01, .003, 6);
    }
  }
  head.ball(0xc83227, pin(0, -.009, .207), .011);
  head.rod(saffron, [0, 1.012, 0], [0, 1.079, 0], .222, .214, 28);
  piping(head, sherpa, [0, 1.017, 0], .214, .015);
  piping(head, 0xa95825, [0, 1.069, 0], .212, .009);
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    head.ball(coat, [.218 * Math.sin(a), 1.045, .218 * Math.cos(a)], .008, .015, .008, 6, .28);
  }
}

function face(m: Model, lids: Model, pupils: Model) {
  const hair = 0x462229;
  m.ball(0xc46944, [0, .9, .014], .189, .177, .175, 22);
  m.ball(hair, [0, .913, -.079], .199, .18, .152, 18);
  for (const s of [-1, 1]) {
    m.ball(0xe47851, [.107 * s, .878, .15], .057, .042, .025, 14);
    const x = .076 * s;
    lids.ball(0xffdfb6, [x, 0, .171], .034, .032, .013, 14);
    lids.curve(hair, .004, [x - .034, .004, .173], [x, .031, .178], [x + .033, .006, .173]);
    pupils.ball(0x432523, [x, 0, .178], .025, .028, .012, 14);
    pupils.ball(0x241821, [x, .001, .183], .019, .023, .009, 12);
    pupils.ball(0xfff9f0, [x - .005, .011, .192], .007);
    pupils.ball(0xd18b47, [x + .01, -.012, .191], .004);
    m.curve(hair, .008, [.041 * s, .974, .171], [.083 * s, .982, .155], [.111 * s, .972, .138]);
    m.ball(hair, [.156 * s, .988, .08], .048, .073, .054, 12, -.39 * s);
    m.ball(hair, [.16 * s, .843, -.042], .051, .076, .091, 14, .33 * s);
    sweep(m, 0x582826, [
      [.125 * s, 1.003, .151, .033, .021], [.144 * s, .953, .128, .036, .031],
      [.169 * s, .926, .108, .017, .021], [.184 * s, .941, .103, 0, 0],
    ]);
    for (let i = 0; i < 3; i++) m.ball(0x913926, [(.095 + .013 * i) * s, .882 + .009 * (i % 2), .175 - .001 * i], .004);
    sweep(m, 0xd4744a, [[.15 * s, .882, .041, .053, .038], [.196 * s, .906, .032, .052, .043],
      [.245 * s, .943, .002, .027, .024], [.274 * s, .985, -.024, 0, 0]]);
    m.ball(0xa64d38, [.21 * s, .92, .066], .036, .014, .011, 10, .7 * s);
  }
  m.ball(0xea7756, [0, .891, .189], .033, .029, .033, 14);
  m.curve(0x612021, .007, [-.039, .853, .181], [0, .84, .183], [.039, .853, .181]);
  m.add(new T.TorusGeometry(.022, .005, 6, 16).rotateY(-.9).translate(-.218, .866, .043), trim);
  m.ball(trim, [-.218, .842, .043], .014);
  hat(m);
}

function mittens(m: Model) {
  for (const side of [-1, 1]) {
    const hand: Point = side < 0 ? [-.235, .174, .327] : [.188, .174, .241];
    const elbow: Point = [.213 * side, -.032, .148];
    const along = (t: number): Point => [T.MathUtils.lerp(elbow[0], hand[0], t),
      T.MathUtils.lerp(elbow[1], hand[1], t), T.MathUtils.lerp(elbow[2], hand[2], t)];
    m.ball(coat, [.138 * side, 0, 0], .088, .084, .085, 14);
    m.rod(coat, [.137 * side, 0, 0], elbow, .085, .071, 14);
    m.ball(coat, elbow, .075);
    m.rod(coat, elbow, hand, .069, .055, 14);
    m.rod(trim, along(.473), along(.532), .068, .068, 12);
    m.rod(sherpa, along(.529), along(.681), .07, .067, 14);
    m.ball(knit(0xee8d24), hand, .058, .077, .073, 14);
    m.ball(saffron, [hand[0] + side * .011, hand[1] + .023, hand[2] + .015], .053, .062, .072, 14);
    m.ball(saffron, [hand[0] - side * .025, hand[1] + .016, hand[2] - .091], .04, .052, .032, 12);
    m.curve(0xffde8a, .004, [hand[0] + .033 * side, hand[1] + .059, hand[2] - .026],
      [hand[0] + .063 * side, hand[1] + .016, hand[2] + .007],
      [hand[0] + .048 * side, hand[1] - .015, hand[2] + .037]);
  }
}

export function makeCourier(parent: T.Group, material: T.Material) {
  const body = new Model(), head = new Model(), sleeves = new Model(), lids = new Model(), pupils = new Model();
  uniform(body);
  face(head, lids, pupils);
  mittens(sleeves);
  const courier = new T.Group();
  courier.name = 'Courier';
  parent.add(courier);
  // Pivot at the shoulder line. The grip stays level as the hips shift under it.
  const torso = body.mesh('Courier coat', material, courier, [0, .683, 0]);
  shadow(torso.geometry, [0, .696, .094], [.23, .124, .22], .43);
  shadow(torso.geometry, [-.203, .457, -.062], [.122, .156, .175], .36);
  torso.geometry.translate(0, -.683, 0);
  const messenger = head.mesh('Courier head', material, torso);
  shadow(messenger.geometry, [0, 1, .119], [.266, .139, .161], .5);
  shadow(messenger.geometry, [0, .776, .016], [.2, .122, .212], .38);
  messenger.geometry.translate(0, -.785, 0);
  const arms = sleeves.mesh('Courier sleeves', material, courier, [0, .683, 0]);
  shadow(arms.geometry, [-.17, .179, .33], [.102, .119, .112], .63);
  shadow(arms.geometry, [.128, .179, .277], [.099, .104, .092], .56);
  const glance = eyes('Courier gaze', messenger, material, [0, .144, 0], lids, pupils, .008);
  return { courier, torso, messenger, arms, glance };
}
