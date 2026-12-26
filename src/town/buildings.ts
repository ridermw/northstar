import * as T from 'three'
import { Batch, Frame, TownKit, openBox, texture, winterRoof } from './batches.ts'
import { physical } from './finish.ts'
import type { Contact } from './fir.ts'
import { annexLots, clearOfInlet, marketLots, randomStream, streetLamps, townLots } from './layout.ts'
import { northLanterns, northTerraces } from './district.ts'
import { Winter } from './winter.ts'

const snow = 0xf1f6ff, oak = 0x4e3028, slate = 0x29364b, brass = 0xeeb65b
const stucco = [0xa98a6c, 0x8f6650, 0x78443a, 0x85827d, 0x846a52, 0xa6967f, 0x46595a, 0x5b3d34, 0x6b3d34]
const shutters = [0x7a2427, 0x255345, 0x52413b, 0x274257]
const glass = [0xffb460, 0xffcf81, 0xffe3ad, 0xf68742, 0xec9d5b, 0xffc070, 0xe18a47]
const farWalls = [0x6b5646, 0x57413a, 0x4d3330, 0x5b5b60, 0x3d4a50, 0x6d3a31]
const farRoofs = [0x8b99b0, 0xa9b6ca, 0xbcc8da, 0x6f7d93]
// A hall lamp behind a closed door, a banked stove, a nearly drawn curtain.
const embers = [0x7d4326, 0x6b3c28, 0x8a5130, 0x59352a]
const roofTints = [0x8494af, 0xa3b1c8, 0xb8c5d9, 0xcbd4e6, 0x73839a, 0x66758c]

// The sash bars, drapery and warm interior share a single textured quad.
function sash() {
  const pixels = new Uint8Array(64 * 96 * 4)
  for (let y = 0; y < 96; y++) for (let x = 0; x < 64; x++) {
    const edge = Math.min(x, 63 - x), v = y / 96
    const frame = edge < 4 || y < 5 || y > 90
    const muntin = Math.abs(x - 31.5) < 1.5 || Math.abs(y - 58) < 2 || Math.abs(y - 31) < 1.5
    const curtain = edge < 8 + 29 * (v - 0.36) ** 2
    const shade = frame ? 38 : muntin ? 66 : curtain ? 133 + 37 * Math.sin(x * 2) : 255 - 82 * v ** 3
    pixels.set([shade, shade * (0.85 + v * 0.15), shade * (0.65 + v * 0.35), 255], (64 * y + x) * 4)
  }
  return texture(pixels, 64, 96)
}

// Rooms differ in blinds, lamp height and warmth. Once a sash is only a few
// pixels wide its bars average away, so the lamp carries the distant view.
function litRooms() {
  const material = new T.MeshBasicMaterial({ map: sash() })
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 room;\nvarying vec2 home;\nvarying float shore;\nvarying float west;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 seat = instanceMatrix[3].xyz;
        room = fract(sin(vec2(dot(seat, vec3(12.99, 78.23, 37.72)), dot(seat, vec3(39.35, 11.14, 83.16)))) * 4375.5);
        // Households share a mood over about a plot; the square is busiest.
        shore = step(seat.z, -150.0);
        west = (1.0 - smoothstep(-80.0, -50.0, seat.x)) * smoothstep(-5.0, 20.0, seat.z) * (0.4 + 0.6 * step(0.35, room.x));
        home = vec2(0.5 + 0.5 * sin(seat.x * 0.31 + 2.0 * sin(seat.z * 0.23)), 1.0 - smoothstep(60.0, 112.0, length(seat.xz)));`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 room;\nvarying vec2 home;\nvarying float shore;\nvarying float west;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 texels = fwidth(vMapUv) * vec2(64.0, 96.0);
        float far = smoothstep(3.0, 16.0, max(texels.x, texels.y));
        float lit = step(vColor.b * 1.35, vColor.r);
        float lamp = 1.0 - smoothstep(0.0, 0.62, length((vMapUv - vec2(0.28 + 0.44 * room.y, 0.36)) * vec2(0.8, 1.0)));
        float blind = step(0.62, room.y) * smoothstep(-0.01, 0.01, vMapUv.y - 0.35 - 0.5 * room.x);
        float close = (0.62 + 0.85 * lamp) * (1.0 - 0.52 * blind);
        float distant = 0.28 + 2.1 * room.x * room.x * room.x + 0.4 * room.y;
        vec3 hue = mix(vec3(1.0, 0.8, 0.52), vec3(1.0, 1.02, 0.95), smoothstep(0.35, 0.95, room.x));
        // Outer rooms run from firelight through tallow to a rare pale lamp,
        // most of them low. Rooms by the square stay bright and golden.
        float rare = smoothstep(0.86, 0.9, room.y);
        vec3 fire = mix(vec3(1.0, 0.66, 0.42), vec3(1.0, 1.08, 1.05), smoothstep(0.25, 0.75, home.x * 0.55 + room.x * 0.45));
        fire = mix(fire, vec3(0.86, 1.12, 1.75), rare);
        float quiet = 0.56 + 0.5 * home.x * room.y + 0.75 * room.x * room.x * room.x + 0.25 * rare;
        vec3 mood = mix(fire * quiet, vec3(1.12, 1.16, 1.12), home.y);
        // The crowded quarter below the clock hall keeps more of its lamps up.
        mood = mix(mood, vec3(1.5, 1.42, 1.2), west * 0.85);
        // The far shore is seen through half a kilometre of haze.
        mood = mix(mood, vec3(1.5, 1.45, 1.3) + 1.6 * room.x, shore);
        diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(close), distant * hue, far) * mood, lit);`)
  }
  return material
}

function masonry(seed: number) {
  const random = randomStream(seed)
  const pixels = new Uint8Array(256 * 256 * 4)
  for (let row = 0; row < 32; row++) for (let col = 0; col < 16; col++) {
    const base = 195 + random() * 45
    for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) {
      const value = x && y ? base + random() * 15 : 161
      const u = (col * 16 + x + (row % 2) * 8) % 256
      pixels.set([value, value, value, 255], ((row * 8 + y) * 256 + u) * 4)
    }
  }
  return texture(pixels, 256, 256)
}

// Half a gable at each end. The two sides scale separately around the ridge.
function gableEnds() {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([
    0, 0, 0.5, 1, 0, 0.5, 0, 1, 0.5,
    1, 0, -0.5, 0, 0, -0.5, 0, 1, -0.5,
  ], 3))
  g.computeVertexNormals()
  return g
}

// Hipped roofs shed snow on all sides. Split vertices at the hips for a crisp
// ridge, with a dark fascia and a little more snow towards the eaves.
function hipRoof(kit: TownKit) {
  const vertices = [], shades = []
  for (let i = 0; i < 4; i++) {
    const x = i < 2 ? -0.5 : 0.5, z = i === 0 || i === 3 ? -0.5 : 0.5
    const a = [x, 0, z], b = i % 2 ? [-x, 0, z] : [x, 0, -z]
    const u = [0, 1, z * 0.43], v = [0, 1, -z * 0.43]
    vertices.push(...a, ...b, ...u)
    shades.push(1, 1, 0.72)
    if (!(i % 2)) {
      vertices.push(...u, ...b, ...v)
      shades.push(0.72, 1, 0.72)
    }
    const c = [x, -0.11, z], d = [b[0], -0.11, b[2]]
    vertices.push(...a, ...c, ...b, ...b, ...c, ...d)
    shades.push(0.14, 0.06, 0.14, 0.14, 0.06, 0.06)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(shades.flatMap(k => [k, k, k]), 3))
  geometry.computeVertexNormals()
  return kit.batch(geometry, winterRoof(true))
}

function roof(f: Frame, gables: Batch, width: number, depth: number, eave: number,
              rise: number, color: number, overhang = 0.56, tint = snow, ridge = 0) {
  for (const side of [1, -1]) {
    const slope = f.at(ridge, 0, 0, side === 1 ? 0 : Math.PI)
    const run = width / 2 - side * ridge, half = run + overhang
    const angle = Math.atan2(rise, run)
    slope.put(gables, color, 0, eave, 0, run, rise, depth)
    slope.put(f.kit.roofs, tint, half / 2, eave + rise - half * rise / run / 2 + 0.16, 0,
      half / Math.cos(angle) + 0.35, 0.66, depth + overhang * 2 + 0.09, -angle)
    if (depth > 5) slope.at(half + 0.17, eave - overhang * rise / run - 0.22, 0, Math.PI / 2)
      .put(f.kit.ice, 0xffffff, 0, 0, 0, depth + overhang * 2, 0.72, 1)
  }
}

