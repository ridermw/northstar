import * as T from 'three'
import { Frame, TownKit, texture } from './batches.ts'
import { randomStream, treeRadius } from './layout.ts'

// Draw one reusable spray in leaf space. The gaps between twigs remain open
// when looking up from the parcels; mipmaps keep distant sprays continuous.
function foliage(seed: number) {
  const random = randomStream(seed)
  const size = 384
  const pixels = new Uint8Array(size * size * 4)
  function stroke(x: number, y: number, dx: number, dy: number, radius: number, shade: number) {
    const steps = Math.ceil(Math.hypot(dx, dy))
    for (let n = 0; n <= steps; n++) {
      const cx = Math.round(x + dx * n / steps), cy = Math.round(y + dy * n / steps)
      const r = Math.floor(radius * (1 - 0.8 * n / steps))
      for (let j = cy - r; j <= cy + r; j++) for (let i = cx - r; i <= cx + r; i++) {
        if (i < 0 || i >= size || j < 0 || j >= size) continue
        const p = (j * size + i) * 4
        pixels[p] = pixels[p + 1] = pixels[p + 2] = Math.min(255, 151 * shade)
        pixels[p + 3] = 255
      }
    }
  }
  stroke(192, 0, 0, 383, 10, 0.68)
  for (let i = 0; i < 68; i++) {
    const y = i * 5.2, t = y / size
    const sign = i % 2 ? 1 : -1
    const dx = sign * (0.36 + random() * 0.6) * 180 * Math.sqrt(1 - t)
    const dy = (0.33 + random() * 0.48) * (size - y) * 0.65
    const tone = 0.55 + random() * 0.5
    stroke(192, y, dx, dy, 9, tone)
    for (let j = 0; j < 40; j++) {
      const u = j / 40, k = (1 - u * 0.72) * (0.6 + random() * 0.5)
      const x = 192 + u * dx, z = y + u * dy
      const sx = sign * k * (j % 2 ? 57 : 9), sy = k * (j % 2 ? 9 : 63)
      const tint = tone + random() * 0.44
      stroke(x, z, sx, sy, 3, tint)
      for (let q = 0; q < 15; q++) {
        stroke(x + q * sx / 15, z + q * sy / 15, sign * (q % 2 ? 12 : -5), 10, 1, tint + random() * 0.35)
      }
    }
  }
  return texture(pixels, size, size)
}

