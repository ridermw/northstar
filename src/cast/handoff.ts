import * as T from 'three';
import { courierArms, elf } from './crowd.ts';
import { Model, type Point } from './model.ts';

const red = 0xd82328, fur = 0xfff2d4, wool = 0xfff9ef, leather = 0x361e23;
export const gold = 0xffc560;

export function compass(m: Model, [x, y, z]: Point, r: number) {
  m.rod(0xa94a20, [x, y, z - .028], [x, y, z], r, r, 16);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, len = r * (i === 0 ? 1.35 : i % 2 ? .68 : 1);
    m.rod(gold, [x, y, z], [x + Math.sin(a) * len, y + Math.cos(a) * len, z + .01], r * .26, 0, 4);
  }
  m.ball(gold, [x, y, z + .01], r * .31);
}

export function gift(m: Model, [x, y, z]: Point, size: number, paper: number, cord: number) {
  m.box(paper, [x, y, z], size, size * .75, size);
  m.box(cord, [x, y, z], size * .14, size * .77, size * 1.01);
  m.box(cord, [x, y, z], size * 1.01, size * .77, size * .14);
  for (const side of [-1, 1]) {
    const knot: Point = [x, y + size * .39, z];
    m.curve(cord, size * .036, knot, [x + side * size * .27, y + size * .54, z],
      [x + side * size * .22, y + size * .42, z + .035], knot);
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
    suit.box(gold, [x, .295, .142], .091, .063, .022);
    suit.box(leather, [x, .295, .154], .059, .035, .009);
    suit.rod(fur, [x, .352, 0], [x, .398, 0], .151, .146, 16);
  }
  suit.rod(red, [0, .49, 0], [0, 1.26, 0], .44, .327, 24);
  suit.ball(red, [0, 1.12, 0], .414, .332, .348, 20);
  suit.rod(fur, [0, .425, 0], [0, .544, 0], .447, .45, 24);
  suit.rod(gold, [0, .548, 0], [0, .563, 0], .439, .437, 32);
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    suit.ball(0xf2a44f, [.425 * Math.sin(a), .608, .425 * Math.cos(a)], .019, .031, .019, 6);
  }
  suit.rod(leather, [0, .815, 0], [0, .96, 0], .405, .385, 24);
  suit.box(fur, [0, .668, .413], .084, .31, .064);
  for (const y of [.609, .693, .777]) suit.ball(gold, [0, y, .446], .021);
  for (const s of [-1, 1]) {
    suit.curve(gold, .009, [.066 * s, .813, .397], [.066 * s, .654, .418], [.065 * s, .545, .431]);
    suit.ball(gold, [.18 * s, .89, .352], .015);
  }
  suit.box(gold, [0, .886, .4], .208, .143, .037);
  suit.box(leather, [0, .886, .42], .154, .097, .023);
  compass(suit, [0, .886, .455], .056);
  suit.rod(red, [-.294, 1.266, 0], [-.56, .951, .14], .16, .129, 14);
  suit.ball(red, [-.529, .977, .14], .147);
  suit.rod(red, [-.53, .96, .14], [-.621, .799, .287], .123, .112);
  suit.rod(fur, [-.6, .846, .245], [-.637, .795, .29], .143, .133, 12);
  suit.rod(red, [.291, 1.25, 0], [.546, 1.146, .067], .163, .135, 14);
  suit.ball(red, [.535, 1.15, .068], .135);
  suit.mesh('Santa', material, parent);

  const glove = new Model();
  glove.ball(0xac1727, [0, 0, 0], .119, .078, .127);
  glove.ball(0xac1727, [.088, .047, .026], .052, .062, .049);
  const receiving = glove.mesh('Parcel glove', material, parent);
  const arm = new Model();
  arm.rod(red, [0, 0, 0], [0, .332, .06], .129, .098, 14);
  arm.rod(wool, [0, .268, .05], [0, .36, .07], .128, .131, 14);
  arm.ball(0xa71a27, [0, .459, .082], .105, .147, .076, 14);
  arm.ball(0xb41d2c, [-.084, .425, .114], .05, .088, .051, 10, .45);
  arm.box(0xe16744, [0, .456, .154], .092, .081, .014, .19);
  for (const x of [-.036, 0, .036]) arm.box(gold, [x, .482 + x * .19, .164], .007, .029, .006, .31);
  const waving = arm.mesh('Waving mitten', material, parent, [.55, 1.15, .07]);

  const face = new Model();
  face.ball(fur, [0, .168, -.065], .289, .289, .244, 16);
  face.ball(0xffbd8c, [0, .208, .05], .263, .272, .242, 20);
  for (const s of [-1, 1]) {
    face.ball(0xff846a, [.159 * s, .162, .218], .076, .062, .049);
    face.ball(0x30191b, [.096 * s, .224, .277], .032, .038, .022);
    face.ball(wool, [.096 * s - .008, .238, .297], .011);
    face.curve(0xffeabe, .016, [.046 * s, .286, .28], [.097 * s, .302, .265], [.149 * s, .289, .237]);
    face.add(new T.TorusGeometry(.073, .008, 6, 24).translate(.096 * s, .201, .306), gold);
    face.rod(gold, [.167 * s, .212, .306], [.257 * s, .216, .03], .008);
    face.ball(fur, [.202 * s, .031, .126], .103, .185, .13, 14, -.36 * s);
    face.ball(fur, [.094 * s, -.087, .231], .143, .226, .139, 16, .16 * s);
    face.ball(wool, [.102 * s, .096, .319], .12, .049, .064, 14, -.17 * s);
    face.curve(wool, .027, [.113 * s, .098, .332], [.189 * s, .088, .305], [.231 * s, .13, .256]);
    for (let i = 0; i < 3; i++) {
      const x = (.047 + i * .066) * s;
      face.ball(wool, [x, -.116 + i * .043, .314 - .023 * i], .057, .151, .053, 12, -.23 * s);
      face.rod(wool, [x, -.15 + .04 * i, .318 - i * .02], [x - .028 * s, -.339 + .055 * i, .292], .052, .009);
    }
  }
  face.rod(gold, [-.029, .216, .306], [.029, .216, .306], .008);
  face.ball(0xff8268, [0, .165, .298], .068, .056, .064);
  face.curve(0x8c2e2e, .017, [-.065, .061, .364], [0, .031, .378], [.065, .061, .364]);
  face.rod(red, [0, .39, 0], [.059, .624, -.01], .29, .154, 18);
  face.ball(red, [.094, .581, -.01], .168, .134, .152, 16);
  face.rod(red, [.09, .604, 0], [.369, .447, .032], .123, .029, 14);
  face.ball(wool, [.387, .407, .039], .093, .104, .096, 14);
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    face.ball(wool, [.254 * Math.sin(a), .398 - .016 * Math.sin(a), .25 * Math.cos(a)], .076, .062, .077, 8);
  }
  const head = face.mesh('Santa head', material, parent, [0, 1.458, .025]);
  return { waving, receiving, head };
}