// Two plain snow slabs over a gable: the cheap roof for secondary volumes.
function slabRoof(f: Frame, gables: Batch, w: number, d: number, eave: number, rise: number, wall: number, tint: number) {
  const run = w / 2, half = run + 0.32, angle = Math.atan2(rise, run)
  for (const yaw of [0, Math.PI]) {
    const slope = f.at(0, 0, 0, yaw)
    slope.put(gables, wall, 0, eave, 0, run, rise, d)
    slope.box(tint, half / 2, eave + rise - half * rise / run / 2 + 0.12, 0, half / Math.cos(angle) + 0.16, 0.36, d + 0.7, -angle)
  }
}

// Lower gables and shed dormers grow out of the main roof at different heights,
// so one house reads as several overlapping roofs.
function rooftops(f: Frame, gables: Batch, panes: Batch, w: number, d: number, eave: number, rise: number,
                  ridge: number, wall: number, tint: number, dark: number, cross: number, own: () => number) {
  for (const side of [-1, 1]) {
    const run = w / 2 - side * ridge, face = f.at(ridge, 0, 0, side * Math.PI / 2)
    if (side !== cross && own() < 0.62) {
      const wide = Math.min(d * 0.42, 2.6 + own() * 1.5), lift = 0.3 + own() * 0.9
      const high = Math.min(rise * 0.94 - lift, wide * (0.55 + own() * 0.35))
      if (high < 0.8) continue
      const wing = face.at((own() - 0.5) * (d - wide) * 0.8, 0, run / 2 + 0.2)
      wing.box(wall, 0, eave + lift / 2 - 0.4, 0, wide, lift + 0.8, run)
      slabRoof(wing, gables, wide, run, eave + lift, high, wall, tint)
      windowPane(wing.at(0, 0, run / 2), panes, 0, eave + lift + high * 0.2, wide * 0.3, 1.15, own, false, dark)
    } else if (rise > 2.6) {
      const count = 1 + Math.floor(own() * 2)
      for (let j = 0; j < count; j++) {
        const at = face.at(((j + 0.5) / count - 0.5) * d * 0.7 + own() - 0.5, eave + rise * 0.42, run * 0.5)
        at.box(wall, 0, 0.5, 0, 1.3, 1.3, 1.7)
        at.box(tint, 0, 1.27, 0.1, 1.65, 0.28, 2.1)
        windowPane(at.at(0, 0, 0.85), panes, 0, 0.62, 0.85, 0.8, own, false, dark)
      }
    }
  }
}

// Free-standing infill. A second volume at right angles breaks up the block.
function cottage(kit: TownKit, lot: ReturnType<typeof annexLots>[number], gables: Batch, panes: Batch,
                 bricks: Batch, winter: Winter, random: () => number) {
  const across = lot.halfX > lot.halfZ
  const f = new Frame(kit, lot.x, 0, lot.z, (across ? Math.PI / 2 : 0) + (random() < 0.5 ? Math.PI : 0))
  const w = Math.min(lot.halfX, lot.halfZ) * 2 - 1.1, d = Math.max(lot.halfX, lot.halfZ) * 2 - 1.1
  const h = random() < 0.4 ? 4.9 + random() * 0.8 : 2.6 + random() * 0.8, rise = w * (0.48 + random() * 0.4)
  const wall = stucco[Math.floor(random() * stucco.length)], tint = roofTints[Math.floor(random() * roofTints.length)]
  const dark = random() < 0.17 ? 0.75 : 0.2
  winter.foundation(f, w, d, false)
  f.put(random() < 0.35 ? bricks : kit.boxes, wall, 0, h / 2, 0, w, h, d)
  slabRoof(f, gables, w, d, h, rise, wall, tint)
  const wing = f.at(w * 0.22, 0, (random() - 0.5) * d * 0.4, Math.PI / 2), low = h * (0.8 + random() * 0.25)
  slabRoof(wing, gables, d * 0.42, w * 0.6, low, rise * 0.62, wall, tint)
  f.put(bricks, 0x7d4035, -w * 0.18, h + rise * 0.7, d * 0.24, 0.52, rise + 0.6, 0.52)
  f.box(snow, -w * 0.18, h + rise * 1.2 + 0.35, d * 0.24, 0.66, 0.16, 0.66)
  for (const yaw of [0, Math.PI]) {
    const face = f.at(0, 0, 0, yaw), flank = f.at(0, 0, 0, yaw + Math.PI / 2)
    for (let y = 1.35; y < h; y += 2.35) for (const side of [-1, 1]) {
      windowPane(face.at(0, 0, d / 2), panes, side * w * 0.23, y, 0.72, 1.05, random, false, dark)
      windowPane(flank.at(0, 0, w / 2), panes, side * d * 0.24, y, 0.72, 1.05, random, false, dark)
    }
    windowPane(face.at(0, 0, d / 2), panes, 0, h + rise * 0.3, 0.6, 0.8, random, false, dark)
  }
  if (dark < 0.8) {
    winter.spill(f, 0, d / 2 + 0.6, 6, 6, 0xb06a30)
    // Door lanterns on both ends carry the lit lanes into the crowded blocks.
    for (const side of [-1, 1]) f.light(w * 0.1, 2.35, side * (d / 2 + 0.3), 2.6)
  }
}

// A tall cross-gable breaks the eaves of selected houses: jettied timber,
// carved barge boards, paired sashes and one small attic light.
function crossGable(flank: Frame, gables: Batch, panes: Batch, winter: Winter, x: number, w: number,
                    eave: number, rise: number, reach: number, wall: number, wood: number, tint: number,
                    random: () => number) {
  const f = flank.at(x, 0, 0)
  const body = 1.5 + random() * 0.7
  f.box(wall, 0, eave + body / 2 - 0.9, -reach / 2 + 0.38, w, body + 1.8, reach)
  roof(f.at(0, 0, -reach / 2 + 0.38), gables, w, reach, eave + body, rise, wall, 0.34, tint)
  const face = f.at(0, 0, 0.38)
  const pitch = Math.atan2(rise, w / 2), length = Math.hypot(w / 2, rise)
  for (const side of [-1, 1]) {
    face.box(wood, side * w / 4, eave + body + rise / 2 - 0.12, 0.36, length + 0.2, 0.25, 0.16, -side * pitch)
    face.box(wood, side * (w / 2 - 0.1), eave + body / 2 - 0.9, 0.05, 0.2, body + 1.8, 0.16)
    face.box(wood, side * w * 0.34, eave - 2, -0.12, 0.17, 0.95, 0.24, side * 0.5)
    windowPane(face, panes, side * w * 0.21, eave + body * 0.36 - 0.2, w * 0.31, body + 0.35, random, true)
  }
  face.box(wood, 0, eave + body + 0.05, 0.08, w, 0.22, 0.2)
  face.box(wood, 0, eave - 1.72, 0.03, w + 0.16, 0.24, 0.24)
  face.box(wood, 0, eave + body + rise * 0.66, 0.06, 0.16, rise * 0.62, 0.14)
  if (rise > 2) windowPane(face, panes, 0, eave + body + rise * 0.24, 0.72, rise * 0.34, random, false, 0)
  face.box(wood, 0, eave + body + rise + 0.1, 0.4, 0.15, 1.5, 0.16)
  winter.wash(face, 0, eave - 2.4, w + 2, 3.4)
}

function windowPane(f: Frame, panes: Batch, x: number, y: number, w: number, h: number,
                    random: () => number, prominent = false, dark = 0.23) {
  // The darker a household, the more of its remaining rooms are only embers.
  // Beyond the lanes more rooms are empty. This reads the position, not the
  // stream, so darkening a window never rebuilds the house next door.
  const roll = random(), lit = prominent || roll > dark
  const outer = Math.min(1, Math.max(0, (Math.hypot(f.x, f.z) - 78) / 45))
  const vacant = !prominent && Math.abs(Math.sin(f.x * 12.99 + f.z * 78.23 + x * 37.7 + y * 9.1) * 4375.5) % 1 < outer * 0.15
  const dim = !prominent && lit && roll < dark * 1.45 + 0.03
  const shades = dim ? embers : glass
  const shade = lit ? shades[Math.floor(random() * shades.length)] : 0x222e42
  const color = vacant ? 0x222e42 : shade
  f.put(panes, color, x, y, 0.08, w, h, 1)
  if (lit && !dim && !vacant) f.light(x, y - h * 0.12, 0.21, -w * (3.7 - 1.7 * outer))
  if (prominent) {
    f.box(0xcead7d, x, y - h / 2, 0.13, w + 0.24, 0.18, 0.4)
    f.box(snow, x, y - h / 2 + 0.12, 0.16, w + 0.17, 0.1, 0.37)
    f.light(x, y - h / 2 + 0.12, 0.41, -w * 2.28)
  }
}

