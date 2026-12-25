import * as T from 'three';
import { Model, type Point } from './model.ts';
import { spectators, wardrobes } from './placement.ts';

// Coat, cap, scarf, skin, hair. Keep the same palette and silhouette at all distances.
const outfits = [
  [0xa12b39, 0xd8392b, 0xffdc93, 0xffb686, 0x663524],
  [0x106b58, 0x278b68, 0xf8b741, 0xa85434, 0x302026],
  [0x384f75, 0xc95a36, 0xffefd0, 0xe39869, 0x301d16],
  [0x80374b, 0x8d2137, 0x60c1b1, 0xffb987, 0xe97932],
  [0xbd5826, 0x23604f, 0xffdea0, 0xc8784c, 0x4c2625],
  [0x19525b, 0x198489, 0xe8533e, 0xf9b084, 0x7e3421],
  [0x603660, 0x9c4469, 0xffca60, 0x995237, 0x351a26],
  [0x477347, 0xb93333, 0xffe3ba, 0xffc595, 0xab562b],
];
const leather = 0x39242a;
const greetingSide = (style: number) => style === 0 ? 1 : style === 4 ? -1 : 0;

// Low-poly turned shapes. Offsetting the upper ring bends the stocking caps.
function band(m: Model, c: number, n: number, y: number, r: number, y2: number, r2: number, bend = 0, base = 0) {
  const vertices: number[] = [], indices: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n;
    const x = Math.sin(a), z = Math.cos(a);
    vertices.push(x * r + base, y, z * r, x * r2 + bend, y2, z * r2);
    const j = i * 2, k = ((i + 1) % n) * 2;
    indices.push(j, k, j + 1);
    if (r2) indices.push(j + 1, k, k + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  m.add(g, c);
}

// At skyline scale draw only the forward silhouette. The face, scarf and cap
// retain their colours without a texture atlas or per-frame texture uploads.
function silhouette(style: number, tip: Point, knit: boolean) {
  const [coat, cap, scarf, face] = outfits[style];
  const m = new Model();
  function strip(color: number, bottom: number, w: number, top: number, v: number, x = 0) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([
      -w, bottom, 0, w, bottom, 0, x - v, top, 0, x + v, top, 0,
    ], 3));
    g.setIndex(v ? [0, 1, 2, 2, 1, 3] : [0, 1, 2]);
    g.computeVertexNormals();
    m.add(g, color);
  }
  strip(leather, 0, .14, .31, .124);
  strip(coat, .31, .24, .714, .211);
  strip(scarf, .714, .19, .783, .184);
  strip(face, .783, .148, .983, .185);
  strip(scarf, .983, .215, 1.04, .214);
  strip(cap, 1.04, .214, tip[1], knit ? .108 : 0, tip[0]);
  return m.geometry();
}

