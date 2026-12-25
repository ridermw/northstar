import * as T from 'three'
import { Frame, TownKit, texture } from './batches.ts'
import { randomStream } from './layout.ts'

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
        pixels[p] = 52 * shade
        pixels[p + 1] = 89 * shade
        pixels[p + 2] = 64 * shade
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
  const segments = 4
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    for (let j = -1; j <= 1; j++) {
      vertices.push(j * 0.5, (1 - t) ** 1.45 - Math.abs(j) * 0.24 + 0.04 * Math.sin(8 * t), t)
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
    const radius = (n: number) => n % 2 ? 0.54 : n % 4 ? 1.7 : n % 16 ? 2.55 : 3.35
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
  for (const z of [-0.63, 0.63]) kit.light(0, 79.7, z, 16)
}

export function greatFir(kit: TownKit, seed: number) {
  const random = randomStream(seed + 104)
  const spray = kit.batch(branchGeometry(), new T.MeshLambertMaterial({
    map: foliage(seed), side: T.DoubleSide, alphaTest: 0.32, emissive: 0x080903,
  }))
  kit.needles.add(0x102c23, 0, 39, 0, 25.6, 78, 25.6)
  const hook = kit.batch(new T.TorusGeometry(0.09, 0.016, 3, 7))
  const frost = kit.batch(new T.IcosahedronGeometry(0.5))
  for (let level = 0; level < 60; level++) {
    const base = 0.5 + level * 1.28
    const radius = 16.85 * (1 - base / 78) + 0.28
    const count = Math.ceil(radius * 2.54 + 5)
    for (let b = 0; b < count; b++) {
      const angle = level * 2.4 + Math.PI * 2 * (b + 0.4 * random()) / count
      const f = new Frame(kit, 0, 0, 0, angle)
      const tip = radius * (0.87 + random() * 0.15)
      const y = level === 0 ? 0.06 + random() * 0.58 : base + random() * 1.04
      const length = Math.min(tip, 3.7 + random() * 2.8)
      const width = Math.min(tip * 1.1, 3.1 + 2.3 * random())
      const drop = Math.min(78 - y, 2.5 + random() * 2.8)
      f.put(spray, random() < 0.5 ? 0xc3dec9 : 0xe0dbad, 0, y, tip - length, width, drop, length)
      for (const side of [-1, 1]) {
        const offset = side * width * 0.19
        const sprig = f.at(offset, y + 0.42, tip - length * 0.56, side * (0.2 + 0.51 * random()))
        sprig.put(spray, 0xf3edca, 0, 0, 0, width * 0.54, drop * 0.5, length * 0.52)
      }
      if (random() < 0.21) {
        // Small broken snow loads near the shoulder rather than white bands.
        f.put(frost, 0xdce7fa, 0, y + drop * 0.38, tip - length * 0.46,
          width * 0.26, 0.23, length * 0.53, 0, Math.atan(drop / length))
      }
      for (let i = 0; i < 2; i++) {
        const u = random() * 0.48
        const x = (random() - 0.5) * width * (0.28 + u)
        const bulbY = y + drop * (u ** 1.45 + 0.04) + random() * 0.26
        const z = tip - length * u + 0.14
        const size = 1.3 + random() ** 2 * 3.7
        f.light(x, bulbY, z, size)
        if (size > 3) f.put(kit.glow, 0xffdf8c, x, bulbY, z, 0.14, 0.17, 0.14)
      }
      if (y > 1.5 && random() < 0.28) {
        const size = 0.32 + random() * 0.52
        const z = tip - 0.32
        f.put(hook, 0xe6c269, 0, y + 0.01, z, 1, 1.8, 1)
        f.box(0xf5c66a, 0, y - 0.17, z, size * 0.3, 0.15, size * 0.3)
        const glassY = y - 0.22 - size / 2
        f.put(kit.brass, random() < 0.58 ? 0xf02015 : 0xffbe35, 0, glassY, z, size, size, size)
        f.put(kit.glow, 0xffde9b, -0.19 * size, glassY + 0.21 * size, z + size * 0.41, 0.065, 0.065, 0.065)
      }
    }
  }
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