function doorway(f: Frame, panes: Batch, paint: number) {
  f.box(oak, 0, 1.45, 0.11, 1.93, 2.9, 0.28)
  f.box(paint, 0, 1.41, 0.26, 1.56, 2.63, 0.09)
  f.put(panes, 0xffca72, 0, 1.95, 0.32, 1.22, 1.15, 1)
  f.put(f.kit.glow, brass, 0.53, 1.17, 0.39, 0.12, 0.12, 0.12)
  f.box(0x92837a, 0, 0.11, 0.52, 2.15, 0.22, 1.03)
  f.box(oak, 0, 2.95, 0.53, 2.35, 0.24, 1.12)
  f.box(snow, 0, 3.12, 0.55, 2.41, 0.17, 1.15)
  f.put(f.kit.glow, 0xffd580, -1.14, 2.28, 0.4, 0.29, 0.45, 0.29)
  f.light(-1.14, 2.28, 0.49, 3.4)
}

function street(f: Frame, gables: Batch, hips: Batch, panes: Batch, bricks: Batch, winter: Winter,
                lot: ReturnType<typeof townLots>[number], random: () => number, trim: () => number, craft: () => number) {
  // The frame carries the scale, so the design below stays in full-size metres.
  const { factory, x, z } = lot, w = lot.w / lot.scale, d = lot.d / lot.scale
  const nearWater = z > 69
  const cottage = nearWater && random() < (z > 88 ? 0.37 : 0.14)
  const hipped = !factory && !cottage && random() < (nearWater ? 0.29 : 0.2)
  // Neighbourhoods rise and fall together, so rooflines form clusters. The backdrop to the church needle keeps its low profile.
  const steepleBackdrop = z < 0 && x > 70 && x < 117
  const cluster = steepleBackdrop || Math.abs(z) < 25 ? 0 : z < 0
    ? Math.sin(x / 19 + 0.8) + 0.8 * Math.sin(z / 13 - x / 37)
    : Math.sin(x / 13.5 + z / 29) + 0.7 * Math.sin(z / 11 - x / 23)
  const storeys = cottage ? 1 : nearWater ? (Math.abs(x) < 55 || random() < 0.6 ? 2 : 3)
    : factory ? 2 + Math.floor(random() * 2) : 2 + Math.floor(1.45 * random())
  const floors = Math.max(2 - Number(cottage), storeys + (cluster > 0.75 ? 1 : cluster < -0.75 ? -1 : 0))
  const level = (2.86 + random() * 0.56) * (1 + 0.07 * cluster)
  const h = level * floors + 0.54
  const span = Math.min(w, d)
  const rise = hipped ? span * (0.33 + random() * 0.32)
    : Math.min(steepleBackdrop ? 5.2 : 9, w * (factory ? 0.35 : (nearWater ? 0.29 : 0.36) + random() * 0.44))
  const tint = roofTints[Math.floor(random() * roofTints.length)]
  const paint = shutters[Math.floor(random() * shutters.length)]
  const stone = hipped || factory || random() < 0.25
  const wall = stone ? (random() < 0.6 ? 0x8f4a39 : 0x744237) : stucco[Math.floor(random() * stucco.length)]
  const wood = stone ? 0x73392f : oak
  const shop = !factory && !cottage && trim() < 0.41
  // Eaves, lofts and pools draw on a private stream, so a carpenter's change
  // here never relights the rest of the town.
  const own = randomStream(Math.abs(Math.round(x * 131 + z * 7919)) + 17)
  const overhang = factory ? 0.38 : cottage ? 0.6 + own() * 0.3 : 0.36 + own() * 0.5
  // Warmth follows the lanes: busiest by the square, the two long streets and
  // the quay, with whole households asleep in the blocks behind them.
  const lane = Math.max(Math.exp(-(((Math.abs(x) - 24) / 17) ** 2)), Math.exp(-(((Math.hypot(x, z) - 60) / 17) ** 2)),
    0.65 * Math.exp(-(((z - 96) / 11) ** 2)))
  const asleep = random() < 0.2 * (1 - lane)
  const dark = asleep ? 0.74 : 0.05 + (1 - lane) * (0.1 + random() ** 1.5 * 0.42)
  const glassHeight = level * (stone ? 0.66 : 0.42 + trim() * 0.18)
  winter.foundation(f, w, d)
  winter.moonShadow(f, w, d, h + rise * 0.6)
  // Homes leave a modest patch at the step. Shops throw overlapping pools
  // well into the lane, bright enough to read apart from their windows.
  winter.spill(f, (craft() - 0.5) * w * 0.5, d / 2 + 3.2, w * (1.9 + craft()), 12 + craft() * 5,
    asleep ? 0x2a1b12 : shop ? 0xe88a3c : lane > 0.5 ? 0xb06a30 : 0x5e3a20)
  if (!asleep) winter.spill(f, 0, d / 2 + 0.74, shop ? 9 : 5.4, shop ? 11 : 7, shop ? 0xffb35c : 0xd98a42)
  if (shop) for (let j = 0; j < 2; j++) {
    winter.spill(f, (own() - 0.5) * w * 1.3, d / 2 + 2 + own() * 4, 7 + own() * 8, 8 + own() * 7, j ? 0xd97c34 : 0xffa851)
  }
  f.put(stone ? bricks : f.kit.boxes, wall, 0, h / 2, 0, w, h, d)
  f.box(0x685855, 0, 0.37, 0, w + 0.32, 0.74, d + 0.28)
  for (let n = stone ? floors : 1; n <= floors; n++) {
    f.box(wood, 0, n * level + 0.22, 0, w + 0.25, 0.24, d + 0.25)
  }
  const stepped = factory && trim() < 0.55
  // Builders added rooms on one side, leaving the ridge well off centre.
  const ridge = stepped || hipped || craft() < 0.34 ? 0 : (craft() < 0.5 ? -1 : 1) * w * (0.07 + craft() * 0.13)
  if (hipped) {
    const axis = w > d ? f.at(0, 0, 0, Math.PI / 2) : f
    axis.put(hips, tint, 0, h + 0.16, 0, span + 1.34, rise, Math.max(w, d) + 1.34)
    f.box(slate, 0, h - 0.21, 0, w + 0.96, 0.42, d + 0.96)
  } else {
    roof(f, gables, w, d, h, rise, wall, overhang, tint, ridge)
    if (!stepped) f.box(tint, ridge, h + rise + 0.51, 0, 0.46, 0.36, d + overhang * 2 + 0.14)
  }
  const cross = !hipped && !factory && !cottage && !steepleBackdrop && w > 5.8 && craft() < (nearWater ? 0.42 : 0.24)
    ? (nearWater && Math.abs(Math.sin(f.yaw)) > 0.5 ? -Math.sign(Math.sin(f.yaw)) || 1 : craft() < 0.5 ? -1 : 1) : 0
  if (cross) {
    const width = Math.min(4.7, d * (0.34 + craft() * 0.1))
    crossGable(f.at(cross * w / 2, 0, 0, cross * Math.PI / 2), gables, panes, winter, (craft() - 0.5) * (d - width) * 0.7,
      width, h, width * (0.62 + craft() * 0.42), w / 2, craft() < 0.5 ? wall : 0xc9b08e, wood, tint, craft)
  }
  if (!hipped && !factory && !steepleBackdrop) rooftops(f, gables, panes, w, d, h, rise, ridge, wall, tint, dark, cross, own)
  // By the square and the clock hall, small lamps are strung along the eaves
  // and up the gables. Separate points, never a glowing band.
  const festive = Math.max(1 - (Math.hypot(x, z) - 62) / 26, 1 - (Math.hypot(x + 82, z + 14) - 24) / 22)
  if (own() < festive * 1.3) for (const side of [-1, 1]) {
    for (let at = -d / 2; at <= d / 2; at += 0.95 + own() * 0.35) f.light(side * (w / 2 + overhang), h - 0.35, at, 1.15 + own() * 0.7)
    if (!hipped && !stepped) for (let j = -6; j <= 6; j++) {
      const run = w / 2 - Math.sign(j) * ridge
      f.light(ridge + run * j / 6, h + rise * (1 - Math.abs(j) / 6) - 0.2, side * (d / 2 + overhang), 1.1 + own() * 0.7)
    }
  }
  for (const side of [-1, 1]) {
    const front = f.at(0, 0, side * d / 2, side === 1 ? 0 : Math.PI)
    const flank = f.at(side * w / 2, 0, 0, side * Math.PI / 2)
    const door = side === 1
    if (door) doorway(front, panes, paint)
    if (door && (shop || nearWater)) {
      winter.spill(front, w * 0.4, 0.64, 6.2, 7.1)
      front.light(w * 0.4, 1.74, 0.48, -7.5)
    }
    if (stepped) {
      const width = w / 7
      for (let i = -3; i <= 3; i++) {
        const top = h + rise * (1 - Math.abs(i) / 3.5) + 1.18
        front.put(bricks, wall, i * width, top - 0.94, 0.33, width, 1.88, 0.8)
        front.box(snow, i * width, top + 0.1, 0.33, width + 0.13, 0.23, 0.98)
      }
    } else if (!hipped) {
      const peak = side * ridge
      for (const sign of [-1, 1]) {
        const run = w / 2 - sign * peak
        const pitch = Math.atan2(rise, run), length = Math.hypot(run, rise)
        front.box(wood, peak + sign * run / 2, h + rise / 2 - 0.17, overhang - 0.02, length + 0.28, 0.28, 0.22, -sign * pitch)
      }
      if (trim() < 0.45) {
        front.box(wood, peak, h + rise + 0.09, 0.61, 0.19, 2.55, 0.24)
        front.put(f.kit.needles, brass, peak, h + rise + 1.63, 0.61, 0.52, 0.7, 0.52)
      }
    }
    flank.box(wood, 0, h - 0.29, 0.25, d + 0.93, 0.46, 0.58)
    // Uneven pockets of light reach the lanes between the walls.
    const glow = craft()
    if (glow < 0.56) {
      const along = (craft() - 0.5) * d * 0.6
      winter.spill(flank, along, 0.9, 5 + craft() * 5, 5.5, glow < 0.2 ? 0xd9782f : 0x85471f)
      winter.wash(flank, along, 1.7, 3.6 + own() * 3.4, 3.8 + own() * 3, lane > 0.5 ? 0xb8652c : glow < 0.2 ? 0x9a5526 : 0x482917)
    }
    if (craft() < 0.5) winter.wash(front, (craft() - 0.5) * w * 0.5, h - 1.3, w * 0.8, 3.2, 0x5e3419)
    // Exposed rafter tails give the nearer eaves a scale you can count.
    if (!hipped && Math.hypot(x, z) < 74) {
      const tails = Math.round(d / 1.7)
      for (let j = 0; j < tails; j++) flank.box(wood, ((j + 0.5) / tails - 0.5) * d, h - 0.36, 0.42, 0.15, 0.2, 0.62)
    }
    if (!hipped && trim() < 0.37) {
      flank.box(tint, 0, h - 0.53, 0.49, d + 1.03, 0.17, 0.34)
      for (let j = -1; j <= 1; j++) {
        flank.box(wood, j * d * 0.43, h - 0.78, 0.24, 0.24, 0.66, 0.51)
      }
    }
    const count = factory || (stone && w > 10.4) ? 5 : 3
    const bays = Math.max(2, Math.round(d / (stone ? 2.7 : 3.55)))
    const gallery = shop && (side === 1 || trim() < 0.5)
    if (gallery) {
      const awning = flank.at(0, level - 0.27, 0.45)
      awning.put(f.kit.boxes, paint, 0, 0, 0, d, 0.18, 1.01, 0, 0.35)
      awning.box(paint, 0, -0.29, 0.45, d, 0.29, 0.13)
      for (let j = 0; j < 2 * bays; j++) {
        awning.light(((j + 0.5) / (2 * bays) - 0.5) * d, -0.46, 0.48, 1.24)
      }
      // Light gathers around one or two busy counters, then climbs the wall.
      winter.spill(flank, 0, 1.48, d * 1.35, 9.7, 0xb86c32)
      for (let j = 0; j < 2; j++) {
        const along = (j - 0.5) * d * 0.5 + (own() - 0.5) * d * 0.3
        winter.spill(flank, along, 1.4 + own() * 1.6, 4 + own() * 4, 6 + own() * 5, 0xffb25a)
        winter.wash(flank, along, level + 0.5, 3.2 + own() * 3, 3.4 + own() * 2.2, 0xa85c2a)
      }
    }
    for (let n = 0; n < floors; n++) {
      const y = level * (n + 0.53)
      const unlit = n ? dark : dark * 0.58
      for (let j = 0; j < count; j++) {
        const offset = j - (count - 1) / 2
        if (n || offset || !door) {
          const display = door && !n && !cottage
          windowPane(front, panes, offset * w / count, y, w / count * (display ? 0.64 : 0.47),
            display ? 2.25 : glassHeight, random, display, unlit)
        }
      }
      for (let j = 0; j < bays; j++) {
        const offset = ((j + 0.5) / bays - 0.5) * d
        if (gallery && !n) {
          flank.put(panes, glass[Math.floor(trim() * 4)], offset, 1.53, 0.1, d / bays * 0.84, 2.1, 1)
          flank.light(offset, 1.54, 0.32, -6.3)
        } else {
          windowPane(flank, panes, offset, y, d / bays * 0.45, glassHeight, random, false, unlit)
        }
      }
    }
    for (const sign of [-1, 1]) {
      front.box(wood, (w / 2 - 0.08) * sign, h / 2, 0, 0.33, h, 0.38)
      if (!stone) {
        front.box(oak, sign * w / 6, h / 2, 0, 0.19, h, 0.25)
        front.box(wood, sign * w / 5.5, h + rise * 0.25, 0, 0.19, rise * 0.6, 0.22)
        front.box(wood, sign * w / 4.3, h + rise * 0.17, 0, 0.15, rise * 0.47, 0.2, -sign * 0.7)
        if (floors > 1 && w > 7 && !shop) for (const edge of [-1, 1]) {
          front.box(paint, sign * w / 3 + edge * (w * 0.08 + 0.17), level * 1.53, 0.08, 0.33, glassHeight, 0.14)
        }
      }
    }
    if (hipped) continue
    // Lofts: one tall light, a squat pair, or a boarded hatch under a hoist.
    const loft = stepped || rise < 2.8 ? 0 : own(), tall = Math.min(2, rise * 0.45)
    const under = side * ridge * 0.34
    if (loft < 0.4) windowPane(front, panes, under, h + rise * 0.34, 1.36, tall, random, false, dark)
    else if (loft < 0.72) {
      windowPane(front, panes, under - 0.68, h + rise * 0.27, 0.86, tall * 0.62, random, false, dark)
      windowPane(front, panes, under + 0.68, h + rise * 0.27, 0.86, tall * 0.62, own, false, dark + 0.2)
    } else {
      front.box(paint, under, h + rise * 0.3, 0.08, 1.5, tall * 1.05, 0.16)
      windowPane(front.at(0, 0, 0.12), panes, under, h + rise * 0.3 + tall * 0.2, 0.7, tall * 0.4, random, false, dark)
      front.box(wood, under, h + rise * 0.3 + tall * 0.72, overhang * 0.5 + 0.2, 0.2, 0.24, overhang + 0.9)
    }
    if (!stepped && random() < 0.29) {
      for (let j = -10; j <= 10; j++) {
        const y = h + rise * (1 - Math.abs(j) * 0.1) - 0.35
        front.light(w * j * 0.05, y, 0.72, 1.06 + random() * 0.67)
      }
    }
    if (!factory && rise > 3.55 && trim() < 0.64) {
      const count = d > 11.5 && trim() < 0.49 ? 2 : 1
      for (let j = 0; j < count; j++) {
        const at = count === 1 ? (trim() - 0.5) * 0.32 : (j - 0.5) * 0.41
        if (cross === side) continue
        const run = w / 2 - side * ridge
        const dormer = f.at(ridge, h + rise * 0.22, side * d * at, Math.PI / 2 * side).at(0, 0, run * 0.6)
        const wide = 1.75 + own() * 0.95, tall = 1.75 + own() * 0.4
        dormer.box(wood, 0, tall / 2, 0, wide, tall, 2.5)
        slabRoof(dormer, gables, wide, 2.5, tall, wide * (0.42 + own() * 0.42), wall, tint)
        windowPane(dormer.at(0, 0, 1.25), panes, 0, tall * 0.62, wide * 0.53, tall * 0.64, random, false, dark)
      }
    }
  }
  const chimney = f.at((random() > 0.5 ? -1 : 1) * w * 0.18, h + rise, d * (random() - 0.5) * 0.64)
  const top = factory ? 2.3 + random() * 2.9 : 0.5 + random() * 1.46
  const cw = factory ? 1.16 : 0.8
  chimney.put(bricks, 0x994938, 0, (top - rise) / 2, 0, cw, rise + top, cw)
  chimney.box(oak, 0, top, 0, cw + 0.22, 0.35, cw + 0.22)
  chimney.box(snow, 0, top + 0.23, 0, cw + 0.28, 0.19, cw + 0.28)
  chimney.box(0x201b20, 0, top + 0.34, 0, cw * 0.7, 0.06, cw * 0.7)
  if (trim() < 0.5) chimney.box(0x623931, 0, top - 0.62, 0, cw + 0.16, 0.16, cw + 0.16)
  winter.chimney(chimney, top + 0.34, factory)
}

