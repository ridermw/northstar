import * as T from 'three';
import { compass, gift, gold } from './handoff.ts';
import { Model, type Point } from './model.ts';

const lacquer = 0xc0212d, velvet = 0x781326, bridle = 0x492328, ivory = 0xffd9a1;
export const deerX = [6.1, 8.64, 11.18, 13.72];

function sleigh(m: Model) {
  m.box(velvet, [2.98, .516, 0], 2.66, .223, 1.41);
  m.box(lacquer, [1.818, 1.03, 0], .169, 1.22, 1.46, .23);
  m.box(lacquer, [4.226, .836, 0], .146, .835, 1.46, -.185);
  m.box(velvet, [3.28, .84, 0], .644, .433, 1.42);
  m.box(velvet, [2.977, 1.162, 0], .192, .83, 1.45, .154);
  m.rod(gold, [1.677, 1.622, -.77], [1.677, 1.622, .77], .06);
  for (const z of [-.56, 0, .56]) {
    m.rod(gold, [1.825, .604, z], [1.605, 1.579, z], .025);
    m.ball(gold, [1.696, 1.179, z], .066);
  }
  m.rod(gold, [4.3, 1.238, -.77], [4.3, 1.238, .77], .058);
  m.ball(0xa06038, [2.325, 1.068, -.184], .582, .678, .498, 16);
  m.rod(0xb37647, [2.325, 1.592, -.184], [2.238, 1.913, -.184], .101, .245);
  m.ball(lacquer, [2.274, 1.694, -.184], .158, .063, .153);
  gift(m, [2.522, 1.373, .378], .54, 0x227965, gold);
  gift(m, [2.515, 1.734, .369], .405, gold, lacquer);
  gift(m, [1.986, 1.455, .389], .48, lacquer, ivory);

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
    m.curve(gold, .055, [1.68, 1.625, z], [2.178, 1.536, z], [3.17, 1.112, z], [3.757, 1.032, z], [4.306, 1.245, z]);
    m.rod(gold, [1.647, .438, z], [4.29, .438, z], .048);
    for (const x of [1.955, 2.937, 3.921]) {
      m.rod(gold, [x - .179, .08, z], [x, .457, z], .053);
      m.rod(gold, [x + .179, .08, z], [x, .457, z], .053);
    }
    m.curve(gold, .059, [1.207, .18, z], [1.571, .07, z], [2.997, .06, z], [4.311, .074, z],
      [4.722, .263, z], [4.792, .57, z], [4.582, .72, z], [4.46, .609, z], [4.542, .521, z]);
    m.ball(gold, [1.207, .18, z], .077);
    m.curve(gold, .033, [1.207, .18, z], [1.389, .325, z], [1.747, .437, z]);
    for (let i = 0; i < 9; i++) m.ball(gold, [2.016 + .246 * i, .584, z * 1.066], .03);
    compass(m, [2.552, .956, z + .082 * s], .225);
  }
}

