import * as T from 'three';
import { Model, shadow, type Point } from './model.ts';
import { eyes } from './eyes.ts';
import { dust, fleece, knit, sweep } from './tailor.ts';

const cream = 0xffefd7, silver = 0xdacce0, copper = 0xce7438, brass = 0xffc85c;

function whiskers(face: Model, locks: Model) {
  locks.ball(0xd4bfaf, [0, -.02, .148], .257, .169, .206, 22);
  sweep(locks, 0xe4d0bf, [
    [0, .058, .209, .208, .094, .62], [0, -.044, .236, .24, .124, .81],
    [0, -.147, .259, .185, .118], [0, -.231, .269, .112, .091], [0, -.274, .281, 0, 0],
  ], 20);
  sweep(locks, 0xfff3df, [
    [0, -.001, .323, .035, .035, .56], [0, -.071, .366, .065, .039, .89],
    [-.017, -.152, .372, .035, .03], [.015, -.214, .36, 0, 0],
  ], 12);
  face.ball(0x692129, [0, .056, .357], .095, .051, .024, 16);
  face.ball(0xe76156, [0, .023, .374], .044, .012, .006, 12);
  for (const s of [-1, 1]) {
    // Three overlapping layers frame the mouth. The ends turn away from the
    // centreline, leaving a notch of red coat visible between the two tails.
    sweep(locks, 0xe8d9c9, [
      [.205 * s, .19, .103, .066, .096, .53], [.231 * s, .075, .133, .078, .115],
      [.214 * s, -.049, .196, .083, .099], [.227 * s, -.112, .221, .043, .048], [.285 * s, -.129, .242, 0, 0],
    ]);
    sweep(locks, cream, [
      [.144 * s, .086, .218, .085, .086, .44], [.14 * s, -.046, .234, .128, .129, .77],
      [.115 * s, -.18, .252, .121, .119], [.104 * s, -.274, .276, .088, .094],
      [.132 * s, -.336, .316, .044, .049], [.201 * s, -.312, .355, 0, 0],
    ], 14);
    sweep(locks, 0xfff6e4, [
      [.067 * s, .012, .315, .037, .043, .48], [.09 * s, -.076, .351, .063, .052],
      [.071 * s, -.181, .359, .059, .039], [.081 * s, -.264, .357, .031, .03], [.131 * s, -.294, .367, 0, 0],
    ]);
    sweep(locks, 0xf9eada, [
      [.161 * s, .066, .303, .048, .039, .43], [.18 * s, -.011, .316, .062, .044],
      [.146 * s, -.118, .339, .049, .038], [.166 * s, -.188, .335, .028, .021], [.21 * s, -.201, .331, 0, 0],
    ]);
    sweep(face, 0xffefdb, [
      [0, .107, .329, .025, .029, .54], [.055 * s, .101, .355, .048, .05],
      [.134 * s, .085, .349, .046, .047], [.202 * s, .102, .311, .029, .028],
      [.235 * s, .149, .281, .014, .013], [.223 * s, .173, .269, 0, 0],
    ], 14);
  }
}

function cap(face: Model) {
  sweep(face, knit(0xc71a28), [
    [0, .34, 0, .298, .276, .5], [0, .452, 0, .304, .274, .77], [.009, .488, -.003, .278, .256, .83],
    [.026, .539, -.008, .234, .222], [.109, .612, -.022, .158, .17],
    [.224, .619, -.023, .105, .114, .91], [.321, .547, -.009, .066, .067, .79], [.394, .414, .038, .018, .022, .44],
  ], 28);
  face.curve(0x981c2d, .009, [0, .448, .271], [.026, .539, .215], [.109, .612, .15],
    [.224, .619, .092], [.321, .547, .059], [.394, .414, .057]);
  face.curve(0xf2693c, .004, [.012, .448, .273], [.038, .539, .215], [.121, .612, .15], [.224, .612, .092]);
  dust(face, 9, t => [.032 + .095 * t, .751 + .003 * Math.sin(t * Math.PI), .01 + .015 * Math.sin(13 * t)], .014);
  // A pair of evergreen sprigs tucked into the turn-up.
  for (const s of [-1, 1]) {
    const tip: Point = [.191 + s * .097, .568 - .03 * s, .155 - s * .047];
    sweep(face, s < 0 ? 0x144f43 : 0x246f50, [
      [.184, .446, .239, .009, .012], [.191 + s * .053, .499, .201 - s * .032, .036, .017],
      [...tip, 0, 0],
    ]);
    face.rod(0x96af63, [.184, .446, .249], tip, .006, .001, 5);
  }
  for (let i = 0; i < 3; i++) {
    const x = .164 + .032 * i, y = .456 + .018 * (i % 2), z = .255 - .021 * i;
    face.ball(0x9a1c27, [x, y, z], .024);
    face.ball(brass, [x, y + .008, z + .021], .006);
  }
  const trim = fleece(cream);
  face.add(new T.TorusGeometry(.261, .073, 12, 40).rotateX(Math.PI / 2).rotateZ(-.055).translate(0, .396, 0), fleece(0xf2d7b4));
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18, r = .052 + .005 * Math.sin(2.6 * i);
    face.ball(trim, [.291 * Math.sin(a), .399 - .015 * Math.sin(a), .29 * Math.cos(a)], r, .067 + .005 * Math.sin(3.52 * i), r, 10, -.3);
  }
  dust(face, 10, t => {
    const a = -.93 + .58 * t;
    return [.304 * Math.sin(a), .459 - .015 * Math.sin(a), .304 * Math.cos(a)];
  });
  face.ball(trim, [.397, .407, .042], .107, .112, .105, 14);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, z = i / 6 - 1, r = .077 * Math.sqrt(1 - z * z);
    face.ball(trim, [.397 + r * Math.cos(a), .407 + r * Math.sin(a), .042 + .078 * z], .041, .046, .042, 7);
  }
}