// Join adjacent houses with workshops, covered yards and small shops. The
// wings share the main brick and window batches, including the darker backs.
function annex(kit: TownKit, lot: ReturnType<typeof annexLots>[number], gables: Batch,
               panes: Batch, bricks: Batch, winter: Winter, random: () => number) {
  const k = 0.84, f = new Frame(kit, lot.x, 0, lot.z, 0, k)
  const w = (lot.halfX * 2 - 1.22) / k, d = (lot.halfZ * 2 - 1.78) / k
  const tall = lot.hosts.length === 2 && w > 5.3 && random() < 0.35
  const workshop = !tall && random() < 0.33
  const peak = w < 9 && random() < 0.51
  const h = (tall ? 6.1 : workshop ? 3.1 : 3.65) + random() * 1.15
  const rise = peak ? w * (0.28 + random() * 0.33) : 1.2 + random() * 1.42
  const paint = shutters[Math.floor(random() * shutters.length)]
  const wall = workshop ? 0x73503b : stucco[Math.floor(random() * stucco.length)]
  const tint = roofTints[Math.floor(random() * roofTints.length)]
  winter.foundation(f, w, d, false)
  f.put(tall ? bricks : kit.boxes, wall, 0, h / 2, 0, w, h, d)
  f.box(oak, 0, 0.28, 0, w + 0.15, 0.56, d + 0.14)
  const ridge = peak ? f : f.at(0, 0, 0, Math.PI / 2)
  roof(ridge, gables, peak ? w : d, peak ? d : w, h, rise, wall, 0.22, tint, (random() - 0.5) * 0.36 * (peak ? w : d))
  const front = f.at(0, 0, d / 2)
  const back = f.at(0, 0, -d / 2, Math.PI)
  const bays = Math.max(2, Math.round(w / (workshop ? 2.5 : 2.1)))
  const bayWidth = (w - 0.38) / bays
  const door = random() < 0.5 ? 0 : bays - 1
  for (let j = 0; j < bays; j++) {
    const x = (j - (bays - 1) / 2) * bayWidth
    if (j === door) {
      front.box(paint, x, 1.31, 0.08, bayWidth * 0.91, 2.62, 0.17)
      front.put(panes, workshop ? 0x765038 : 0xffc77a, x, 1.91, 0.18, bayWidth * 0.65, 0.93, 1)
      front.light(x, 2.74, 0.31, 1.8)
    } else {
      windowPane(front, panes, x, workshop ? 1.95 : 1.58, bayWidth * 0.89, workshop ? 1.28 : 2.13,
        random, false, workshop ? 0.52 : 0.09)
    }
    if (tall) windowPane(front, panes, x, 4.85, bayWidth * 0.62, 1.82, random, false, 0.34)
    if (j % 2 === 0) {
      back.put(panes, random() < 0.55 ? 0xb56939 : 0x283242, -x, 1.88, 0.06, 1.19, 1.45, 1)
    }
  }
  if (peak) windowPane(front, panes, 0, h + rise * 0.36, 1.01, Math.min(1.57, rise * 0.54), random)
  if (workshop) {
    for (const sign of [-1, 1]) {
      front.box(oak, sign * w * 0.44, h - 0.68, 0.24, 0.17, 1.46, 0.29, sign * 0.73)
    }
  } else {
    front.box(paint, 0, 2.97, 0.37, w + 0.19, 0.33, 0.85)
    front.box(0xd6e3f9, 0, 3.19, 0.38, w + 0.23, 0.13, 0.87)
    winter.spill(front, 0, 0.93, w + 4.5, 9.5)
    if (random() < 0.48) {
      for (let i = 0; i <= bays * 2; i++) front.light(w * (i / (2 * bays) - 0.5), 2.77, 0.83, 1.04 + random() * 0.65)
    }
  }
}