function deer(m: Model, x: number, z: number, index: number, parent: T.Group, material: T.Material) {
  const coat = [0x9e512c, 0xbf7949, 0x88462e, 0xad663b, 0x804531, 0x9a5732, 0xc58250, 0x935033][index];
  const chest: Point = [x + .367, .998, z];
  m.ball(coat, [x, .959, z], .719, .331, .273, 14);
  m.ball(ivory, [x - .623, 1.114, z], .171, .095, .084, 10, -.43);
  m.ball(ivory, [x + .49, 1.083, z], .231, .341, .211, 12, -.49);
  m.rod(coat, chest, [x + .668, 1.547, z], .243, .146, 12);
  m.rod(lacquer, [x + .482, 1.202, z], [x + .533, 1.295, z], .236, .222, 14);
  m.ball(gold, [x + .731, 1.143, z], .078);
  m.rod(bridle, [x + .731, 1.134, z], [x + .731, 1.147, z], .079);
  m.ball(bridle, [x + .731, 1.071, z], .019);
  m.add(new T.TorusGeometry(.317, .036, 6, 18).rotateY(Math.PI / 2)
    .scale(1, 1.022, .821).translate(x + .102, .963, z), bridle);

  for (const side of [-1, 1]) {
    m.ball(gold, [x + .106, .948, z + side * .289], .061);
    m.curve(bridle, .028, [x + .11, .95, z + side * .28], [x + .369, 1.082, z + side * .246], [x + .47, 1.252, z + side * .196]);
    m.ball(gold, [x + .525, 1.24, z + side * .225], .047, .051, .04, 7);
    for (let j = 0; j < 3; j++) {
      m.ball(ivory, [x - .184 - j * .117, 1.058 + (j % 2) * .052, z + side * (.246 - .023 * j)], .039, .021, .013, 6);
    }
    for (const end of [-1, 1]) {
      const h = x + end * .401, k = z + side * .15;
      const knee: Point = [h - .075, .468, k];
      const foot: Point = [h + .079 * side * end, .11, k];
      m.ball(coat, [h, .842, k], .197, .287, .132, 10);
      m.rod(coat, [h, .877, k], knee, .131, .059);
      m.ball(coat, knee, .073);
      m.rod(coat, knee, foot, .06, .047);
      m.rod(ivory, [foot[0], .122, k], [foot[0] + (knee[0] - foot[0]) * .224, .19, k], .054, .055, 7);
      m.rod(bridle, [foot[0] + .015, 0, k], [foot[0], .133, k], .089, .057);
    }
  }

  const head = new Model();
  head.ball(coat, [.04, .068, 0], .265, .213, .177, 14, -.23);
  head.ball(ivory, [.245, -.022, 0], .185, .121, .129, 12, -.27);
  head.ball(0x281921, [.39, -.003, 0], .071, .065, .102);
  head.add(new T.TorusGeometry(.128, .019, 6, 16).rotateY(Math.PI / 2).translate(.238, -.009, 0), bridle);
  const span = .28 + index * .016;
  for (const s of [-1, 1]) {
    head.ball(coat, [-.123, .167, s * .157], .157, .069, .087, 10, -.477);
    head.ball(0xf6ae86, [-.149, .181, s * .219], .097, .036, .031, 7, -.477);
    head.ball(0x2b1920, [.119, .099, s * .165], .038, .047, .026);
    head.ball(0xfff3d6, [.13, .116, s * .19], .013);
    head.ball(gold, [.235, -.01, s * .131], .034, .034, .022, 7);
    head.rod(bridle, [-.106, .171, s * .137], [.232, -.012, s * .129], .019);
    const fork: Point = [-.195, .462, span * s];
    head.rod(0xd39959, [-.043, .22, s * .081], fork, .048, .037);
    head.rod(0xd39959, fork, [-.389, .713 + .08 * Math.sin(index), (span + .044) * s], .04, .011);
    head.rod(0xe8bc83, fork, [-.086, .684, (span + .018) * s], .031, .006);
    head.rod(0xe8bc83, [-.132, .354, (.04 + span * .55) * s], [.084, .496, span * s * .834], .028, .008);
    head.rod(0xe8bc83, [-.26, .546 + .027 * Math.sin(index), (span + .015) * s], [-.512, .581, span * s], .03, .006);
  }
  return head.mesh(`Reindeer ${index}`, material, parent, [x + .651, 1.483, z]);
}

export function team(parent: T.Group, material: T.Material) {
  const m = new Model();
  sleigh(m);
  const heads: T.Mesh[] = [];
  for (const s of [-1, 1]) {
    let last = 4.301;
    for (const x of deerX) {
      heads.push(deer(m, x, .748 * s, heads.length, parent, material));
      const z = 1.043 * s;
      m.curve(bridle, .021, [last, .948, last < 5 ? .74 * s : z], [(last + x) / 2, .768, z], [x + .106, .948, z]);
      last = x + .106;
    }
  }
  m.mesh('Bentwood sleigh and traces', material, parent);
  return (t: number) => {
    heads.forEach((head, i) => {
      const sniff = Math.max(0, Math.sin(t * (.63 + .027 * i) + 3.8 * i)) ** 6;
      head.rotation.z = .085 * Math.sin(t * 1.8 + i * 1.61) - .075 - .24 * sniff;
      head.rotation.y = .159 * Math.sin(t * (1.11 + .038 * i) + i * 3.4);
    });
  };
}
