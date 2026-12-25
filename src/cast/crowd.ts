import * as T from 'three';
import { Model, type Point } from './model.ts';
import { spectators, wardrobes } from './placement.ts';

// Coat, cap, scarf, skin, hair. Keep the same palette and silhouette at all distances.
const outfits = [
  [0x893144, 0xb94735, 0xffcc97, 0xffb686, 0x663524],
  [0x245c52, 0x427460, 0xdda454, 0xbf7048, 0x302026],
  [0x405478, 0xad563c, 0xe9d7ba, 0xe39869, 0x301d16],
  [0x703c53, 0x873149, 0x85b6a8, 0xffb987, 0xbf643b],
  [0xa65c35, 0x31554c, 0xeab77b, 0xd0885a, 0x4c2625],
  [0x254e5b, 0x397379, 0xc55a43, 0xf9b084, 0x743624],
  [0x553956, 0x934962, 0xedc176, 0xa45d44, 0x351a26],
  [0x526344, 0x9f3841, 0xf6d7a8, 0xffc595, 0x994b2e],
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

export function elf(style: number, level: number, square = false) {
  const [coat, cap, scarf, face, hair] = outfits[style];
  const m = new Model(), close = level === 0, far = level === 2;
  const head = m;
  const n = close ? 10 : 6;
  const knit = style === 2 || style === 5 || style === 7;
  const tilt = [.164, -.227, .065, -.074, .109, -.067, .231, -.116][style];
  const tip: Point = [tilt, [1.312, 1.24, 1.195, 1.416, 1.348, 1.187, 1.25, 1.159][style], 0];
  if (level === 3) return silhouette(style, tip, knit);
  if (far) {
    band(m, leather, 4, 0, .164, .31, .15);
    band(m, coat, 4, .31, .268, .72, .252);
    band(m, scarf, 4, .72, .243, .79, .22);
    band(m, face, 4, .79, .208, 1.026, .242);
    if (knit) {
      band(m, cap, 4, 1.026, .242, tip[1] - .035, .138, tip[0] * .7);
      band(m, cap, 4, tip[1] - .035, .138, tip[1] + .051, 0, tip[0], tip[0] * .7);
    } else band(m, cap, 4, 1.026, .242, tip[1] + .041, 0, tip[0]);
    return m.geometry();
  }
  const long = style === 1 || style === 3 || style === 6;
  const hem = long ? .244 : .317;
  band(m, coat, n, hem, long ? .239 : .222, .76, .155);
  band(m, scarf, n, .699, .21, .786, .183);
  if (knit || long || style === 0) {
    const folded = style === 1 || style === 6;
    const cuff = knit ? 1.121 : folded ? 1.214 : 1.182;
    const crown = knit ? .167 : folded ? .118 : .121;
    const shift = tip[0] * (folded ? .412 : .277);
    band(head, cap, n, 1.019, .215, cuff, crown, shift);
    band(head, cap, n, cuff, crown, tip[1], 0, tip[0], shift);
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
  const pom = knit ? .074 : .045;
  head.ball(scarf, tip, pom, pom, pom, close ? 7 : 4);
  band(head, style === 5 || style === 2 ? cap : scarf, n, .979, .218, 1.046, .219);
  if (!knit) band(m, leather, n, .468, .209, .528, .2);
  const fold = style % 2 ? -1 : 1;
  const trail = style === 0 || style === 2 || style === 4 || style === 7;
  const drop = long ? .284 : .207;
  m.box(scarf, [.081 * fold, .747 - drop / 2, trail ? -.181 : .181], .098, drop, .048, fold * .27);
  if (square && !close) {
    for (const s of [-1, 1]) {
      head.box(0x321e1e, [.068 * s, .914, .151], .03, .041, .028);
      head.rod(face, [.15 * s, .883, 0], [.257 * s, .958, -.015], .049, 0, 4, true);
    }
  }
  if (close) {
    m.add(new T.TorusGeometry(.171, .042, 5, 12).rotateX(Math.PI / 2).rotateZ(fold * .09).translate(0, .731, 0), scarf);
    const end = .747 - drop;
    m.box(scarf, [-.033 * fold, .674, .19], .086, .167, .053, fold * -.12);
    for (const y of [end + .024, end + .053]) m.box(coat, [.104 * fold, y, trail ? -.206 : .206], .095, .014, .008, fold * .27);
    for (let k = -1; k <= 1; k++) m.box(scarf, [.116 * fold + k * .028, end - .012, trail ? -.18 : .18], .016, .047, .018, fold * .23);
    band(head, knit ? scarf : cap, n, 1.006, .22, 1.023, .221);
    if (knit) {
      for (const s of [-1, 1]) head.ball(scarf, [.193 * s, .937, -.012], .049, .082, .072, 7);
    }
  }
  for (const s of [-1, 1]) {
    const stride = .043 * Math.sin(style * 1.33) * s;
    m.rod(leather, [.086 * s, .052, stride], [.08 * s, .33, 0], .066, .072, close ? 7 : 4, true);
    if (close) {
      m.ball(leather, [.09 * s, .071, .035 + stride], .08, .067, .125, 8);
      m.add(new T.CylinderGeometry(.079, .08, .034, 8).scale(1, 1, 1.56).translate(.09 * s, .017, .035 + stride), 0x211722);
    } else m.box(leather, [.09 * s, .061, .026 + stride], .145, .122, .19);
    if (style !== 5) {
      const shoulder: Point = [.137 * s, .683, 0];
      const lifts = greetingSide(style) === s;
      const tucked = style === 1 || style === 7;
      const hand: Point = lifts ? [.223 * s, .742, .105] : tucked ? [.068 * s, .58, .218] :
        style === 3 ? [.091 * s, .498, -.209] : [.212 * s, .472 + .047 * s * fold, .102];
      if (close && !lifts) {
        const elbow: Point = [.233 * s, .545, hand[2] * .44];
        m.rod(coat, shoulder, elbow, .085, .076, 7, true);
        m.ball(coat, elbow, .078, .075, .078, 6);
        m.rod(coat, elbow, hand, .078, .061, 7, true);
      } else m.rod(coat, shoulder, hand, .085, .06, close ? 8 : 4, true);
      m.ball(lifts ? coat : scarf, hand, .071, .082, .069, close ? 7 : 4);
    }
    if (close) {
      m.ball(coat, [.137 * s, .683, 0], .08);
      head.rod(face, [.16 * s, .89, .017], [.27 * s, .97, -.014], .06, .004, 7);
      head.ball(0x281b1b, [.069 * s, .914, .16], .018, .027, .014, 7);
      head.ball(0xffefcc, [.069 * s - .005, .922, .174], .006, .007, .004, 5);
      head.ball(0xff9177, [.104 * s, .865, .14], .032, .021, .013, 6);
      head.ball(hair, [.148 * s, .971, .085], .044, .062, .048, 7);
    }
  }
  if (close) {
    head.ball(0xf28d61, [0, .876, .173], .03, .026, .032);
    head.curve(0x7a3026, .006, [-.035, .848, .164], [0, .837, .163], [.035, .848, .164]);
    if (!knit) m.box(0xcc8f41, [0, .496, .206], .079, .062, .017);
    band(m, scarf, n, hem - .004, long ? .244 : .23, hem + .025, long ? .239 : .224);
    for (const y of [.568, .63, .69]) m.ball(0xffc858, [-.051 * fold, y, .28 - .15 * y], .016, .016, .016, 6);
    if (style === 1 || style === 4) {
      for (let i = 0; i < 14; i++) {
        const a = i * Math.PI / 7;
        m.box(scarf, [.219 * Math.sin(a), hem + .085, .219 * Math.cos(a)], .031, .036, .028, Math.PI / 4);
      }
    }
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

// The scarf dye, crown bend and neck pose travel with the identity, not the
// batch slot. Moving the neck in the vertex shader avoids a second head draw
// for each wardrobe at each distance.
function animateAudience(material: T.Material) {
  material.customProgramCacheKey = () => 'northstar-audience';
  material.onBeforeCompile = shader => {
    shader.vertexShader = `
      attribute vec4 portrait;
      attribute vec2 panel;
    ` + shader.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      vec3 yarn = portrait.z < .33 ? vec3(.056, .284, .24) :
                  portrait.z < .66 ? vec3(.58, .093, .052) : vec3(.78, .51, .218);
      if (panel.y > 0.) vColor.rgb = mix(vColor.rgb, yarn * instanceColor, panel.y);
    `).replace('#include <beginnormal_vertex>', `
      #include <beginnormal_vertex>
      vec2 spin = portrait.xy * panel.x;
      vec2 c = cos(spin), s = sin(spin);
      mat2 swivel = mat2(c.x, -s.x, s.x, c.x);
      mat2 nod = mat2(c.y, s.y, -s.y, c.y);
      objectNormal.yz = nod * objectNormal.yz;
      objectNormal.xz = swivel * objectNormal.xz;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float crown = max(0., transformed.y - 1.035);
      transformed.x += .34 * portrait.w * crown;
      transformed.y += .22 * portrait.w * crown;
      transformed.y -= .779;
      transformed.yz = nod * transformed.yz;
      transformed.xz = swivel * transformed.xz;
      transformed.y += .779;
    `);
  };
}

function panels(geometry: T.BufferGeometry, style: number, capacity: number) {
  const { color, position } = geometry.attributes;
  const panel = new Float32Array(2 * color.count);
  const dye = new T.Color();
  const [, cap, scarf] = outfits[style];
  for (let i = 0; i < color.count; i++) {
    const c = dye.fromBufferAttribute(color, i).getHex();
    panel[2 * i] = T.MathUtils.smoothstep(position.getY(i), .78, .837);
    panel[2 * i + 1] = c === scarf ? .67 : c === cap ? .17 : 0;
  }
  geometry.setAttribute('panel', new T.BufferAttribute(panel, 2));
  geometry.setAttribute('portrait', new T.InstancedBufferAttribute(new Float32Array(4 * capacity), 4).setUsage(T.DynamicDrawUsage));
}

export function crowd(root: T.Group, seed: number, material: T.Material) {
  animateAudience(material);
  const people = spectators(seed);
  const glances = people.map(p => {
    const distance = Math.hypot(p.x, p.z - 28);
    if (distance > 21 || p.id % 5 === 3) return 0;
    const turn = Math.atan2(-.67 - p.x, 28.33 - p.z) - p.yaw;
    const bearing = Math.atan2(Math.sin(turn), Math.cos(turn));
    return Math.abs(bearing) < 1.91 ? bearing : 0;
  });
  const timing = people.map(p => {
    const neighbours = Math.sin(p.x * .67 + p.z * .44);
    return {
      delay: .87 * neighbours + .21 * p.phase,
      greets: neighbours > -.31 && p.height < 1.08,
      scarf: .5 + .5 * Math.sin(3.61 * p.phase),
      crown: Math.cos(p.phase * 2.94 + p.tempo),
    };
  });
  const dyes = people.map(p => {
    const shade = .88 + .31 * Math.sin(p.phase + p.tempo);
    return new T.Color(shade * (1 + .26 * Math.cos(p.phase)), shade, shade * (1 + .35 * Math.sin(p.phase)));
  });
  const batches = Array.from({ length: wardrobes }, (_, style) => {
    const capacity = people.filter(p => p.style === style).length;
    function batch(name: string, geometry: T.BufferGeometry) {
      panels(geometry, style, capacity);
      const mesh = new T.InstancedMesh(geometry, material, capacity);
      mesh.name = name;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.boundingSphere = new T.Sphere(new T.Vector3(), 51);
      root.add(mesh);
      return mesh;
    }
    const group = [0, 1, 2, 3].map(level => batch(`Spectators ${style} LOD ${level}`, elf(style, level, true)));
    if (style === 5) group.push(batch('Cocoa mugs', cocoa()));
    if (greetingSide(style)) {
      const [coat, , scarf] = outfits[style];
      const arm = new Model();
      arm.rod(coat, [0, 0, 0], [0, .153, 0], .065, .053, 6, true);
      arm.ball(scarf, [0, .17, 0], .061, .073, .057, 6);
      group.push(batch(`Waving arms ${style}`, arm.geometry()));
    }
    return group;
  });
  const matrix = new T.Matrix4();
  const elbow = new T.Matrix4(), gesture = new T.Matrix4();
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
      const { delay, greets, scarf, crown } = timing[p.id];
      const cue = t % 90 - delay;
      const target = glances[p.id];
      const attention = target ? T.MathUtils.smoothstep(cue, 53, 57) - T.MathUtils.smoothstep(cue, 61, 65) : 0;
      const body = Math.sign(target) * Math.max(0, Math.abs(target) - .53);
      const chat = (.05 + .17 * listening) * turn * (1 - attention);
      const yaw = level === 3 ? Math.atan2(eye.x - p.x, eye.z - p.z) :
        p.yaw + body * attention + chat;
      const x = Math.cos(yaw), z = Math.sin(yaw);
      // Shear around the soles so no boots lift while leaning into a cheer.
      const lean = Math.sin(beat) * (.009 + .029 * listening);
      const nod = .023 * turn * listening + .015 * Math.sin(1.6 * beat) + .024 * attention;
      const cheer = greets ? .024 * Math.max(0, turn) ** 4 * attention : 0;
      matrix.set(x * p.width, lean * x + nod * z, z * p.width, p.x,
        0, p.height * (1 + .008 * Math.cos(2 * beat) + cheer), 0, 0,
        -z * p.width, -lean * z + nod * x, x * p.width, p.z,
        0, 0, 0, 1);
      const look = level < 2 ? (target - body) * attention + .32 * Math.sin(.68 * beat) * (1 - attention) : 0;
      const pitch = level < 2 ? -.082 + .095 * Math.sin(.79 * beat + p.phase) - .067 * attention : 0;
      batch.geometry.attributes.portrait.setXYZW(batch.count, look, pitch, scarf, crown);
      batch.setColorAt(batch.count, dyes[p.id]);
      batch.setMatrixAt(batch.count++, matrix);
      const side = greetingSide(p.style);
      if ((side || p.style === 5) && level < 2) {
        const arm = batches[p.style][4];
        if (side) {
          const welcome = greets && target ? T.MathUtils.smoothstep(cue, 57.4, 59) - T.MathUtils.smoothstep(cue, 61, 62.5) : 0;
          const raised = Math.max(welcome, Math.max(0, Math.sin(.31 * beat + p.phase)) ** 10);
          const angle = -.17 + .11 * Math.sin(.8 * beat) + raised * (-.17 + .21 * Math.sin(2.17 * beat));
          elbow.makeRotationX(2.48 * (1 - raised) + .18).multiply(gesture.makeRotationZ(side * angle));
          elbow.setPosition(.223 * side, .742, .105);
        } else {
          const sip = -.66 * listening ** 6;
          const c = Math.cos(sip), s = Math.sin(sip);
          elbow.set(1, 0, 0, 0, 0, c, -s, .683, 0, s, c, 0, 0, 0, 0, 1);
        }
        arm.geometry.attributes.portrait.setXYZW(arm.count, 0, 0, scarf, crown);
        arm.setColorAt(arm.count, dyes[p.id]);
        arm.setMatrixAt(arm.count++, matrix.multiply(elbow));
      }
    }
    for (const group of batches) for (const batch of group) {
      batch.visible = batch.count > 0;
      if (batch.visible) {
        const pose = batch.geometry.attributes.portrait as T.InstancedBufferAttribute;
        pose.clearUpdateRanges();
        pose.addUpdateRange(0, batch.count * 4);
        pose.needsUpdate = true;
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