function lanternTower(f: Frame, bricks: Batch, panes: Batch) {
  f.put(bricks, 0xb19a7d, 0, 11.9, 0, 4.12, 23.8, 4.12)
  for (const y of [14.52, 19.51, 23.8, 27.65]) {
    f.box(0x80624b, 0, y, 0, 4.65, 0.51, 4.65)
    f.box(0xd3e1f8, 0, y + 0.32, 0, 4.77, 0.15, 4.77)
  }
  f.box(0x3f2e29, 0, 25.75, 0, 3.68, 3.66, 3.68)
  for (let i = 0; i < 4; i++) {
    const face = f.at(0, 0, 0, i * Math.PI / 2).at(0, 0, 2.06)
    for (const sign of [-1, 1]) {
      face.box(0xcfb393, sign * 1.85, 11.84, 0, 0.46, 23.7, 0.44)
      face.put(panes, 0xffb454, sign * 0.72, 25.75, -0.13, 1.14, 2.96, 1)
      face.box(0xd1a665, sign * 1.64, 25.75, -0.16, 0.31, 3.72, 0.42)
    }
    face.light(0, 25.75, 0.15, -10.3)
    for (const y of [7.2, 12, 17.22, 21.64]) {
      face.put(panes, y === 12 ? 0x563834 : 0xd88449, 0, y, 0.08, 1.25, 2.62, 1)
      face.box(0xb29973, 0, y - 1.35, 0.1, 1.62, 0.2, 0.53)
    }
  }
  f.put(f.kit.needles, 0x293846, 0, 29.25, 0, 6.23, 2.78, 6.23)
  f.put(f.kit.needles, 0x2d4654, 0, 31.98, 0, 3.66, 6.17, 3.66)
  f.box(brass, 0, 35.07, 0, 0.11, 1.66, 0.11)
  f.put(f.kit.brass, brass, 0, 35.46, 0, 0.53, 0.53, 0.53)
  f.light(0, 35.85, 0, 3.24)
}

// Two crossed prisms make an octagonal stair turret from the shared brick box.
function turret(f: Frame, bricks: Batch, panes: Batch, winter: Winter) {
  for (const yaw of [0, Math.PI / 4]) {
    const shaft = f.at(0, 0, 0, yaw)
    shaft.put(bricks, 0xa98d70, 0, 11.9, 0, 3.5, 23.8, 3.5)
    for (const y of [9.7, 19.1, 23.8]) shaft.box(0x80624b, 0, y, 0, 3.85, 0.42, 3.85)
    shaft.box(0xd3e1f8, 0, 24.1, 0, 3.98, 0.2, 3.98)
  }
  for (let i = 0; i < 4; i++) {
    const face = f.at(0, 0, 0, i * Math.PI / 2).at(0, 0, 1.75)
    for (const y of [6.4, 13.8, 21.4]) face.put(panes, y > 20 ? 0xffc062 : 0xc87c43, 0, y, 0.12, 1.02, 2.5, 1)
    face.light(0, 21.4, 0.3, -5)
  }
  f.put(f.kit.needles, 0x9fb0c4, 0, 25.1, 0, 5.5, 2.1, 5.5)
  f.put(f.kit.needles, 0x294247, 0, 28.6, 0, 4.1, 8.4, 4.1)
  f.box(brass, 0, 33.2, 0, 0.1, 1.5, 0.1)
  f.light(0, 33.8, 0, 2.6)
  winter.spill(f, 0, 0, 9, 9, 0x8d5427)
}