export function elf(style: number, level: number, courierHead?: Model) {
  const [coat, cap, scarf, face, hair] = outfits[style];
  const m = new Model(), close = level === 0, far = level === 2;
  const head = courierHead ?? m;
  const n = close ? 10 : 6;
  const knit = style === 2 || style === 5 || style === 7;
  const bend = (style % 2 ? -1 : 1) * (.056 + (style % 3) * .085);
  const tip: Point = [knit ? bend * .32 : bend, knit ? 1.195 : 1.27 + (style % 4) * .045, 0];
  if (level === 3) return silhouette(style, tip, knit);
  if (far) {
    band(m, leather, 4, 0, .164, .31, .15);
    band(m, coat, 4, .31, .273, .72, .234);
    band(m, scarf, 4, .72, .234, .79, .208);
    band(m, face, 4, .79, .208, 1.026, .242);
    band(m, cap, 4, 1.026, .242, tip[1] + .041, 0, tip[0]);
    return m.geometry();
  }
  band(m, coat, n, .31, .225, .76, .155);
  band(m, scarf, n, .71, .187, .79, .18);
  if (knit || style % 2 === 0) {
    const cuff = knit ? 1.133 : 1.178;
    const crown = knit ? .169 : .113;
    band(head, cap, n, 1.02, .215, cuff, crown, tip[0] * .28);
    band(head, cap, n, cuff, crown, tip[1], 0, tip[0], tip[0] * .28);
  } else {
    band(head, cap, n, 1.02, .215, tip[1], 0, tip[0]);
  }
  if (close) {
    head.ball(face, [0, .899, 0], .186, .18, .174, n);
    head.ball(hair, [0, .899, -.063], .194, .169, .155, n);
  } else {
    band(m, face, n, .769, .135, 1.018, .194);
    m.ball(hair, [0, .899, -.085], .194, .169, .133, 4);
  }
  const pom = knit ? .071 : .052;
  head.ball(scarf, tip, pom, pom, pom, close ? 7 : 4);
  band(head, scarf, n, .979, .218, 1.046, .219);
  band(m, leather, n, .468, .207, .528, .197);
  const fold = style % 2 ? -1 : 1;
  m.box(scarf, [.083 * fold, .642, .178], .094, .228, .046, fold * .21);
  if (close) {
    m.box(scarf, [-.027 * fold, .674, .19], .077, .167, .053, fold * -.12);
    for (const y of [.561, .598]) m.box(coat, [.097 * fold, y, .202], .095, .014, .008, fold * .21);
    for (let k = -1; k <= 1; k++) m.box(scarf, [.106 * fold + k * .028, .525, .196], .015, .046, .012, fold * .18);
    band(head, cap, n, 1.006, .22, 1.019, .221);
  }
  for (const s of [-1, 1]) {
    if (!courierHead) {
      m.rod(leather, [.086 * s, .052, 0], [.08 * s, .33, 0], .066, .072, close ? 7 : 4, true);
      if (close) {
        m.ball(leather, [.09 * s, .071, .035], .08, .067, .125, 8);
        m.add(new T.CylinderGeometry(.079, .08, .034, 8).scale(1, 1, 1.56).translate(.09 * s, .017, .035), 0x211722);
      } else m.box(leather, [.09 * s, .061, .026], .145, .122, .19);
      if (style !== 5) {
        const shoulder: Point = [.137 * s, .683, 0];
        const lifts = greetingSide(style) === s;
        const hand: Point = lifts ? [.223 * s, .742, .105] : [.239 * s, .445 + (style % 3) * .074, .12];
        m.rod(coat, shoulder, hand, .085, .06, close ? 8 : 4, true);
        m.ball(lifts ? coat : scarf, hand, .071, .082, .069, close ? 7 : 4);
      }
    }
    if (close) {
      m.ball(coat, [.137 * s, .683, 0], .08);
      head.rod(face, [.16 * s, .89, .017], [.27 * s, .97, -.014], .06, .004, 7);
      head.ball(0x281b1b, [.069 * s, .914, .16], .018, .027, .014, 7);
      head.ball(0xff9177, [.104 * s, .865, .14], .032, .021, .013, 6);
      head.ball(hair, [.148 * s, .971, .085], .044, .062, .048, 7);
    }
  }
  if (close) {
    head.ball(0xf28d61, [0, .876, .173], .03, .026, .032);
    head.curve(0x7a3026, .006, [-.035, .848, .164], [0, .837, .163], [.035, .848, .164]);
    m.box(0xf8b738, [0, .496, .206], .079, .062, .017);
    band(m, scarf, n, .306, .23, .341, .224);
    for (const y of [.568, .63, .69]) m.ball(0xffc858, [-.051 * fold, y, .28 - .15 * y], .016, .016, .016, 6);
    if (style % 3 !== 0) {
      for (let i = 0; i < 14; i++) {
        const a = i * Math.PI / 7;
        m.box(scarf, [.217 * Math.sin(a), .39, .217 * Math.cos(a)], .031, .036, .028, Math.PI / 4);
      }
    }
  }
  if (courierHead) {
    m.curve(0x87452a, .024, [.116, .712, .105], [0, .592, .195], [-.134, .477, .153], [-.196, .397, -.012]);
    m.box(0x8f4629, [-.216, .407, -.066], .118, .191, .23);
    m.box(0xb66937, [-.273, .441, -.066], .021, .113, .224);
    m.ball(0xffbe4c, [-.285, .425, -.066], .023);
    head.curve(0xffe4ad, .009, [-.23, .946, .016], [-.213, .876, .027], [-.19, .904, .025]);
    head.ball(0xffcc44, [-.221, .875, .026], .018);
    head.curve(0xffd183, .005, [-.013, 1.042, .199], [-.075, 1.154, .118], tip);
    for (const side of [-1, 1]) head.ball(0xfff8da, [.069 * side - .005, .924, .173], .006, .006, .006, 5);
  }
  return m.geometry();
}

