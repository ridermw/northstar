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

export function elf(style: number, level: number, courier = false) {
  const [coat, cap, scarf, face, hair] = outfits[style];
  const m = new Model(), close = level === 0, far = level === 2;
  const n = far ? 5 : close ? 10 : 6;
  const knit = style === 2 || style === 5 || style === 7;
  const bend = (style % 2 ? -1 : 1) * (.056 + (style % 3) * .085);
  const tip: Point = [knit ? bend * .32 : bend, knit ? 1.195 : 1.27 + (style % 4) * .045, 0];
  band(m, coat, n, .31, .225, .76, .155);
  band(m, scarf, n, .71, .187, .79, .18);
  if (knit || (!far && style % 2 === 0)) {
    const cuff = knit ? 1.133 : 1.178;
    const crown = knit ? .169 : .113;
    band(m, cap, n, 1.02, .215, cuff, crown, tip[0] * .28);
    band(m, cap, n, cuff, crown, tip[1], 0, tip[0], tip[0] * .28);
  } else {
    band(m, cap, n, 1.02, .215, tip[1], 0, tip[0]);
  }
  if (far) {
    band(m, leather, 4, 0, .135, .32, .155);
    band(m, face, 5, .76, .125, 1.025, .185);
    band(m, scarf, 5, .98, .22, 1.04, .219);
    return m.geometry();
  }

  m.ball(face, [0, .899, 0], .186, .18, .174, n);
  m.ball(hair, [0, .899, -.063], .194, .169, .155, n);
  const pom = knit ? .071 : .052;
  m.ball(scarf, tip, pom, pom, pom, close ? 7 : 4);
  band(m, scarf, n, .979, .218, 1.046, .219);
  band(m, leather, n, .468, .207, .528, .197);
  const fold = style % 2 ? -1 : 1;
  m.box(scarf, [.083 * fold, .642, .178], .094, .228, .046, fold * .21);
  if (close) {
    m.box(scarf, [-.027 * fold, .674, .19], .077, .167, .053, fold * -.12);
    for (const y of [.561, .598]) m.box(coat, [.097 * fold, y, .202], .095, .014, .008, fold * .21);
    for (let k = -1; k <= 1; k++) m.box(scarf, [.106 * fold + k * .028, .525, .196], .015, .046, .012, fold * .18);
    band(m, cap, n, 1.006, .22, 1.019, .221);
  }
  for (const s of [-1, 1]) {
    if (!courier) {
      m.rod(leather, [.086 * s, .052, 0], [.08 * s, .33, 0], .066, .072, close ? 7 : 4, true);
      m.ball(leather, [.09 * s, .067, .035], .08, .067, .125, close ? 8 : 4);
    }
    const shoulder: Point = [.137 * s, .683, 0];
    if (!courier) {
      const lifts = greetingSide(style) === s;
      const hand: Point = lifts ? [.223 * s, .742, .105] :
        style === 5 ? [.097 * s, .599, .251] : [.239 * s, .445 + (style % 3) * .074, .12];
      m.rod(coat, shoulder, hand, .085, .06, close ? 8 : 4, true);
      m.ball(lifts ? coat : scarf, hand, .071, .082, .069, close ? 7 : 4);
    }
    if (close) {
      m.ball(coat, shoulder, .08);
      m.rod(face, [.16 * s, .89, .017], [.27 * s, .97, -.014], .06, .004, 7);
      m.ball(0x281b1b, [.069 * s, .914, .16], .018, .027, .014, 7);
      m.ball(0xff9177, [.104 * s, .865, .14], .032, .021, .013, 6);
      m.ball(hair, [.148 * s, .971, .085], .044, .062, .048, 7);
    }
  }
  if (close) {
    m.ball(0xf28d61, [0, .876, .173], .03, .026, .032);
    m.curve(0x7a3026, .006, [-.035, .848, .164], [0, .837, .163], [.035, .848, .164]);
    m.box(0xf8b738, [0, .496, .206], .079, .062, .017);
    band(m, scarf, n, .306, .23, .341, .224);
    for (const y of [.568, .63, .69]) m.ball(0xffc858, [-.051 * fold, y, .28 - .15 * y], .016, .016, .016, 6);
    if (style % 3 !== 0) {
      for (let i = 0; i < 14; i++) {
        const a = i * Math.PI / 7;
        m.box(scarf, [.217 * Math.sin(a), .39, .217 * Math.cos(a)], .031, .036, .028, Math.PI / 4);
      }
    }
    if (style === 5) {
      m.rod(0xa7462d, [0, .545, .246], [0, .688, .246], .057, .066);
      m.rod(0xffead1, [0, .668, .246], [0, .688, .246], .071);
      m.ball(0x643c2c, [0, .688, .246], .055, .008, .055);
    }
  }
  if (courier) {
    m.curve(0x87452a, .024, [.116, .712, .105], [0, .592, .195], [-.134, .477, .153], [-.196, .397, -.012]);
    m.box(0x8f4629, [-.216, .407, -.066], .118, .191, .23);
    m.box(0xb66937, [-.273, .441, -.066], .021, .113, .224);
    m.ball(0xffbe4c, [-.285, .425, -.066], .023);
    m.curve(0xffe4ad, .009, [-.23, .946, .016], [-.213, .876, .027], [-.19, .904, .025]);
    m.ball(0xffcc44, [-.221, .875, .026], .018);
  }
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
  const dyes = people.map(p => {
    const shade = .95 + .3 * Math.sin(p.phase + p.tempo);
    return new T.Color(shade * (1 + .15 * Math.cos(p.phase)), shade, shade * (1 + .15 * Math.sin(p.phase)));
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
    const group = [0, 1, 2].map(level => batch(`Spectators ${style} LOD ${level}`, elf(style, level)));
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
      const level = d2 < 11 ** 2 ? 0 : d2 < 29 ** 2 ? 1 : 2;
      const batch = batches[p.style][level];
      const beat = p.phase + t * p.tempo;
      const turn = Math.sin(.53 * beat);
      const yaw = p.yaw + (.18 + .04 * (p.style % 3)) * turn;
      const x = Math.cos(yaw), z = Math.sin(yaw);
      // Shear around the soles so no boots lift while leaning into a cheer.
      const lean = Math.sin(beat) * .052;
      const nod = .036 * turn;
      const cheer = p.style % 4 === 0 ? .046 * Math.max(0, turn) ** 4 : 0;
      matrix.set(x * p.width, lean * x + nod * z, z * p.width, p.x,
        0, p.height * (1 + .016 * Math.cos(2 * beat) + cheer), 0, 0,
        -z * p.width, -lean * z + nod * x, x * p.width, p.z,
        0, 0, 0, 1);
      batch.setColorAt(batch.count, dyes[p.id]);
      batch.setMatrixAt(batch.count++, matrix);
      const side = greetingSide(p.style);
      if (side && level < 2) {
        const arm = batches[p.style][3];
        const angle = -.36 + .32 * Math.sin(2.17 * beat);
        elbow.makeRotationZ(side * angle).setPosition(.223 * side, .742, .105);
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
        if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
      }
    }
  }
  return { people, update };
}