export function handoff(parent: T.Group, material: T.Material) {
  const { waving, receiving, head } = santa(parent, material);
  const courier = new T.Mesh(elf(1, 0, true), material);
  courier.name = 'Courier';
  courier.rotation.y = 1.21;
  parent.add(courier);
  const arms = new T.Mesh(courierArms(), material);
  arms.name = 'Courier sleeves';
  arms.position.y = .683;
  courier.add(arms);
  const legs = [-1, 1].map(s => {
    const leg = new Model();
    leg.rod(leather, [0, -.262, 0], [0, 0, 0], .069, .076);
    leg.ball(leather, [0, -.262, .036], .082, .068, .13);
    return leg.mesh('Courier boot', material, courier, [s * .09, .33, 0]);
  });
  const box = new Model();
  gift(box, [0, 0, 0], .316, 0xffc256, red);
  box.box(fur, [.085, .035, .165], .088, .124, .01, -.16);
  const parcel = box.mesh('Last parcel', material, parent);

  return (t: number) => {
    // The demo revisits the court every 90 seconds, settling on the tag at 60.
    const time = t % 90;
    const ease = (a: number, b: number) => T.MathUtils.smoothstep(time, a, b);
    const approach = ease(53, 58);
    const transfer = ease(59, 61);
    const retreat = ease(62, 67);
    const step = Math.sin((approach - retreat) * 8 * Math.PI);
    courier.position.set(-3.15 + 2.147 * (approach - retreat), -.006 * step ** 2, .209);
    arms.rotation.x = 1.53 * ease(60, 62.3);
    legs[0].rotation.x = .47 * step;
    legs[1].rotation.x = -.47 * step;
    head.rotation.y = -.54 * (ease(54, 58) - ease(61, 64)) + .07 * Math.sin(1.4 * t);
    head.rotation.x = .24 * (ease(57, 59) - ease(61, 63));
    waving.rotation.z = -.42 + .39 * Math.sin(4.8 * t);
    receiving.position.set(-.668 + .066 * transfer, .75 + .119 * transfer, .33 + .064 * transfer);
    if (time < 59) parcel.position.set(courier.position.x + .335, .927 + courier.position.y, .33);
    else parcel.position.copy(receiving.position).setY(receiving.position.y + .177);
    return courier.position.x;
  };
}