export function portrait(parent: T.Group, material: T.Material) {
  const face = new Model(), lids = new Model(), pupils = new Model();
  face.ball(silver, [0, .177, -.071], .305, .294, .248, 20);
  face.ball(0xf5a777, [0, .205, .059], .272, .271, .24, 32);
  for (const s of [-1, 1]) {
    const x = .1 * s;
    face.ball(0xf58062, [.153 * s, .147, .227], .091, .067, .055, 18);
    face.ball(0xff9a76, [.154 * s, .163, .246], .068, .043, .038, 14);
    for (let k = 0; k < 3; k++) face.ball(0xc85b45, [(.163 + k * .014) * s, .158 + .007 * (k % 2), .283 - k * .004], .004);
    face.ball(cream, [.246 * s, .242, .097], .062, .137, .086, 16, -.2 * s);
    sweep(face, cream, [
      [.227 * s, .351, .149, .056, .056, .52], [.242 * s, .28, .166, .049, .052],
      [.229 * s, .217, .192, .033, .039], [.25 * s, .181, .192, .021, .021], [.279 * s, .191, .194, 0, 0],
    ]);
    // Keep the rims below the brows and the pupils above the bridge so the
    // direction of his gaze survives the small size of the handoff shot.
    lids.ball(0xb86145, [x, 0, -.009], .052, .045, .021, 16);
    lids.ball(0xffefd4, [x, .001, -.003], .047, .04, .019, 16);
    lids.curve(0x793e32, .005, [x - .046, .007, .001], [x - .021, .034, .009],
      [x + .017, .037, .009], [x + .047, .009, .001]);
    pupils.ball(0x37212a, [x, 0, .007], .034, .034, .016, 14);
    pupils.ball(0x318083, [x, -.002, .012], .03, .03, .015, 14);
    pupils.ball(0x1c1421, [x, 0, .02], .023, .025, .012, 14);
    pupils.ball(0xfffef9, [x - .009, .009, .031], .01, .011, .004);
    pupils.ball(0xffcd8f, [x + .009, -.012, .031], .004);
    sweep(face, cream, [
      [.034 * s, .295, .286, 0, 0], [.063 * s, .313, .283, .022, .021],
      [.11 * s, .312, .268, .024, .022], [.156 * s, .296, .239, .015, .016], [.189 * s, .266, .216, 0, 0],
    ]);
    face.add(new T.TorusGeometry(.073, .009, 8, 32).translate(x, .196, .324), copper);
    face.add(new T.TorusGeometry(.073, .004, 6, 32).translate(x, .196, .331), brass);
    face.curve(0xffe6a3, .003, [x - .066, .225, .335], [x - .049, .25, .335], [x - .025, .265, .335]);
    face.ball(brass, [.176 * s, .205, .321], .014);
    face.curve(copper, .008, [.174 * s, .206, .321], [.255 * s, .223, .197], [.292 * s, .229, .067]);
  }
  const locks = new Model();
  whiskers(face, locks);
  face.curve(brass, .007, [-.032, .206, .325], [0, .227, .341], [.032, .206, .325]);
  face.ball(0xf48a64, [0, .166, .314], .068, .054, .059, 22);
  face.ball(0xffba94, [-.017, .185, .368], .016, .007, .003, 10, .25);
  cap(face);
  const head = face.mesh('Santa head', material, parent, [0, 1.458, .025]);
  shadow(head.geometry, [0, .329, .245], [.341, .13, .164], .44);
  shadow(head.geometry, [0, .118, .326], [.11, .051, .076], .4);
  for (const s of [-1, 1]) shadow(head.geometry, [.094 * s, .245, .267], [.109, .088, .082], .36);
  const gaze = eyes('Santa gaze', head, material, [0, .216, .287], lids, pupils, .011);
  const beard = locks.mesh('Split beard', material, head, [0, .056, .314]);
  shadow(beard.geometry, [0, .055, .319], [.271, .155, .15], .53);
  shadow(beard.geometry, [0, -.225, .291], [.08, .181, .099], .23);
  beard.geometry.translate(0, -.056, -.314);
  return { head, gaze, beard };
}