function cocoa() {
  const [coat, , scarf] = outfits[5];
  const m = new Model();
  for (const side of [-1, 1]) {
    const hand: Point = [.097 * side, -.084, .251];
    m.rod(coat, [.137 * side, 0, 0], hand, .085, .06, 6, true);
    m.ball(scarf, hand, .071, .082, .069, 6);
  }
  m.rod(0xa7462d, [0, -.138, .246], [0, .005, .246], .057, .066);
  m.rod(0xffead1, [0, -.015, .246], [0, .005, .246], .071);
  m.ball(0x643c2c, [0, .005, .246], .055, .008, .055, 6);
  return m.geometry();
}

export function courierArms() {
  const [coat, , scarf] = outfits[1];
  const sleeves = new Model();
  for (const s of [-1, 1]) {
    const hand: Point = [.173 * s, .087, .335];
    const elbow: Point = [.207 * s, -.049, .153];
    sleeves.rod(coat, [.137 * s, 0, 0], elbow, .085, .069);
    sleeves.ball(coat, elbow, .072);
    sleeves.rod(coat, elbow, hand, .068, .058);
    sleeves.rod(0xffe5b1, [.189 * s, .016, .247], [.18 * s, .041, .281], .066, .065);
    sleeves.ball(scarf, hand, .065, .071, .079);
    sleeves.ball(scarf, [.139 * s, .105, .29], .038);
  }
  return sleeves.geometry();
}

