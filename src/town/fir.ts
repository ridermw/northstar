import * as T from 'three'
import { Batch, Frame, TownKit, texture } from './batches.ts'
import { randomStream, treeRadius } from './layout.ts'

export type Contact = { x: number; z: number; w: number; d: number; yaw: number }
type Lamp = readonly [across: number, along: number]

// Two wiring patterns. The same points place the bulbs and the warm pools
// baked into each spray, so every lit needle has a visible source beside it.
const wiring: Lamp[][] = [
  [[-0.05, 0.93], [0.17, 0.7], [-0.23, 0.61], [0.31, 0.42], [-0.09, 0.36]],
  [[0.09, 0.83], [-0.16, 0.75], [0.27, 0.56], [-0.32, 0.4]],
]

// Unit bough: the root is at z=0 and the tip at z=1. It arches off the trunk,
// its side twigs hang, and the last growth lifts again.
function boughHeight(u: number, t: number) {
  return 0.42 * Math.sin(Math.PI * t) + 0.24 * t ** 5 - 0.62 * Math.abs(2 * u) ** 1.5 * (1 - 0.4 * t)
}

// Paint needles rather than leaves: a spine, fingers with gaps between them,
// and short needles on both sides of every twig.
function foliage(seed: number, lamps: Lamp[]) {
  const random = randomStream(seed)
  const size = 512
  const pixels = new Uint8Array(size * size * 4)
  const glow = new Uint8Array(size * size * 4)
  // Coloured transparent texels stop the mipmaps from drawing black fringes.
  for (let p = 0; p < pixels.length; p += 4) pixels.set([46, 66, 46, 0], p)

  function dot(x: number, y: number, r: number, g: number, b: number) {
    const i = Math.round(x), j = Math.round(y)
    if (i < 1 || i >= size - 1 || j < 0 || j >= size) return
    const p = (j * size + i) * 4
    pixels.set([Math.min(255, r), Math.min(255, g), Math.min(255, b), 255], p)
    let warmth = 0
    for (const [u, t] of lamps) {
      const dx = (i / size - 0.5 - u) * 4.4, dy = (j / size - t) * 6.4
      warmth += Math.exp(-(dx * dx + dy * dy) / 0.13)
    }
    const lit = Math.min(1, warmth) * (0.45 + g / 260)
    glow.set([Math.min(255, 205 * lit), Math.min(255, 142 * lit), 58 * lit, 255], p)
  }
  function twig(x: number, y: number, dx: number, dy: number, needle: number, tone: number) {
    const length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length
    for (let s = 0; s < length; s += 1.7) {
      const u = s / length
      const cx = x + dx * u, cy = y + dy * u
      dot(cx, cy, 74 * tone, 62 * tone, 44 * tone)
      dot(cx + 1, cy, 60 * tone, 52 * tone, 38 * tone)
      for (const side of [-1, 1]) {
        const reach = needle * (0.6 + random() * 0.6) * (1 - 0.45 * u)
        const lean = 0.5 + random() * 0.45
        const nx = ux * lean - uy * side, ny = uy * lean + ux * side
        const shade = tone * (0.6 + random() * 0.65)
        for (let q = 0; q < reach; q++) {
          const k = shade * (0.68 + 0.5 * q / reach)
          dot(cx + nx * q, cy + ny * q, 80 * k, 124 * k, 78 * k)
        }
      }
      // Fine rime in broken runs; the larger pillows are real geometry.
      if (random() < 0.09) {
        const r = 1.5 + random() * 3.2
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
          if (i * i + j * j < r * r * (0.5 + random() * 0.6)) dot(cx + i, cy + j, 205, 219, 242)
        }
      }
    }
  }
  for (let i = 0; i < 34; i++) {
    const y = 8 + i * 13.8, t = y / size
    const side = i % 2 ? 1 : -1
    const outline = Math.min(1, 0.52 + t * 2) * (1 - t) ** 0.72
    const dx = side * 232 * outline * (0.76 + random() * 0.24)
    const dy = Math.min(size - y - 8, Math.abs(dx) * (0.62 + random() * 0.35))
    const tone = 0.76 + random() * 0.36
    for (let j = 1; j < 7; j++) {
      const u = j / 7, k = Math.abs(dx) * 0.33 * (1 - u * 0.7)
      const bend = j % 2 ? 1 : -1
      twig(256 + dx * u, y + dy * u, side * k * (bend > 0 ? 1 : 0.12), k * (bend > 0 ? 0.12 : 1),
        9, tone * (0.72 + random() * 0.4))
    }
    twig(256, y, dx, dy, 13, tone)
  }
  twig(256, 0, 0, 503, 16, 0.96)
  return { map: texture(pixels, size, size), emissiveMap: texture(glow, size, size) }
}