// Broad steps, four stone columns and a pediment mark the public entrance.
function civicPorch(f: Frame, gables: Batch, panes: Batch, winter: Winter) {
  const stone = 0xcdb796
  for (let i = 0; i < 3; i++) f.box(i % 2 ? 0x9c9287 : 0xb5aca2, 0, 0.12 + i * 0.22, 1.75 - i * 0.22, 7.4 - i * 0.5, 0.24, 3.4 - i * 0.44)
  for (const x of [-2.75, -1.35, 1.35, 2.75]) {
    f.box(stone, x, 2.55, 2.4, 0.42, 3.9, 0.42)
    f.box(0xe0cba8, x, 4.4, 2.4, 0.64, 0.24, 0.64)
    f.box(0xa08c72, x, 0.78, 2.4, 0.62, 0.3, 0.62)
  }
  f.box(stone, 0, 4.78, 1.4, 6.6, 0.52, 2.8)
  roof(f.at(0, 0, 1.4), gables, 6.6, 2.8, 5.04, 1.5, stone, 0.24, 0xc4d2e6)
  f.box(0x2a4846, 0, 2.05, 0.1, 2.05, 2.8, 0.18)
  for (const x of [-0.48, 0.48]) f.put(panes, 0xffca72, x, 2.35, 0.21, 0.7, 1.5, 1)
  for (const x of [-2.05, 2.05]) {
    f.put(f.kit.glow, 0xffd58a, x, 3.6, 2.3, 0.36, 0.56, 0.36)
    f.light(x, 3.6, 2.5, 3.6)
  }
  winter.wash(f, 0, 2.4, 6.4, 5, 0xc87a3a)
  winter.spill(f, 0, 3.4, 10, 9, 0xffb45e)
}

function clockHall(kit: TownKit, gables: Batch, panes: Batch, bricks: Batch, winter: Winter, random: () => number) {
  const hall = new Frame(kit, -90, 0, -14)
  winter.foundation(hall, 28, 12)
  winter.moonShadow(hall, 28, 12, 24)
  const rim = kit.batch(new T.CircleGeometry(0.5, 40), new T.MeshBasicMaterial())
  hall.put(bricks, 0xb99d7c, 0, 9.94, 0, 28, 19.88, 12)
  // Steep copper-and-snow roof, twin corner turrets and a cresting: the outline
  // of a grand northern hotel, distinct from the square clock tower beside it.
  roof(hall.at(0, 0, 0, Math.PI / 2), gables, 12, 28, 19.88, 10.6, 0x9a7658, 0.56, 0x9fadc2)
  hall.box(0x263c40, 0, 30.86, 0, 25, 0.5, 0.42)
  for (let i = -6; i <= 6; i++) hall.box(i % 3 ? 0x3e5a59 : brass, i * 1.94, 31.45, 0, 0.13, i % 3 ? 0.9 : 1.7, 0.13)
  for (const [x, z] of [[12.1, 5.7], [12.1, -5.7], [-12.1, -5.7]]) turret(hall.at(x, 0, z), bricks, panes, winter)
  lanternTower(hall.at(-12.74, 0, 4.86), bricks, panes)
  for (const sign of [-1, 1]) {
    const face = hall.at(0, 0, sign * 6, sign === 1 ? 0 : Math.PI)
    for (let bay = -2; bay <= 2; bay++) {
      if (bay === 0 || (sign === 1 && bay === -2)) continue
      const dormer = face.at(bay * 5.45, 21.35, -2.07)
      dormer.box(slate, 0, 1.32, 0, 2.76, 2.64, 3.42)
      roof(dormer, gables, 2.76, 3.42, 2.64, 2.17, 0xb89973, 0.32)
      dormer.put(panes, 0xffb969, 0, 1.56, 1.75, 1.51, 1.84, 1)
      dormer.light(0, 1.56, 1.85, -5.3)
    }
    for (let bay = -4; bay <= 4; bay++) {
      for (let floor = 0; floor < 3; floor++) {
        const x = bay * 3.05, y = 2.65 + floor * 4.65
        if (bay || floor) windowPane(face, panes, x, y, 1.67, 3.2, random, floor === 0, floor * 0.21)
        else doorway(face, panes, 0x2a4846)
      }
      for (const side of [-1, 1]) {
        face.put(panes, bay % 3 ? 0xffbf68 : 0x97553a, bay * 3.05 + 0.57 * side, 16.8, 0.09, 0.94, 3.45, 1)
      }
      face.box(0xc4a987, bay * 3.05 + 1.48, 9.9, 0.15, 0.38, 19.8, 0.64)
      face.box(0x96734f, bay * 3.05 + 1.48, 18.66, 0.23, 0.72, 0.51, 0.76)
    }
    for (let floor = 1; floor <= 4; floor++) face.box(0xac886a, 0, 4.7 * floor + 0.22, 0, 28.5, 0.38, 0.87)
    winter.flood(face, 28, 20)
    for (const x of [-9.15, -3.05, 3.05, 9.15]) winter.spill(face, x, 2, 10 + 2 * Math.sin(x), 9.5 + 1.5 * Math.cos(x * 2), 0xe08a42)
    // Long town banners hang from the pilasters either side of the entrance.
    if (sign === 1) for (const x of [-4.57, 4.57]) {
      face.box(0x7a2427, x, 12.6, 1.02, 1.05, 6.2, 0.08)
      face.box(brass, x, 15.8, 1.04, 1.4, 0.16, 0.2)
      face.box(brass, x, 13.4, 1.08, 0.5, 0.5, 0.06, Math.PI / 4)
      face.box(brass, x, 9.6, 1.06, 1.05, 0.18, 0.1)
    }
    const pediment = face.at(0, 19.56, -1.49)
    pediment.box(0xb28762, 0, 1.11, 0, 8, 2.22, 4.91)
    roof(pediment, gables, 8, 4.91, 2.22, 8.4, 0xb08a66, 0.46, 0xb9c6db)
    const rose = pediment.at(0, 3.46, 2.55)
    rose.put(rim, 0x382d26, 0, 0, 0, 3.96, 3.96, 1)
    rose.put(rim, 0xf9b35c, 0, 0, 0.05, 3.38, 3.38, 1)
    for (let i = 0; i < 4; i++) rose.box(0x574131, 0, 0, 0.11, 0.16, 3.44, 0.13, i * Math.PI / 4)
    rose.light(0, 0, 0.21, -9.2)
    for (const side of [-1, 1]) {
      face.box(0xab8262, 4.48 * side, 10.81, 0.46, 0.76, 21.62, 0.97)
      face.put(kit.needles, slate, 4.48 * side, 23.25, 0.46, 1.63, 3.29, 1.63)
      face.light(4.48 * side, 24.95, 0.46, 2.16)
    }
  }
  const tower = new Frame(kit, -72, 0, -14)
  winter.foundation(tower, 8, 8)
  tower.put(bricks, 0xc9af8d, 0, 14.6, 0, 8, 29.2, 8)
  tower.box(0x997054, 0, 21.47, 0, 9.37, 0.41, 9.37)
  tower.box(0x694532, 0, 29.49, 0, 9.67, 0.46, 9.67)
  tower.box(snow, 0, 29.79, 0, 9.74, 0.2, 9.74)
  for (const y of [1, 16, 21.75, 29]) {
    tower.box(0x957c60, 0, y, 0, 8.68, 0.58, 8.68)
    tower.box(snow, 0, y + 0.36, 0, 8.71, 0.18, 8.71)
  }
  for (let i = 0; i < 4; i++) {
    const facade = tower.at(0, 0, 0, i * Math.PI / 2).at(0, 0, 4)
    const clock = facade.at(0, 25.38, 0)
    clock.put(rim, 0xd59a4e, 0, 0, 0.06, 6.38, 6.38, 1)
    clock.put(rim, 0x311e1a, 0, 0, 0.09, 6.14, 6.14, 1)
    clock.put(rim, 0xffc564, 0, 0, 0.13, 5.42, 5.42, 1)
    clock.light(0, 0, 0.36, -14)
    for (let j = 0; j < 12; j++) {
      const a = j * Math.PI / 6
      clock.box(0x422716, 2.22 * Math.sin(a), 2.22 * Math.cos(a), 0.2, 0.14, j % 3 ? 0.38 : 0.59, 0.09, -a)
    }
    clock.box(0x241619, 0.51, 0.35, 0.23, 0.19, 1.63, 0.13, -0.96)
    clock.box(0x241619, -0.52, 0.75, 0.23, 0.15, 2.22, 0.13, 0.6)
    clock.put(kit.brass, brass, 0, 0, 0.3, 0.39, 0.39, 0.29)
    for (let j = -7; j <= 7; j++) facade.light(j * 0.55, 29.38, 0.88, 1.6)
    for (const side of [-1, 1]) {
      facade.box(0xe0bf8e, side * 3.85, 14.5, 0, 1.02, 29, 0.74)
      facade.box(0xc8ad7f, side * 3.72, 27.88, 0.24, 0.82, 1, 0.5)
      facade.put(kit.glow, 0xffca74, side * 3.64, 27.84, 0.54, 0.4, 0.6, 0.41)
      facade.light(side * 3.64, 27.84, 0.74, 3.9)
      facade.box(0x7b604e, side * 1.11, 20.86, 0, 1.45, 0.24, 0.54)
      windowPane(facade, panes, side * 1.11, 19, 1.13, 3.2, random)
    }
    if (i !== 3) {
      winter.flood(facade, 8.2, 24)
      for (const y of [i ? 5 : 7.6, i ? 11 : 12.2]) windowPane(facade, panes, 0, y, 1.55, 3.15, random, true)
      winter.spill(facade, 0, 1.5, 11, 13)
    }
  }
  civicPorch(tower.at(0, 0, 4), gables, panes, winter)
  // A copper belfry stands clear of the four snow-capped corner pinnacles.
  tower.put(kit.needles, 0x162b38, 0, 31.92, 0, 11, 4.2, 11)
  tower.box(0xdbe9fb, 0, 32.03, 0, 5.61, 0.28, 5.61)
  tower.box(oak, 0, 33.76, 0, 4.55, 3.42, 4.55)
  for (let j = 0; j < 4; j++) {
    const face = tower.at(0, 33.76, 0, j * Math.PI / 2).at(0, 0, 2.28)
    for (const side of [-1, 1]) {
      face.put(panes, 0xffd876, side * 0.79, 0, 0.04, 1.49, 2.89, 1)
      face.box(0xa6875e, side * 1.97, 0, 0, 0.43, 3.3, 0.54)
    }
    face.light(0, 0, 0.28, -10)
    face.box(0xaf8862, 3.97, -3.46, 1.69, 1.13, 1, 1.13)
    face.put(kit.needles, slate, 3.97, -1.67, 1.69, 1.73, 2.63, 1.73)
    face.light(3.97, -0.23, 1.69, 1.85)
  }
  tower.box(0x887046, 0, 35.5, 0, 5.42, 0.32, 5.42)
  tower.put(kit.needles, 0x152433, 0, 37.63, 0, 7.18, 4.15, 7.18)
  tower.box(brass, 0, 39.79, 0, 0.15, 1.31, 0.15)
  tower.put(kit.brass, brass, 0, 40.37, 0, 0.69, 0.69, 0.69)
  tower.light(0, 40.75, 0, 4.7)
}