function branchGeometry() {
  const vertices = [], uv = [], indices = []
  const segments = 3
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    for (let j = -1; j <= 1; j++) {
      vertices.push(j * 0.5, (1 - t) ** 1.45 - Math.abs(j) * 0.24 + 0.05 * Math.sin(8 * t), t)
      uv.push((j + 1) / 2, t)
      const v = i * 3 + j + 1
      if (i < segments && j < 1) indices.push(v, v + 3, v + 1, v + 3, v + 4, v + 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.computeVertexNormals()
  return geometry
}

function compassStar(kit: TownKit) {
  const points = [], colors = []
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * i / 8, next = a + Math.PI / 8
    const radius = (n: number) => n % 2 ? 0.52 : n % 4 ? 2.16 : n % 16 ? 3.05 : 3.35
    for (const side of [-1, 1]) {
      points.push(0, 0, side * 0.58, Math.sin(a) * radius(i), Math.cos(a) * radius(i), 0,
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
  for (const z of [-0.63, 0.63]) kit.light(0, 79.7, z, 16.5)
}

function spread(y: number) {
  const t = y / 78
  return 16.85 * (1 - t) + 0.28 + (3.75 - 3.2 * t) * Math.sin(t * Math.PI)
}

// Each swag hangs between two bough tips. The light string dips in and out of
// the foliage so no complete bright rings are visible from the square.
function garlands(kit: TownKit, seed: number) {
  const random = randomStream(seed + 780)
  for (let level = 0; level < 11; level++) {
    const base = 4.3 + level * 6.53
    const arcs = Math.max(3, Math.round(spread(base) * 0.57))
    const phase = random() * Math.PI * 2
    const count = Math.ceil(10.4 * spread(base) / arcs)
    for (let arc = 0; arc < arcs; arc++) {
      const sag = (1.5 + random() * 1.92) * Math.min(1, spread(base) / 7)
      const offset = random() * 0.88
      for (let i = 0; i < count; i++) {
        const u = i / count, a = phase + (arc + u) * 2 * Math.PI / arcs
        const y = base + Math.sin(a * 2 + phase) * 0.76 - sag * 4 * u * (1 - u)
        const r = Math.min(treeRadius - 0.4, spread(y) + offset + 0.54 * Math.cos(a * 5 - y * 0.28))
        const size = i === 0 ? 6.4 + random() * 2 : i % 5 === 0 ? 3.15 : 1.26 + random() * 0.83
        kit.light(Math.sin(a) * r, y, Math.cos(a) * r, size)
      }
    }
  }
}

export function greatFir(kit: TownKit, seed: number) {
  const random = randomStream(seed + 104)
  const decor = randomStream(seed + 392)
  const spray = kit.batch(branchGeometry(), new T.MeshLambertMaterial({
    map: foliage(seed), side: T.DoubleSide, alphaTest: 0.32, emissive: 0x050502,
  }))
  kit.needles.add(0x0c201b, 0, 39, 0, 24.2, 78, 24.2)
  const hook = kit.batch(new T.TorusGeometry(0.09, 0.016, 3, 7))
  for (let level = 0; level < 60; level++) {
    const base = 0.5 + level * 1.28
    const radius = spread(base)
    const count = Math.ceil(radius * 2.22 + 5)
    for (let b = 0; b < count; b++) {
      const angle = level * 2.4 + Math.PI * 2 * (b + 0.4 * random()) / count
      const f = new Frame(kit, 0, 0, 0, angle)
      // Neighbouring sprays droop together; the whorls break at different
      // heights on each side rather than tracing the edge of a cone.
      const whorl = Math.cos(base * 1.12 + 1.54 * Math.sin(3 * angle + base * 0.07))
      const lobe = Math.sin(5 * angle - base * 0.28) + 0.68 * Math.sin(angle + base * 0.37)
      const reach = (0.94 * whorl + 0.74 * lobe + random() * 2.25 - 1.27) * Math.min(1, radius / 5)
      const tip = Math.min(treeRadius - 0.84, radius + reach)
      const y = level === 0 ? 0.06 + random() * 0.58 : base + random() * 1.04 - 0.54 * whorl
      const length = Math.min(tip, 4.2 + random() * 2.7 + Math.max(0, reach))
      const width = Math.min(tip * 1.1, 3.45 + 2.1 * random())
      const drop = Math.min(78 - y, 2.7 + random() * 2.8 + 0.42 * reach)
      f.put(spray, random() < 0.5 ? 0x34593f : 0x4c643d, 0, y, tip - length, width, drop, length)
      for (const side of [-1, 1]) {
        const offset = side * width * 0.19
        const sprig = f.at(offset, y + 0.42, tip - length * 0.56, side * (0.2 + 0.51 * random()))
        sprig.put(spray, random() < 0.42 ? 0x4d7048 : 0x54623a, 0, 0, 0, width * 0.54, drop * 0.5, length * 0.52)
      }
      if (random() < 0.26 && tip > 1.8) {
        f.put(spray, 0xd4def2, 0, y + drop * 0.25, tip - length * 0.76,
          width * 0.59, drop * 0.61, length * 0.48)
      }
      // Short trails of pin lights nestle in the needles. Leave dark pockets
      // between them and put the occasional brighter lamp on an outer spray.
      const bulbs = decor() < 0.21 ? 0 : 2 + Math.floor(decor() * 3)
      const start = decor() * 0.16, slope = decor() - 0.5
      for (let i = 0; i < bulbs; i++) {
        const u = start + 0.087 * i
        const x = width * ((0.31 + u) * slope + 0.09 * decor())
        const bulbY = y + drop * (u ** 1.45 + 0.04) + decor() * 0.24
        const z = tip - length * u + 0.18
        const accent = i === 0 && decor() < 0.33
        const size = accent ? 4.3 + decor() * 1.94 : 0.87 + decor() ** 2 * 1.47
        f.light(x, bulbY, z, size)
        if (accent) f.put(kit.glow, 0xffdf8c, x, bulbY, z, 0.15, 0.18, 0.15)
      }
      if (y > 1.5 && tip > 1.1 && decor() < 0.35) {
        const size = 0.43 + decor() * 0.59
        const z = tip - 0.14
        f.box(0xe8b054, 0, y - 0.04, z, size * 0.24, 0.27, size * 0.24)
        const glassY = y - 0.15 - size / 2
        f.put(kit.brass, decor() < 0.62 ? 0xf81218 : 0xffb632, 0, glassY, z, size, size, size)
      }
    }
  }
  garlands(kit, seed)
  compassStar(kit)
  const wraps = [0xc21829, 0x25845d, 0xe4982c, 0x86202c, 0x205081]
  // Loose groups leave clear gaps between the low branches, not a perimeter.
  for (let i = 0; i < 48; i++) {
    const angle = Math.floor(i / 3) * Math.PI / 8 + 0.08 * (i % 3 - 1)
    const f = new Frame(kit, 0, 0, 0, angle).at(0, 0, 15.6 + random() * 1.42, random() - 0.5)
    const w = 0.55 + random() * 0.7, h = 0.5 + random() * 0.94, d = 0.6 + random() * 0.49
    const ribbon = i % 2 ? 0xffcb45 : 0xffedd4
    f.box(wraps[i % wraps.length], 0, h / 2, 0, w, h, d)
    f.box(ribbon, 0, h / 2, 0, 0.13, h + 0.02, d + 0.02)
    f.box(ribbon, 0, h / 2, 0, w + 0.02, h + 0.03, 0.13)
    for (const side of [-1, 1]) f.put(hook, ribbon, 0.12 * side, h + 0.09, 0, 1.7, 0.84, 2, side * 0.55)
  }
}