function boughGeometry() {
  const vertices = [], uv = [], indices = []
  const segments = 4
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    for (let j = -1; j <= 1; j++) {
      vertices.push(j / 2, boughHeight(j / 2, t), t)
      uv.push((j + 1) / 2, t)
      const v = i * 3 + j + 1
      if (i < segments && j < 1) indices.push(v, v + 3, v + 1, v + 3, v + 4, v + 1)
    }
  }
  return surface(vertices, indices, uv)
}

function surface(vertices: number[], indices: number[], uv: number[]) {
  const geometry = new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.computeVertexNormals()
  return geometry
}

// One soft blanket per bough. Its dome is thickest over the spine and sinks
// into the needles at the edge, where the mask frays between the fingers.
function snowGeometry() {
  const vertices: number[] = [], uv: number[] = [], indices: number[] = []
  const across = 4, along = 5
  for (let i = 0; i <= along; i++) for (let j = 0; j <= across; j++) {
    const t = 0.16 + 0.84 * i / along, u = (j / across - 0.5) * 0.96
    const edge = Math.max(0, 1 - (2.1 * u) ** 2) * Math.min(1, (1 - t) * 5) * Math.min(1, (t - 0.16) * 6)
    const lumps = 0.78 + 0.22 * Math.sin(t * 17 + u * 9) * Math.cos(u * 15)
    vertices.push(u, boughHeight(u, t) - 0.04 + 0.27 * edge ** 0.7 * lumps, t)
    uv.push(u + 0.5, t)
    const v = i * (across + 1) + j
    if (i < along && j < across) {
      indices.push(v, v + across + 1, v + 1, v + 1, v + across + 1, v + across + 2)
    }
  }
  return surface(vertices, indices, uv)
}

function snowMask(seed: number) {
  const random = randomStream(seed)
  const size = 256, field = new Float32Array(size * size)
  function clump(x: number, y: number, r: number) {
    for (let j = Math.max(0, Math.floor(y - r)); j < Math.min(size, y + r); j++) {
      for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(size, x + r); i++) {
        const k = 1 - ((i - x) ** 2 + (j - y) ** 2) / (r * r)
        if (k > 0) field[j * size + i] += k * k
      }
    }
  }
  for (let i = 0; i < 40; i++) clump(128 + (random() - 0.5) * 30, 50 + i * 4.6, 9 + random() * 13)
  // Fingers follow the forward sweep of the twigs, with bare gaps between.
  for (let i = 0; i < 19; i++) {
    const side = i % 2 ? 1 : -1, y = 40 + i * 9.6
    const reach = 104 * (1 - (y / size) ** 2) * (0.35 + random() * 0.75)
    for (let q = 0; q < 20; q++) {
      const u = q / 20
      clump(128 + side * reach * u, y + reach * u * 0.78, (13 - 9 * u) * (0.55 + random() * 0.7))
    }
  }
  // Grains caught by individual needles feather the outline.
  for (let i = 0; i < 900; i++) {
    const x = 128 + (random() + random() - 1) * 122, y = 30 + random() * 214
    const side = x < 128 ? -1 : 1, length = 2 + random() * 7
    for (let q = 0; q < length; q++) clump(x + side * q * 0.8, y + q, 1.3 + random() * 1.1)
  }
  const pixels = new Uint8Array(size * size * 4)
  for (let i = 0; i < field.length; i++) {
    const body = Math.min(1, field[i] * 0.62), shade = 0.5 + 0.47 * body + random() * 0.03
    pixels.set([243 * shade, 248 * shade, 255 * Math.min(1, shade + 0.03), 255 * body], i * 4)
  }
  return texture(pixels, size, size)
}