function chapelSpire(kit: TownKit, gables: Batch, panes: Batch, bricks: Batch, winter: Winter, random: () => number) {
  const nave = new Frame(kit, 95, 0, 16)
  winter.foundation(nave, 11, 13)
  winter.foundation(nave.at(0, 0, -8.25), 5.5, 5.5, false)
  winter.spill(nave, 0, 7.34, 9.2, 13)
  nave.put(bricks, 0xc9ac91, 0, 5.7, 0, 11, 11.4, 13)
  roof(nave, gables, 11, 13, 11.4, 8.5, 0xa58b6a, 0.56, 0x93a4b9)
  for (const side of [-1, 1]) {
    const face = nave.at(side * 5.5, 0, 0, side * Math.PI / 2)
    for (let i = -1; i <= 1; i++) windowPane(face, panes, 3.5 * i, 6.2, 1.62, 5.6, random, true)
    for (const x of [-4.4, 0, 4.4]) winter.uplight(face, x, 4.52, 11.5)
  }
  const entrance = nave.at(0, 0, 6.5)
  doorway(entrance, panes, 0x78322b)
  for (const sign of [-1, 1]) {
    winter.uplight(entrance, 3.19 * sign, 4.65, 14.4)
    entrance.box(0xb09270, 4.92 * sign, 5.7, 0.18, 0.77, 11.4, 0.93)
    entrance.put(kit.needles, slate, 4.92 * sign, 13.6, 0.18, 1.61, 4.4, 1.61)
  }
  for (let i = -1; i <= 1; i++) windowPane(entrance, panes, i * 2.15, 8, 1.53, 5.8 - Math.abs(i), random)
  // Keep the stone foot north edge at z=5. The bell canopy overhangs the lane.
  const tower = new Frame(kit, 95, 0, 7.75)
  tower.put(bricks, 0xc3af94, 0, 10.7, 0, 5.5, 21.4, 5.5)
  for (let i = 0; i < 4; i++) {
    const face = tower.at(0, 0, 0, i * Math.PI / 2).at(0, 0, 2.75)
    if (i % 2) winter.uplight(face, 0, 5.48, 19)
    for (const x of [-0.9, 0.9]) windowPane(face, panes, x, 19.23, 1.1, 3.25, random, true)
  }
  tower.box(slate, 0, 21.48, -1.36, 6.42, 0.62, 8.4)
  const spire = new Frame(kit, 95, 0, 5)
  spire.put(kit.needles, 0x121c2b, 0, 23.54, 0, 7.53, 3.62, 7.53)
  spire.put(kit.needles, 0x0e1a27, 0, 31.05, 0, 5.45, 16.5, 5.45)
  for (let i = 0; i < 4; i++) {
    const lancet = spire.at(0, 25.61, 0, i * Math.PI / 2).at(0, 0, 2.11)
    lancet.box(0x362625, 0, 0, -0.46, 1.15, 2.51, 1.44)
    lancet.put(kit.needles, 0x142030, 0, 2.08, -0.46, 1.94, 1.72, 1.94)
    lancet.put(panes, 0xffcd69, 0, 0, 0.33, 0.79, 1.93, 1)
    lancet.light(0, 0, 0.38, -6.8)
  }
  spire.put(kit.brass, brass, 0, 39.4, 0, 0.51, 0.51, 0.51)
  spire.box(brass, 0, 39.85, 0, 0.11, 2, 0.11)
  spire.light(0, 40.47, 0, 2.94)
}

// A repeat of the sloping canvas, with a rounded valance darkened under the lip.
function canopy(kit: TownKit) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute([
    -0.5, 0, 0, 0.5, 0, 0, -0.5, -0.44, 1, 0.5, -0.44, 1,
    -0.5, -0.6, 1, -0.28, -0.72, 1, 0.28, -0.72, 1, 0.5, -0.6, 1,
  ], 3))
  geometry.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 5, 2, 5, 6, 2, 6, 3, 3, 6, 7])
  geometry.setAttribute('color', new T.Float32BufferAttribute(
    [0.56, 0.56, 1, 1, 0.46, 0.36, 0.36, 0.46].flatMap(x => [x, x, x]), 3))
  return kit.batch(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
}

function marketHut(f: Frame, gables: Batch, panes: Batch, awning: Batch, winter: Winter,
                   i: number, random: () => number) {
  const colors = [0xdf3830, 0x228762, 0xcc4c21, 0x307290, 0xa82335]
  const paint = colors[i % colors.length]
  const frame = f.at(0, 0, -0.51)
  const w = 4.35 + random() * 0.54, h = 3.24 + random() * 0.34
  winter.foundation(frame, w, 2.74, false)
  winter.spill(f, 0, 2, 9.4, 10.5)
  frame.box(oak, 0, h / 2, -1.23, w, h, 0.23)
  frame.box(paint, 0, 0.48, 0.92, w, 0.96, 0.8)
  frame.box(0xcf9960, 0, 1.03, 0.97, w + 0.22, 0.17, 1.05)
  frame.box(0x593122, 0, h - 0.14, 1.21, w, 0.32, 0.2)
  roof(frame, gables, w, 2.63, h, 1.17 + random() * 0.72, paint, 0.29)
  for (const side of [-1, 1]) {
    frame.box(0x744128, side * (w / 2 - 0.12), h / 2, 0, 0.22, h, 2.62)
    frame.put(panes, 0xffb459, side * w / 4, 2.08, -1.07, w * 0.46, 1.92, 1)
    const post = side * (w / 2 - 0.25)
    frame.box(oak, post, 1.56, 1.33, 0.2, 3.12, 0.2)
    frame.put(f.kit.glow, 0xffce66, post, 2.1, 1.53, 0.39, 0.59, 0.39)
    frame.light(post, 2.1, 1.7, 3.8)
  }
  const stripe = (w + 0.37) / 11
  for (let j = -5; j <= 5; j++) {
    f.put(awning, j % 2 ? paint : 0xffe4b3, j * stripe, h - 0.12, 0.55, stripe, 1, 1.5)
    f.light(j * stripe, h - 0.87, 2.06, 1.53 + random())
  }
  const count = 4 + (i % 3)
  for (let j = 0; j < count; j++) {
    const parcel = frame.at((j - (count - 1) / 2) * (w - 0.87) / count, 1.12, 1.05, random() * 0.52 - 0.26)
    const tall = 0.32 + random() * 0.49, wide = 0.37 + random() * 0.22
    parcel.box(colors[(j + i + 2) % colors.length], 0, tall / 2, 0, wide, tall, 0.46)
    parcel.box(0xffcf70, 0, tall / 2, 0, 0.098, tall + 0.02, 0.47)
    parcel.box(0xffcf70, 0, tall * 0.7, 0, wide + 0.02, 0.083, 0.48)
  }
  frame.light(0, 1.52, 1.62, -8.2)
  for (let j = -6; j <= 6; j++) {
    frame.light(w * j / 12, h + (1 - Math.abs(j) / 6) * 1.07 - 0.06, 1.73, 1.47)
  }
}