export function crowd(root: T.Group, seed: number, material: T.Material) {
  const people = spectators(seed);
  const glances = people.map(p => {
    if (Math.hypot(p.x, p.z - 28) > 17 || p.id % 4 === 3) return 0;
    const turn = Math.atan2(-.67 - p.x, 28.33 - p.z) - p.yaw;
    const bearing = Math.atan2(Math.sin(turn), Math.cos(turn));
    return Math.abs(bearing) < 1.38 ? bearing : 0;
  });
  const dyes = people.map(p => {
    const shade = .84 + .36 * Math.sin(p.phase + p.tempo);
    return new T.Color(shade * (1 + .23 * Math.cos(p.phase)), shade, shade * (1 + .27 * Math.sin(p.phase)));
  });
  const batches = Array.from({ length: wardrobes }, (_, style) => {
    const capacity = people.filter(p => p.style === style).length;
    function batch(name: string, geometry: T.BufferGeometry) {
      const mesh = new T.InstancedMesh(geometry, material, capacity);
      mesh.name = name;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.boundingSphere = new T.Sphere(new T.Vector3(), 51);
      root.add(mesh);
      return mesh;
    }
    const group = [0, 1, 2, 3].map(level => batch(`Spectators ${style} LOD ${level}`, elf(style, level)));
    if (style === 5) group.push(batch('Cocoa mugs', cocoa()));
    if (greetingSide(style)) {
      const [coat, , scarf] = outfits[style];
      const arm = new Model();
      arm.rod(coat, [0, 0, 0], [0, .169, 0], .065, .053, 6, true);
      arm.ball(scarf, [0, .194, 0], .067, .078, .062, 6);
      group.push(batch(`Waving arms ${style}`, arm.geometry()));
    }
    return group;
  });
  const matrix = new T.Matrix4();
  const elbow = new T.Matrix4();
  const frustum = new T.Frustum();
  const bounds = new T.Sphere(new T.Vector3(), 1.05);
  function update(t: number, camera: T.PerspectiveCamera) {
    const eye = camera.position;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const group of batches) for (const batch of group) batch.count = 0;
    for (const p of people) {
      bounds.center.set(p.x, .75, p.z);
      if (!frustum.intersectsSphere(bounds)) continue;
      const d2 = (p.x - eye.x) ** 2 + (p.z - eye.z) ** 2 + (1 - eye.y) ** 2;
      const level = d2 < 11 ** 2 ? 0 : d2 < 29 ** 2 ? 1 : d2 < 64 ** 2 ? 2 : 3;
      const batch = batches[p.style][level];
      const beat = p.phase + t * p.tempo;
      // Short, asynchronous gestures separated by pauses. A few people turn
      // toward the courier while the rest continue their conversations.
      const turn = Math.sin(.53 * beat + p.phase);
      const listening = .5 + .5 * Math.cos(.31 * beat + p.id);
      const cue = t % 90 - p.phase * .37;
      const attention = glances[p.id] ? T.MathUtils.smoothstep(cue, 55, 57) - T.MathUtils.smoothstep(cue, 61, 65) : 0;
      const yaw = level === 3 ? Math.atan2(eye.x - p.x, eye.z - p.z) :
        p.yaw + glances[p.id] * attention + (.09 + .39 * listening) * turn * (1 - .8 * attention);
      const x = Math.cos(yaw), z = Math.sin(yaw);
      // Shear around the soles so no boots lift while leaning into a cheer.
      const lean = Math.sin(beat) * (.016 + .054 * listening);
      const nod = .056 * turn * listening + .023 * Math.sin(1.6 * beat);
      const cheer = p.style % 4 === 0 ? .041 * Math.max(0, turn) ** 4 : 0;
      matrix.set(x * p.width, lean * x + nod * z, z * p.width, p.x,
        0, p.height * (1 + .008 * Math.cos(2 * beat) + cheer), 0, 0,
        -z * p.width, -lean * z + nod * x, x * p.width, p.z,
        0, 0, 0, 1);
      batch.setColorAt(batch.count, dyes[p.id]);
      batch.setMatrixAt(batch.count++, matrix);
      const side = greetingSide(p.style);
      if ((side || p.style === 5) && level < 2) {
        const arm = batches[p.style][4];
        if (side) {
          const angle = -.42 - 1.36 * (1 - listening) ** 3 + .42 * listening * Math.sin(2.17 * beat);
          elbow.makeRotationZ(side * angle).setPosition(.223 * side, .742, .105);
        } else {
          const sip = -.66 * listening ** 6;
          const c = Math.cos(sip), s = Math.sin(sip);
          elbow.set(1, 0, 0, 0, 0, c, -s, .683, 0, s, c, 0, 0, 0, 0, 1);
        }
        arm.setColorAt(arm.count, dyes[p.id]);
        arm.setMatrixAt(arm.count++, matrix.multiply(elbow));
      }
    }
    for (const group of batches) for (const batch of group) {
      batch.visible = batch.count > 0;
      if (batch.visible) {
        batch.instanceMatrix.clearUpdateRanges();
        batch.instanceMatrix.addUpdateRange(0, batch.count * 16);
        batch.instanceMatrix.needsUpdate = true;
        if (batch.instanceColor) {
          batch.instanceColor.clearUpdateRanges();
          batch.instanceColor.addUpdateRange(0, batch.count * 3);
          batch.instanceColor.needsUpdate = true;
        }
      }
    }
  }
  return { people, update };
}