// Wind strips a different part of every load. Mirroring and eroding the mask
// per instance avoids repeated pads without another texture or draw call.
function settledSnow(map: T.Texture) {
  const material = new T.MeshLambertMaterial({
    map, alphaTest: 0.24, alphaToCoverage: true, side: T.DoubleSide, emissive: 0x181a1f,
  })
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 load;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vec3 seat = instanceMatrix[3].xyz;
        float side = fract(sin(dot(seat, vec3(12.99, 78.23, 37.72))) * 4375.5);
        if (side > 0.5) vMapUv.x = 1.0 - vMapUv.x;
        load = vec3(uv * vec2(6.0, 8.0) + seat.xz * 3.7 + seat.y, side);`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 load;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        // From the ridge the loads settle into the needles, not white stripes.
        float ridge = smoothstep(120.0, 330.0, vViewPosition.z);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.34, 0.35, 0.38), ridge);
        diffuseColor.a -= 0.16 * ridge;
        float wind = sin(load.x + 1.7 * sin(load.y * 0.7)) * sin(load.y + 1.3 * sin(load.x * 0.8));
        diffuseColor.a -= 0.1 + 0.34 * wind + 0.2 * fract(load.z * 7.3);`)
  }
  return material
}

// Mouth-blown glass: a dark body, a cool sky rim, the snow below and several
// small warm reflections from neighbouring bulbs.
function blownGlass() {
  return new T.ShaderMaterial({
    vertexShader: `
      varying vec3 facing;
      varying vec3 eye;
      varying vec3 pigment;
      void main() {
        mat4 mv = modelViewMatrix * instanceMatrix;
        vec4 p = mv * vec4(position, 1.0);
        facing = normalize(mat3(mv) * normal);
        eye = -p.xyz;
        pigment = instanceColor;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 facing;
      varying vec3 eye;
      varying vec3 pigment;
      float spark(vec3 r, vec3 d, float power) {
        return pow(max(0.0, dot(r, normalize(d))), power);
      }
      void main() {
        vec3 n = normalize(facing), v = normalize(eye);
        vec3 r = reflect(-v, n);
        float fresnel = pow(1.0 - max(0.0, dot(n, v)), 3.0);
        vec3 color = pigment * (0.14 + 0.42 * smoothstep(-0.7, 0.8, n.y));
        color += pigment * 0.38 * smoothstep(-0.1, -0.75, r.y);
        color += mix(pigment, vec3(0.45, 0.58, 0.8), 0.55) * fresnel * 0.42;
        vec3 warm = vec3(1.0, 0.72, 0.38);
        color += warm * (spark(r, vec3(-0.6, 0.62, 0.55), 130.0) * 1.5
          + spark(r, vec3(0.75, 0.2, 0.5), 220.0) + 0.6 * spark(r, vec3(0.3, -0.5, 0.7), 260.0)
          + 0.16 * spark(r, vec3(-0.6, 0.62, 0.55), 9.0));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

function compassStar(kit: TownKit) {
  const points = [], colors = []
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * i / 8, next = a + Math.PI / 8
    const radius = (n: number) => n % 2 ? 0.25 : n % 4 ? 1.35 : n % 16 ? 2.1 : 3.35
    for (const side of [-1, 1]) {
      points.push(0, 0, side * 0.36, Math.sin(a) * radius(i), Math.cos(a) * radius(i), 0,
        Math.sin(next) * radius(i + 1), Math.cos(next) * radius(i + 1), 0)
      const gold = i % 2 ? [1, 0.47, 0.06] : [1, 0.87, 0.54]
      colors.push(1, 1, 0.86, ...gold, ...gold)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const star = kit.batch(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false }))
  star.add(0xffffff, 0, 79.7, 0, 1, 1, 1)
  star.add(0xffffff, 0, 79.7, 0, 0.8, 1, 1, Math.PI / 2)
  for (const z of [-0.4, 0.4]) kit.light(0, 79.7, z, 15.5)
}

// An old alpine fir: the skirt holds the edge of the 18 m reserve while the
// crown draws in towards the leader, so the base reads broad.
export function spread(y: number) {
  const t = Math.min(1, y / 79)
  return 0.35 + 16.95 * (1 - t) ** (0.56 + 0.86 * t) + 0.35 * Math.max(0, 1 - y / 17)
}

// Great limbs push out on different sides at different heights, with hollows
// between them. Boughs and light strings share this outline.
function limb(angle: number, y: number) {
  const free = Math.min(1, spread(y) / 7) * Math.min(1, y / 9)
  return free * (0.85 * Math.sin(2 * angle + y * 0.17) + 0.7 * Math.sin(3 * angle - y * 0.29 + 1.3)
    + 0.55 * Math.sin(y * 0.61 + 1.7 * Math.sin(angle + 0.8)) - 0.35)
}

type Spray = { y: number; z: number; w: number; h: number; d: number; pitch: number }

// Point on a placed spray, in its frame. Lamps and hooks use the same curve
// as the geometry and cannot drift away from the needles.
function onSpray(s: Spray, u: number, t: number, lift: number) {
  const y = boughHeight(u, t) * s.h + lift, z = t * s.d
  const c = Math.cos(s.pitch), k = Math.sin(s.pitch)
  return [u * s.w, s.y + y * c - z * k, s.z + y * k + z * c] as const
}

// Long strings slung between boughs. Every string has its own length, slope
// and sag; it dips behind the tips and loses short runs in the needles.
function swags(kit: TownKit, seed: number) {
  const random = randomStream(seed + 780)
  const strings = 19
  for (let n = 0; n < strings; n++) {
    const base = 3.4 + 71 * ((n + random() * 0.9) / strings) ** 1.12
    const start = n * 2.4 + random() * 0.9
    const arc = Math.min(4.6, (15 + random() * 17) / spread(base))
    const slope = (random() - 0.35) * 4.2 * Math.min(1, spread(base) / 6)
    const dips = 1 + Math.floor(random() * 3)
    const sag = (0.9 + random() * 1.7) * Math.min(1, spread(base) / 6)
    const phase = random() * 6
    let along = random()
    const length = arc * spread(base)
    while (along < length) {
      const u = along / length, a = start + u * arc
      const y = base + slope * (0.5 - u) - sag * Math.abs(Math.sin(Math.PI * dips * u)) ** 0.8
      const weave = Math.sin(along * 0.9 + phase) + 0.6 * Math.sin(along * 2.3 + phase * 2)
      along += 0.62 + random() * 0.5
      if (y < 1 || y > 77.5 || Math.sin(along * 0.47 + phase * 3) < -0.72) continue
      const r = Math.min(treeRadius - 0.3, spread(y) + limb(a, y) + 0.1 + 0.42 * weave * Math.min(1, spread(y) / 5))
      kit.light(Math.sin(a) * r, y + 0.12 * weave, Math.cos(a) * r,
        random() < 0.13 ? 2.65 + random() * 0.3 : 1.95 + random() * 0.55)
    }
  }
}

// A few broad sweeps cross the whole face of the tree. Double strands swell and
// thin along each one, so gold gathers in places and dissolves into needles.
function sweeps(kit: TownKit, seed: number) {
  const random = randomStream(seed + 1291)
  for (let n = 0; n < 8; n++) {
    const base = 5 + 62 * ((n + random() * 0.8) / 8) ** 1.1
    const start = n * 2.4 + 0.6 + random(), hand = random() < 0.68 ? 1 : -1
    const arc = Math.min(3.6, (20 + random() * 16) / spread(base))
    const climb = (3.5 + random() * 5) * Math.min(1, spread(base) / 7)
    const phase = random() * 6, length = arc * spread(base)
    for (let along = 0; along < length;) {
      const u = along / length, body = Math.sin(Math.PI * u) ** 0.5
      const a = start + hand * u * arc
      const swell = body * (0.55 + 0.45 * Math.sin(along * 0.52 + phase))
      const y = base + climb * (u * u - 0.3) - 0.5 * Math.abs(Math.sin(along * 0.45 + phase))
      along += 0.55 + random() * 0.5 + 0.5 * (1 - swell)
      if (y < 1 || y > 76 || swell < 0.1) continue
      const lift = (random() - 0.5) * 1.5 * swell
      const r = Math.min(treeRadius - 0.3, spread(y + lift) + limb(a, y + lift) - 0.35 + 0.4 * Math.sin(along * 1.1 + phase))
      kit.light(Math.sin(a) * r, y + lift, Math.cos(a) * r, 2.05 + swell * (0.35 + random() * 0.55))
    }
  }
}

// Single bulbs on the outer boughs, spaced by the golden angle and jittered.
// They read as separate points from the ridge, right up to the leader.
function pinpoints(kit: TownKit, seed: number) {
  const random = randomStream(seed + 1607), count = 760
  for (let i = 0; i < count; i++) {
    const y = 1.6 + 76 * (1 - Math.sqrt(1 - (i + random()) / count))
    const a = i * 2.399963 + (random() - 0.5) * 0.5
    const r = Math.min(treeRadius - 0.3, spread(y) + limb(a, y) - 0.1 + random() * 0.4)
    const size = 2.52 + random() * 0.4
    // Hollows between the limbs stay dark, and the skirt is sparser still.
    const hollow = Math.sin(3 * a + y * 0.21) + Math.sin(5 * a - y * 0.33 + 2)
    if (hollow < -0.75 || (y < 13 && random() < 0.3)) continue
    kit.light(Math.sin(a) * r, y, Math.cos(a) * r, size)
  }
  // The lower half carries richer gold in small families along single boughs.
  // Each family has one strong bulb; whole boughs between them stay dark.
  for (let i = 0; i < 74; i++) {
    const y = 3 + 37 * random() ** 1.15, a = i * 2.399963 + random()
    if (Math.sin(3 * a + y * 0.21) + Math.sin(5 * a - y * 0.33 + 2) < -0.2) continue
    for (let j = 0; j < 4; j++) {
      const turn = a + (j - 1.5) * 0.055 + (random() - 0.5) * 0.03, drop = y - 0.35 * j + random() * 0.5
      const r = Math.min(treeRadius - 0.3, spread(drop) + limb(turn, drop) + 0.15)
      kit.light(Math.sin(turn) * r, drop, Math.cos(turn) * r, j === 1 ? 2.96 : 2.05 + random() * 0.4)
    }
  }
}

function gifts(kit: TownKit, seed: number, snow: Batch) {
  const contacts: Contact[] = []
  const random = randomStream(seed + 551)
  const bow = kit.batch(new T.TorusGeometry(0.13, 0.034, 3, 8))
  const wraps = [0xa51a29, 0x1f5b43, 0xc9a35c, 0xe6dcc8, 0x6d1826, 0x27476f]
  const ribbons = [0xf0d9a0, 0xd9b25a, 0x8f1a26, 0xa51a29, 0xf3e6c8, 0xe9e4da]
  // Uneven family piles tucked half beneath the lowest tips.
  for (let pile = 0; pile < 15; pile++) {
    const angle = (pile + (random() - 0.5) * 0.7) * 2 * Math.PI / 15
    const count = 2 + Math.floor(random() * 3)
    for (let i = 0; i < count; i++) {
      const w = 0.6 + random() * 0.75, d = 0.55 + random() * 0.6
      const h = random() < 0.3 ? 0.28 + random() * 0.14 : 0.5 + random() * 0.7
      const f = new Frame(kit, 0, 0, 0, angle + (i - (count - 1) / 2) * 0.088)
        .at(0, 0, 15.75 + random() * 1.15, (random() - 0.5) * 1.3)
      contacts.push({ x: f.x, z: f.z, w, d, yaw: f.yaw })
      const style = Math.floor(random() * wraps.length)
      const paper = wraps[style], ribbon = ribbons[style]
      f.box(paper, 0, h / 2, 0, w, h, d)
      // Folded lid and flat satin bands stand just proud of the paper.
      f.box(paper, 0, h - 0.05, 0, w + 0.045, 0.11, d + 0.045)
      f.box(ribbon, 0, h / 2, 0, 0.1, h + 0.025, d + 0.065)
      f.box(ribbon, 0, h / 2, 0, w + 0.065, h + 0.025, 0.1)
      for (const side of [-1, 1]) {
        f.put(bow, ribbon, 0.15 * side, h + 0.1, 0, 1.25, 0.8, 1.9, side * 0.42)
        f.box(ribbon, 0.13 * side, h + 0.025, 0.13, 0.08, 0.02, 0.3)
      }
      f.box(ribbon, 0, h + 0.07, 0, 0.1, 0.1, 0.12)
    }
  }
  // Low drifts bury the outer twigs and seat the tree in the square.
  for (let i = 0; i < 46; i++) {
    const f = new Frame(kit, 0, 0, 0, i * 2.4 + random()).at(0, 0, 11.8 + random() * 3, random() * 6)
    f.put(snow, 0xc3cbdc, 0, 0, 0, 3.6 + random() * 3, 0.24 + random() * 0.26, 2.6 + random() * 2)
  }
  return contacts
}

export function greatFir(kit: TownKit, seed: number) {
  const random = randomStream(seed + 104)
  const decor = randomStream(seed + 392)
  const geometry = boughGeometry()
  const sprays = wiring.map((lamps, i) => kit.batch(i ? geometry.clone() : geometry, new T.MeshLambertMaterial({
    ...foliage(seed + i * 97, lamps), side: T.DoubleSide, alphaTest: 0.36, alphaToCoverage: true, emissive: 0xffffff, emissiveIntensity: 1.5, color: 0xa9b3a6,
  })))
  const unlit = kit.batch(geometry.clone(), new T.MeshLambertMaterial({
    map: foliage(seed + 311, []).map, side: T.DoubleSide, alphaTest: 0.36, alphaToCoverage: true, emissive: 0x0b0803, color: 0xa9b3a6,
  }))
  const snow = kit.batch(snowGeometry(), settledSnow(snowMask(seed + 71)))
  const glass = kit.batch(new T.SphereGeometry(0.5, 8, 5), blownGlass())
  kit.needles.add(0x07110d, 0, 37, 0, 21, 74, 21)

  function place(f: Frame, s: Spray, tint: number, lit: boolean, load: number) {
    const pattern = Math.floor(decor() * wiring.length)
    f.put(lit ? sprays[pattern] : unlit, tint, 0, s.y, s.z, s.w, s.h, s.d, 0, s.pitch)
    if (load > 0) {
      const across = 0.62 + load * 0.34, thick = s.h * (0.7 + 0.45 * load)
      f.put(snow, lit ? 0xf4e8d6 : 0xdce5f5, 0, s.y + (s.h - thick) * 0.42, s.z, s.w * across, thick, s.d, 0, s.pitch)
    }
    if (!lit) return
    for (const [u, t] of wiring[pattern]) {
      if (s.d < 2.4 && Math.abs(u) > 0.2) continue
      const [x, y, z] = onSpray(s, u, t, 0.13)
      if (y > 0.2) f.light(x, y, z, 1 + decor() ** 2 * 0.6)
    }
  }

  let y = 0.35, level = 0
  while (y < 76.6) {
    const t = y / 79
    // Every other whorl is recessed, leaving shadow beneath each outer shelf.
    const inner = level % 2 === 1
    const radius = spread(y) * (inner ? 0.86 : 1)
    const count = Math.max(5, Math.round(radius * 2 * Math.PI / (3.15 - t * 1.35)))
    const phase = level * 2.4 + random()
    for (let b = 0; b < count; b++) {
      const angle = phase + Math.PI * 2 * (b + 0.5 * (random() - 0.5)) / count
      const f = new Frame(kit, 0, 0, 0, angle)
      const lobe = Math.sin(7 * angle - y * 0.41)
      const tip = Math.min(treeRadius - 0.45, radius + limb(angle, y) + (0.35 * lobe + random() * 2.3 - 1.1) * Math.min(1, radius / 6))
      const length = Math.min(tip * 0.97, 5.4 + random() * 2.3)
      const width = Math.min(4.7, length * (0.58 + random() * 0.16))
      const pitch = 0.62 - 0.3 * t + (random() - 0.5) * 0.24 - (level === 0 ? 0.24 : 0)
      const sag = 0.22 * length * (0.75 + random() * 0.5)
      const tipY = y + (level === 0 ? random() * 0.35 : (random() - 0.5) * 1.15)
      const s: Spray = { y: 0, z: tip - length * Math.cos(pitch), w: width, h: sag, d: length, pitch }
      s.y = Math.min(78.4, tipY + length * Math.sin(pitch))
      // Whole neighbourhoods of the tree stay unlit, not alternating bulbs.
      const patch = Math.sin(2 * angle + y * 0.31) + Math.sin(5 * angle - y * 0.19 + 1.4)
      const lit = decor() < 0.56 + patch * 0.3 + 0.22 * Math.max(0, 1 - y / 16)
      const load = random() < (inner ? 0.14 : 0.52 + 0.2 * Math.sin(4 * angle + y * 0.5)) ? random() : 0
      place(f, s, inner ? 0xa9b8ad : random() < 0.5 ? 0xe4f2e0 : 0xf6f0d2, lit, load)
      for (const side of [-1, 1]) {
        const [x, sy, z] = onSpray(s, side * 0.13, 0.36 + random() * 0.1, -0.12)
        const d = length * (0.44 + random() * 0.13)
        const yaw = side * (0.42 + random() * 0.25)
        const twig: Spray = { y: 0, z: 0, w: d * 0.72, h: d * 0.24, d, pitch: pitch + 0.13 + random() * 0.24 }
        place(f.at(x, sy, z, yaw), twig, inner ? 0x9cad9f : 0xd6e6d0, decor() < 0.2 + patch * 0.17,
          !inner && random() < 0.3 ? random() * 0.7 : 0)
      }
      // The shoulders carry a second pair near the tip, turned further outward,
      // so the profile ends in separate feathered fingers.
      if (!inner && y > 12 && y < 63 && random() < 0.72) for (const side of [-1, 1]) {
        const [x, sy, z] = onSpray(s, side * 0.16, 0.6 + random() * 0.12, -0.08)
        const d = length * (0.3 + random() * 0.12)
        const finger: Spray = { y: 0, z: 0, w: d * 0.8, h: d * 0.26, d, pitch: pitch + 0.05 + random() * 0.35 }
        const yaw = side * (0.7 + random() * 0.4)
        const reach = Math.hypot(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d) + finger.w / 2
        if (reach < treeRadius - 0.3) place(f.at(x, sy, z, yaw), finger, 0xdcead4, false, random() < 0.2 ? random() * 0.5 : 0)
      }
      // A steep hanging spray closes the underside and gives each shelf depth.
      const [, uy, uz] = onSpray(s, 0, 0.5, -0.2)
      const d = length * 0.5
      f.put(unlit, 0x82958a, 0, uy, uz, width * 0.86, d * 0.2, d, 0, 1.12 + random() * 0.2)

      if (tipY > 1.7 && tip > 1.4 && !inner && decor() < 0.5) {
        const size = 0.42 + decor() ** 2 * 0.5
        const [x, oy, z] = onSpray(s, (decor() - 0.5) * 0.16, 0.95, 0)
        // Wire, gilded cap and glass share one plumb line.
        f.box(0xc79a4e, x, oy - 0.09, z, 0.025, 0.22, 0.025)
        f.box(0xd8ad5e, x, oy - 0.22, z, size * 0.22, 0.09, size * 0.22)
        const pick = decor()
        f.put(glass, pick < 0.56 ? 0xb80d1c : pick < 0.84 ? 0xd99a3c : 0xd8cdbb,
          x, oy - 0.24 - size / 2, z, size, size, size)
      }
    }
    y += (inner ? 2.35 : 1.45) * (1 - 0.42 * t)
    level++
  }
  swags(kit, seed)
  sweeps(kit, seed)
  pinpoints(kit, seed)
  compassStar(kit)
  return gifts(kit, seed, kit.banks)
}