function streetLamp(f: Frame, bright: number, winter: Winter) {
  f.box(0x1d2126, 0, 1.75, 0, 0.13, 3.5, 0.13)
  f.box(0x1d2126, 0, 3.52, 0, 0.5, 0.08, 0.5)
  f.put(f.kit.glow, 0xffd58a, 0, 3.84, 0, 0.42, 0.62, 0.42)
  f.box(0xdbe6f6, 0, 4.2, 0, 0.56, 0.13, 0.56)
  f.light(0, 3.84, 0, 3.2 + bright * 1.6)
  // A tight pool under the lantern inside a long, soft one down the street.
  winter.spill(f, 0, 0, 9, 9, 0xffb45e)
  winter.spill(f, 0, 0, 15 + bright * 9, 12 + bright * 5, bright > 0.7 ? 0xff9c48 : 0xb06a30)
}

// One small house of the far shore: a stone basement down to the real ground,
// timber above it and at most one side gable.
function farHouse(kit: TownKit, lot: ReturnType<typeof northTerraces>[number], gables: Batch, panes: Batch,
                  random: () => number) {
  const f = new Frame(kit, lot.x, lot.floor, lot.z, lot.yaw), { w, d } = lot
  const h = random() < 0.45 ? 4.7 + random() * 0.9 : 2.7 + random() * 0.8, rise = w * (0.5 + random() * 0.42)
  const wall = farWalls[Math.floor(random() * farWalls.length)], tint = farRoofs[Math.floor(random() * farRoofs.length)]
  const base = lot.floor - lot.foot
  f.box(0x3b3f4a, 0, -base / 2 + 0.05, 0, w + 0.3, base + 0.1, d + 0.3)
  f.box(wall, 0, h / 2, 0, w, h, d)
  slabRoof(f, gables, w, d, h, rise, wall, tint)
  if (w > 4.8 && random() < 0.45) slabRoof(f.at(0, 0, (random() - 0.5) * d * 0.35, Math.PI / 2), gables, d * 0.4, w + 0.5, h * 0.86, rise * 0.68, wall, tint)
  if (random() < 0.6) f.box(0x4d3230, w * 0.2, h + rise * 0.75, d * 0.2, 0.46, rise + 0.5, 0.46)
  const dark = random() < 0.12 ? 0.8 : 0.12
  // Rooms look over the water and the lane; the uphill wall is in the bank.
  // Each front carries a few pinpoints, which stay legible through the mist.
  for (const yaw of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const towards = Math.cos(lot.yaw + yaw)
    if (towards < -0.5) continue
    const end = yaw === 0 || yaw === Math.PI, face = f.at(0, 0, 0, yaw).at(0, 0, (end ? d : w) / 2)
    const first = towards > 0.5 && base > 3.2 ? -1.1 : 1.3
    for (let y = first; y < h; y += 2.35) for (const side of [-1, 1]) {
      const across = side * (end ? w : d) * 0.23
      windowPane(face.at(0, 0, y < 0 ? 0.12 : 0), panes, across, y, 0.8, 1.15, random, false, dark)
      if (towards > 0.5 && dark < 0.5 && random() < 0.45) face.light(across, y, 0.35, 1.5 + random() * 1.5)
    }
  }
}

// The far shore repeats the town in miniature, in quieter snow and timber.
function farShore(kit: TownKit, seed: number, gables: Batch, panes: Batch) {
  const random = randomStream(seed + 2411)
  const lots = northTerraces(seed)
  for (const { x, y, z } of northLanterns(seed, lots)) {
    kit.boxes.add(0x1d2126, x, y + 1.3, z, 0.14, 3.4, 0.14)
    kit.light(x, y + 3.1, z, 3 + random())
  }
  for (const lot of lots) {
    farHouse(kit, lot, gables, panes, random)
    // Some doors keep a lantern. It hangs on the wall, never over open water.
    if (random() < 0.42) new Frame(kit, lot.x, lot.floor, lot.z, lot.yaw).light(lot.w * 0.42, 2.1, lot.d / 2 + 0.25, 3.4)
  }
}

// Trodden snow glows round the foot of the fir, in front of the stalls and up
// the lanes that lead in. Pools thin out with distance and stop at the canal.
function approach(kit: TownKit, winter: Winter) {
  const ground = new Frame(kit, 0, 0, 0)
  function pool(x: number, z: number, w: number, d: number, color: number) {
    if (clearOfInlet({ x, z, halfX: w / 2, halfZ: d / 2 })) winter.spill(ground, x, z, w, d, color)
  }
  // The fir's own light falls in a few broken patches, not a ring: gaps between
  // the limbs leave blue snow right up to the trunk.
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + 0.5 * Math.sin(i * 5), r = 17 + 7 * Math.abs(Math.sin(i * 3.7))
    pool(Math.sin(a) * r, Math.cos(a) * r, 13 + 8 * Math.abs(Math.sin(i * 1.9)), 12 + 7 * Math.abs(Math.cos(i * 2.7)), 0x6b421f)
  }
  for (let i = 0; i < 26; i++) {
    const a = i * Math.PI / 13 + 0.12 * Math.sin(i * 7), r = 53 + 2.5 * Math.sin(i * 4)
    if (i % 4 === 3) continue
    pool(Math.sin(a) * r, Math.cos(a) * r, 17 + 6 * Math.sin(i * 2.3), 15 + 4 * Math.cos(i * 1.7), i % 3 ? 0x7d4a22 : 0xc87a38)
  }
  for (const side of [-1, 1]) for (const end of [-1, 1]) for (let r = 58; r < 112; r += 8.5) {
    const fade = 1 - (r - 58) / 75
    const warm = new T.Color(0xd07c36).multiplyScalar(fade).getHex()
    pool(side * 24 + Math.sin(r), end * r, 13, 17, warm)
    pool(end * r, side * 1.5, 17, 12, warm)
    if (side === 1) pool(Math.cos(r), end * r, 12, 17, warm)
  }
}

export function oldTown(kit: TownKit, seed: number, contacts: Contact[] = []) {
  const random = randomStream(seed + 47)
  const trim = randomStream(seed + 112)
  const craft = randomStream(seed + 905)
  const winter = new Winter(kit, seed)
  winter.shelter(contacts)
  const gables = kit.batch(gableEnds(), physical('gable'))
  const hips = hipRoof(kit)
  const panes = kit.batch(new T.PlaneGeometry(), litRooms())
  const bricks = kit.batch(openBox(), new T.MeshLambertMaterial({ map: masonry(seed) }))
  clockHall(kit, gables, panes, bricks, winter, random)
  chapelSpire(kit, gables, panes, bricks, winter, random)
  const houses = townLots(seed)
  for (const lot of houses) {
    street(new Frame(kit, lot.x, 0, lot.z, lot.yaw, lot.scale), gables, hips, panes, bricks, winter, lot, random, trim, craft)
  }
  const details = randomStream(seed + 316)
  for (const lot of annexLots(houses, seed)) {
    if (lot.hosts.length) annex(kit, lot, gables, panes, bricks, winter, details)
    else cottage(kit, lot, gables, panes, bricks, winter, details)
  }
  for (const { x, z, bright } of streetLamps(houses, seed)) {
    streetLamp(new Frame(kit, x, 0, z, Math.abs(Math.abs(x) - 24) < 4 ? Math.PI / 2 : 0), bright, winter)
  }
  farShore(kit, seed, gables, panes)
  approach(kit, winter)
  const awning = canopy(kit)
  for (const [i, stall] of marketLots(houses).entries()) {
    marketHut(new Frame(kit, stall.x, 0, stall.z, stall.yaw), gables, panes, awning, winter, i, trim)
  }
}
