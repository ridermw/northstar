import * as THREE from 'three'
import type { Surface } from '../materials.ts'
import { Batch } from './batch.ts'
import { BRIDGE_HALF, RAIL_Y, routeLength, sampleTrack } from './route.ts'

// Open the longer spans over the water; shorter ones approach the banks.
export const piers = [-BRIDGE_HALF, -145, -124, -102, -78, -53, -27, 0, 27, 53, 78, 102, 124, 145, BRIDGE_HALF] as const
const spans = piers.slice(1).map((end, i) => {
  const half = (end - piers[i]) / 2
  return { half, center: end - half, radius: half - 2.1 }
})
const snow = 0xeff7ff, coping = 0x8a93a0, cutStone = 0x685f61
const spring = 15.8, depth = 2.82, rise = 9.55, voussoirs = 33
// Weathered stone absorbs more of the lamp's amber than the surrounding snow.
const stoneBounce = 0.65
type Point = [number, number, number]
type SnowLedge = { left: Point; right: Point; side: number; frost: number }
type ViaductSurfaces = { walls?: Surface; lining?: Surface }

function masonryGeometry(positions: number[], colors: number[], uvs: number[], indices: number[]) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  return geometry
}

// Staggered granite courses with a darker mortar joint and a frosted top lip.
function granite(seed: number) {
  // Keep fallback texture noise independent of the geometry stream so that
  // switching detail never moves an icicle, facing stone or drift.
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const n = 256, pixels = new Uint8Array(n * n * 4)
  const stains = Array.from({ length: n }, (_, x) => 0.14 * Math.sin(x * 0.074) + 0.08 * Math.cos(x * 0.31) + random() * 0.11)
  for (let row = 0; row < n / 32; row++) {
    const offset = (row % 2 ? 32 : 0) + Math.floor(random() * 14)
    for (let col = 0; col < n / 64; col++) {
      const base = 92 + random() * 53, tint = random() * 0.16
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 64; x++) {
          const u = (col * 64 + x + offset) % n
          const i = ((row * 32 + y) * n + u) * 4
          const edge = Math.min(x, 63 - x, y, 31 - y) - random() ** 3 * 3
          const bevel = edge < 0 ? 0.4 : edge < 2 ? (y > 26 || x < 4 ? 1.42 : 0.67) : 1
          const grit = 56 * (random() - 0.5) + 12 * Math.sin(0.63 * x + Math.sin(y * 0.9) + col)
          const patches = Math.sin(u * 0.048 + row * 0.6) + Math.sin(u * 0.1 + y * 0.16 + row * 4.6)
          const lime = Math.max(0, patches - 0.72 + random() * 0.45) * 47
          const level = Math.min(255, (base * (1 - stains[u]) + grit + lime) * bevel)
          pixels[i] = level
          pixels[i + 1] = level * (0.84 + tint * 0.62)
          pixels[i + 2] = level * (0.72 + tint)
          pixels[i + 3] = 255
        }
      }
    }
  }
  const texture = new THREE.DataTexture(pixels, n, n)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

// The four inspection lights sit on the rising shoulders. The recess varies
// by bay, so reflected light grazes the uneven masonry at different angles.
function inspectionLamp(bay: number, height: number, recess: number, power: number) {
  const { center, radius } = spans[bay]
  const station = center - radius * Math.sqrt(1 - ((height - spring) / rise) ** 2) + 0.95
  const cross = depth - recess
  const { position, forward } = sampleTrack(station)
  return { bay, power, station, cross, x: position.x - cross * forward.z, y: height, z: position.z + cross * forward.x } as const
}

// The ground and masonry share the same four lamp sockets. Power is a
// relative intensity, not lumens. Coordinates here are in world metres.
export const inspectionLamps = [
  inspectionLamp(4, 19.8, 1.15, 24),
  inspectionLamp(6, 21.6, 1.72, 38),
  inspectionLamp(8, 21.8, 1.35, 53),
  inspectionLamp(11, 20.3, 1.87, 32),
] as const
const inspectionLights = new Map(inspectionLamps.map(lamp => [lamp.bay, lamp]))

function vaults(b: Batch) {
  const positions: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = []
  const slices = 8
  spans.forEach(({ center, radius }, bay) => {
    const lamp = inspectionLights.get(bay)
    const lampY = lamp?.y ?? spring, lampZ = lamp?.cross ?? 0
    const lampX = lamp ? lamp.station - center : 0
    // The hood and its rake shape the light on the stone, not the socket.
    const hood = 0.7 + lampZ * 0.35
    const rake = Math.sin(bay * 1.63) * 0.65
    if (lamp) {
      const x = lamp.station
      b.box(0x232737, x - 0.52, lampY + 0.49, lampZ, 1.24, 0.12, 0.12)
      b.box(0x343547, x, lampY + 0.37, lampZ, 0.55, 0.18, 0.55)
      b.box(0xffc781, x, lampY, lampZ, 0.37, 0.6, 0.37, 0, 0, true)
      b.box(0x282433, x, lampY - 0.34, lampZ, 0.44, 0.11, 0.44)
    }
    const profile: [number, number][] = []
    for (let y = -9; y < spring; y += 2) profile.push([radius, y])
    for (let i = 0; i <= voussoirs; i++) {
      const a = i * Math.PI / voussoirs
      profile.push([radius * Math.cos(a), spring + rise * Math.sin(a)])
    }
    for (let y = 15; y >= -9; y -= 2) profile.push([-radius, y])
    let length = 0
    profile.forEach(([x, y], row) => {
      if (row) length += Math.hypot(x - profile[row - 1][0], y - profile[row - 1][1])
      for (let j = 0; j <= slices; j++) {
        const z = depth * (2 * j / slices - 1)
        const i = positions.length / 3
        positions.push(center + x, y, z)
        uvs.push(z / 2.75 + bay * 0.37, length / 7.2 + 0.018 * Math.sin(0.66 * length + z + bay))
        const d2 = (x - lampX) ** 2 + (y - lampY) ** 2 + (z - lampZ) ** 2
        const distance = Math.sqrt(d2)
        const beam = z - lampZ + rake * (y - lampY)
        const throwLight = lamp ? lamp.power / (1 + d2 * 0.13 * hood + 0.18 * beam ** 2) : 0
        const course = 0.85 + 0.21 * Math.sin(2.9 * length + bay) + 0.12 * Math.cos(z * 4.6 + length)
        // The snow on the springing ledge reflects the lamplight upward. A
        // broken lip leaves cool gaps even directly beneath an inspection lamp.
        const snow = Math.exp(-((y - spring) ** 2) / 8 - ((z - lampZ) ** 2) / 4)
        const bounce = snow * (1.9 + 0.57 * Math.sin(3 * z + bay))
        const ceiling = THREE.MathUtils.smoothstep(y, lampY, lampY + 3)
        const wash = throwLight * (course + 0.5 * bounce + 1.31 * hood * ceiling) * (1 - THREE.MathUtils.smoothstep(distance, 3.8 + 1.7 * rake, 7.75))
        // Roll off the hottest granite directly behind the glass. The coarse
        // fallback courses otherwise lose their joints in the lamp core.
        const amber = stoneBounce * wash / (1 + (wash / 83) ** 2)
        const wet = 1 - 0.42 * Math.exp(-((y - 5.6) ** 2) / 5) - 0.34 * Math.exp(-((y - 14.5) ** 2) / 2.1)
        const sky = (0.42 + 0.86 * (z / depth) ** 2) * (0.8 + 0.13 * Math.sin(x + bay)) * wet
        const twilight = 0.25 + 0.75 * Math.abs(Math.cos(bay * 2.3 + 0.3))
        const rim = twilight * Math.max(0, z / depth) ** 3 * (1.23 + 0.37 * Math.cos(length * 1.3))
        colors.push(sky + 1.42 * amber + rim, sky * 1.12 + 0.52 * amber + rim, sky * 1.55 + 0.125 * amber + 1.34 * rim)
        if (row && j) indices.push(i - slices - 2, i - slices - 1, i, i, i - 1, i - slices - 2)
      }
    })
  })
  return masonryGeometry(positions, colors, uvs, indices)
}

// The facing stones stand proud of the wall, so even the underside has a
// silhouette when seen from the lake.
function arch(random: () => number, ledges: SnowLedge[]) {
  const positions: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = []
  // Light returning from the shelf reaches the outside of its own pier.
  // The wall above the shoulder and the far face stay in shadow.
  function reflectedLight([station, height, cross]: Point) {
    if (cross < 0 || height > 27) return 0
    for (const lamp of inspectionLamps) {
      const dx = station - piers[lamp.bay] - 1.48
      if (Math.abs(dx) > 7) continue
      const dy = height - spring
      const falloff = Math.exp(-(dx * dx / 8 + dy * dy / 36))
      const shelf = 0.42 + 0.58 * THREE.MathUtils.smoothstep(height, 5, 12)
      return lamp.power * 0.28 * falloff * shelf
    }
    return 0
  }
  function quad(a: Point, b: Point, c: Point, d: Point, shade: number, surface: 'wall' | 'edge' | 'block' | 'bevel' = 'wall', spill = 0) {
    const i = positions.length / 3
    // Cut wedges from the uninterrupted faces of the largest blocks.
    const pale = random() > 0.5
    const u = (pale ? 0.36 : 0.63) + random() * 0.08, v = pale ? 0.505 : 0.765
    for (const p of [a, b, c, d]) {
      positions.push(...p)
      const streak = Math.sin(p[0] * 0.84) + 0.72 * Math.cos(p[0] * 3.7 + p[1] * 0.16)
      const damp = 0.32 * Math.max(0, streak) + 0.31 * Math.exp(-((p[1] - 4) ** 2) / 9)
      const patina = Math.sin(1.66 * p[0] + p[1] * 1.81) * Math.cos(p[1] * 3.78 - 0.48 * p[0])
      const value = shade * (1.08 - damp) * (surface === 'bevel' ? 0.56 : 1.11 + 0.32 * patina)
      const ochre = surface === 'block' && pale ? 0.35 : 0.11
      const reflected = surface === 'bevel' ? 0 : reflectedLight(p) * (0.93 - 0.48 * damp)
      const light = stoneBounce * (spill + reflected)
      colors.push(value * (1 + ochre) + light, value * 1.13 + 0.38 * light, value * (1.35 + damp * 0.44 - 0.45 * ochre) + 0.096 * light)
      if (surface === 'block' || surface === 'bevel') uvs.push(u + (p === a || p === d ? 0 : 0.114), v + (p === a || p === b ? 0 : 0.078))
      else if (surface === 'edge') uvs.push(p[2] / 4.2, (p[1] + Math.abs(p[0])) / 4.2)
      else uvs.push(p[0] / 4.2, p[1] / 4.2)
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  for (const [bay, { center, radius, half }] of spans.entries()) {
    // Recessed courses under the coping interrupt the continuous deck.
    for (const sign of [-1, 1]) {
      const z = sign * 3.071
      const count = Math.ceil(half * 1.54)
      for (let i = 0; i < count; i++) {
        const x = center - half + 2 * half * i / count, end = x + 2 * half / count
        const shade = 0.7 + 0.65 * random()
        quad([x, 28.6, z], [end, 28.6, z], [end, 29.21, z], [x, 29.21, z], shade)
      }
    }
    const stone = (angle: number, size: number, z: number): Point => [
      center + (radius + size) * Math.cos(angle), spring + (rise + size) * Math.sin(angle), z,
    ]
    for (let i = 0; i < voussoirs; i++) {
      const a = Math.PI * i / voussoirs, b = Math.PI * (i + 1) / voussoirs
      const key = i === (voussoirs - 1) / 2
      for (const sign of [-1, 1]) {
        const z = depth * sign, face = z + (key ? 0.45 : 0.22 + 0.09 * random()) * sign
        const left = stone(b, 0, z), right = stone(a, 0, z)
        quad(left, right, [right[0], 28.53, z], [left[0], 28.53, z], 0.93)
        const size = key ? 1.68 : 1.14 + 0.13 * random()
        const chip = 0.5 + 0.5 * Math.sin(center * 3.17 + i * 14.9 + sign)
        const start = a + 0.003 + 0.004 * chip, end = b - 0.006 + 0.003 * chip
        const shade = key ? 3.4 : 1.24 + random() * 1.65
        const nick = 0.025 + 0.11 * chip ** 4
        quad(stone(start, nick, face), stone(start, size, face), stone(end, size, face), stone(end, 0, face), shade, 'block')
        // Angle the cut back to a narrow recessed seam on both shoulders.
        for (const [edge, angle] of [[a, start], [b, end]]) {
          const recess = z + 0.1 * sign
          quad(stone(edge, 0, recess), stone(edge, size, recess), stone(angle, size, face), stone(angle, 0, face), 0.32, 'block')
        }
        const lamp = inspectionLights.get(bay)
        const shoulder = Math.max(0, -Math.cos((a + b) / 2))
        const spill = lamp && sign > 0 ? lamp.power * 0.21 * shoulder ** 3 * (0.65 + 0.55 * chip) : 0
        quad(stone(a, 0, z), stone(a, 0, face), stone(b, 0, face), stone(b, 0, z), 0.84, 'block', spill)
        quad(stone(a, size, z), stone(a, size, face), stone(b, size, face), stone(b, size, z), 1.25, 'edge')
        const rim = face + sign * 0.054
        const moon = (1 - chip ** 2) * Math.max(0, Math.cos(a - 0.52))
        quad(stone(start, nick, rim), stone(start, 0.18, rim), stone(end, 0.18, rim), stone(end, 0.03, rim),
          0.86 + 1.48 * moon, 'block', 0.47 * spill)
        // Powder rests on the upper shoulders, not on the vertical jambs.
        const frost = Math.sin((a + b) / 2) ** 3 * (0.18 + 0.82 * random())
        if (frost > 0.43) ledges.push({ left: stone(start, size, rim), right: stone(end, size, rim), side: sign, frost })
      }
    }
    for (const side of [-1, 1]) {
      const x = center + radius * side, edge = center + half * side
      // Break up the tall faces at the wet foot, the cornice and the sheltered
      // frieze. The UVs remain continuous across these shadow bands.
      const levels = [5, 6.4, 12, 14.7, 15.4, 16, 24, 27.8, 28.53]
      for (const z of [-depth, depth]) {
        for (let j = 1; j < levels.length; j++) {
          const y = levels[j - 1], top = levels[j]
          const shade = top === 15.4 || top === 28.53 ? 0.29 : 0.74
          quad([x, y, z], [edge, y, z], [edge, top, z], [x, top, z], shade)
        }
      }
      const foot = center + (half - 2.67) * side
      for (const z of [-3.22, 3.22]) quad([foot, -9, z], [edge, -9, z], [edge, 5, z], [foot, 5, z], 0.88)
      quad([foot, -9, -3.22], [foot, -9, 3.22], [foot, 5, 3.22], [foot, 5, -3.22], 0.78, 'edge')
    }
  }
  // Project the pier stones from the wall with bevelled returns. The back is
  // already closed by the wall; using a second box here causes distant flicker.
  function quoin(x: number, y: number, side: number, w: number, h: number, front: number, back: number, shade: number, spill = 0) {
    const face: Point[] = [], base: Point[] = []
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const bevel = 0.022 + 0.085 * random() ** 2
      base.push([x + dx * w / 2, y + dy * h / 2, side * back])
      face.push([x + dx * (w / 2 - bevel), y + dy * (h / 2 - bevel), side * (front - bevel * 0.44)])
    }
    quad(face[0], face[1], face[2], face[3], shade, 'block', spill)
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4
      // Leave a blue bevel on the upward returns and a dark lower edge.
      quad(base[i], base[next], face[next], face[i], i === 2 ? 1.54 * shade : 0.46, 'bevel')
    }
  }
  for (const [bay, x] of piers.entries()) {
    for (const side of [-1, 1]) {
      const lamp = inspectionLights.get(bay)
      // Stagger the courses and taper the buttress into the spandrel. The
      // largest rough-cut blocks sit low on the 4.2 m pier shaft.
      const batter = 1.5 + 0.48 * Math.sin(x * 0.2)
      const courseHeight = (row: number) => 5.32 + row * 1.18 + 0.14 * Math.sin(2.15 * row + x)
      for (let row = 0; row < 19; row++) {
        const lower = courseHeight(row), upper = courseHeight(row + 1)
        const y = (lower + upper) / 2
        const taper = THREE.MathUtils.smoothstep(y, 12, 24)
        const width = 4.18 - batter * taper, left = x - width / 2
        const split = 0.5 + (row % 2 ? -1 : 1) * (0.07 + random() * 0.13)
        const projection = 3.05 + random() * 0.17 + 0.1 * (1 - taper)
        for (const [start, end] of [[0, split], [split, 1]]) {
          const bounce = lamp && side > 0 && end === 1 ? lamp.power * 0.087 * Math.exp(-((y - 13) ** 2) / 9) : 0
          const shade = (row === 8 ? 0.52 : 1) * (0.85 + 0.89 * random())
          quoin(left + width * (start + end) / 2, y, side, width * (end - start), upper - lower - 0.012,
            projection + 0.056 * Math.sin(4.1 * row + x + start), depth, shade, bounce)
        }
      }
      // Projecting corbels beneath a segmented springing table.
      for (const edge of [-1, 1]) {
        quoin(x + edge * 1.28, 14.94, side, 1.06, 0.81, 3.42, depth, 0.91 + random())
      }
      for (let i = -2; i <= 2; i++) {
        quoin(x + i * 0.95, 15.67, side, 0.94, 0.64, 3.56 + 0.08 * random(), 3.08, 1.12 + 0.8 * random())
      }
    }
  }
  return masonryGeometry(positions, colors, uvs, indices)
}

// A wind-scoured ledge has a long shallow shoulder on the deck, spilling
// over the stone in a scalloped lip. The two edges share one geometry.
function snowMantle(bridge: THREE.Group, random: () => number, ledges: SnowLedge[]) {
  const vertices: number[] = [], indices: number[] = [], colors: number[] = []
  function icicle(x: number, y: number, z: number, size: number, tip: number) {
    const start = vertices.length / 3
    for (let k = 0; k < 4; k++) {
      const angle = k * Math.PI / 2
      vertices.push(x + size * Math.cos(angle), y, z + size * Math.sin(angle))
      colors.push(0.74, 0.92, 1.38)
      indices.push(start + k, start + (k + 1) % 4, start + 4)
    }
    vertices.push(x + random() * 0.04, tip, z)
    colors.push(0.52, 0.76, 1.28)
  }
  // Thaw channels form in small groups under the projecting table stones.
  for (const x of piers.slice(1, -1)) {
    for (const side of [-1, 1]) {
      const block = x + (Math.floor(5 * random()) - 2) * 0.95
      for (let j = -2; j <= 2; j++) {
        icicle(block + 0.13 * j, 15.55, side * 3.47, 0.043 + random() * 0.045, 15.31 - 1.19 * random() ** 2)
      }
    }
  }
  for (const { left, right, side, frost } of ledges) {
    const p = vertices.length / 3
    for (const [x, y, z] of [left, right]) {
      const h = frost * (0.06 + random() * 0.17)
      vertices.push(x, y - 0.05, z, x, y + h, z - 0.09 * side, x, y + 0.025, depth * side)
      colors.push(0.19, 0.24, 0.34, 0.47 + h, 0.52 + h, 0.61 + h, 0.26, 0.3, 0.36)
    }
    indices.push(p, p + 1, p + 3, p + 1, p + 4, p + 3, p + 1, p + 2, p + 4, p + 2, p + 5, p + 4)
  }
  const count = Math.ceil(2 * BRIDGE_HALF / 0.23)
  for (const side of [-1, 1]) {
    let last = 0
    for (let i = 0; i <= count; i++) {
      const p = vertices.length / 3
      const x = (2 * i / count - 1) * BRIDGE_HALF
      const ridge = 0.04 * Math.sin(x * 4) + 0.056 * Math.sin(x * 1.44) + random() * 0.058 + 0.09 * Math.sin(x * 0.46)
      const lip = 3.37 + ridge * 0.44 + random() * 0.08
      const drift = Math.max(0, Math.sin(x * 1.33) + Math.cos(x * 0.42))
      const base = 29.51 - random() ** 4 * 0.13 - drift * 0.16
      const crust = 1.25 + random() * 0.16
      // Soot settles in scoured hollows. Vary the two shoulders independently
      // without consuming random draws or moving the icicles.
      const wind = Math.sin(x * 0.56 + side) + 0.82 * Math.cos(x * 1.02) + 0.5 * Math.sin(x * 3.75 - side)
      const soot = 0.24 + 0.72 * THREE.MathUtils.smoothstep(wind + 1.8 * ridge, -1, 1.98)
      vertices.push(x, 29.55, 2.19 * side, x, 29.96 + ridge, 2.63 * side,
        x, 30.07 + ridge, 2.99 * side, x, 29.99 + ridge, (lip - 0.1) * side,
        x, 29.84 + ridge, lip * side, x, base, (lip - 0.06) * side, x, base + 0.06, 3.11 * side)
      const lipShade = Math.max(0.08, soot + 0.11 * Math.sin(x * 6.65 + ridge) + 0.045 * Math.cos(x * 9.37))
      for (const shade of [0.56 * soot, soot, crust * soot, crust * lipShade, 0.84 * lipShade, 0.48 * lipShade, 0.18 * soot]) {
        colors.push(0.91 * shade, 0.97 * shade, 1.06 * shade)
      }
      if (i) {
        for (let j = 0; j < 6; j++) indices.push(last + j, last + j + 1, p + j, last + j + 1, p + j + 1, p + j)
      }
      last = p

      // Icicles grow in short clusters at melt channels, never along the track.
      if (i === 0 || i === count || drift < 0.54 || random() > 0.54) continue
      const size = 0.03 + random() * 0.064
      const tip = base - (0.1 + random() ** 2 * 0.61) * drift
      icicle(x, base + 0.09, (lip - 0.054) * side, size, tip)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  const mantle = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))
  mantle.name = 'Viaduct snow and icicles'
  bridge.add(mantle)
}

function pierTrim(b: Batch, x: number, side: number) {
  // The boundary markers carry the same compass as the tender.
  if (x !== 0 && Math.abs(x) !== 78 && Math.abs(x) !== 145) return
  b.cyl(0x44404a, x, 25.1, side * 3.12, 1.21, 0.4, 'z')
  b.hoop(0x635b56, x, 25.1, side * 3.34, 1.12)
  for (let i = 0; i < 4; i++) b.box(0x9f9587, x, 25.1, side * 3.35, i % 2 ? 1.1 : 1.73, 0.14, 0.12, 0, i * Math.PI / 4)
  b.cyl(coping, x, 25.1, side * 3.43, 0.23, 0.12, 'z')
  b.oval(snow, x, 26.26, side * 3.26, 0.72, 0.16, 0.21)
}

function masonry(scans: Surface | undefined, fallback: () => THREE.Texture, sheltered: boolean) {
  const settings = { side: THREE.DoubleSide, vertexColors: true } as const
  if (!scans) return new THREE.MeshLambertMaterial({ ...settings, map: fallback() })
  // UVs carry the world-space repeat. The bootstrapper owns all three maps.
  const relief = sheltered ? 0.71 : 0.91
  return new THREE.MeshStandardMaterial({
    ...settings,
    color: sheltered ? new THREE.Color(1.37, 1.76, 2.18) : new THREE.Color(3.16, 3.22, 3.66),
    map: scans.color, normalMap: scans.normal, normalScale: new THREE.Vector2(relief, relief),
    aoMap: scans.arm, aoMapIntensity: 0.7, roughnessMap: scans.arm,
    roughness: sheltered ? 0.77 : 0.84, metalness: 0,
    userData: { sharedMaps: true },
  })
}

// The survey drawing uses (station, elevation, cross). Sweep the continuous
// courses along the centreline. Individual fittings retain their rigid shapes.
function layOutBridge(bridge: THREE.Group) {
  const local = new THREE.Vector3(), matrix = new THREE.Matrix4(), yaw = new THREE.Matrix4()
  // Multiple vertices share the same section, e.g. all seven samples of a
  // snow lip. Reuse that frame rather than reintegrating the spiral per point.
  const sections = new Map<number, ReturnType<typeof sampleTrack>>()
  function frame(station: number) {
    let pose = sections.get(station)
    if (!pose) {
      pose = sampleTrack(station)
      sections.set(station, pose)
    }
    return pose
  }
  for (const mesh of bridge.children) {
    if (mesh instanceof THREE.InstancedMesh) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        local.setFromMatrixPosition(matrix)
        const { position: p, forward: f } = frame(local.x)
        matrix.premultiply(yaw.makeRotationY(-Math.atan2(f.z, f.x)))
        matrix.setPosition(p.x - f.z * local.z, local.y, p.z + f.x * local.z)
        mesh.setMatrixAt(i, matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    } else if (mesh instanceof THREE.Mesh) {
      const points = mesh.geometry.getAttribute('position')
      for (let i = 0; i < points.count; i++) {
        local.fromBufferAttribute(points, i)
        const { position: p, forward: f } = frame(local.x)
        points.setXYZ(i, p.x - f.z * local.z, local.y, p.z + f.x * local.z)
      }
      mesh.geometry.computeVertexNormals()
    }
  }
}

function crossing(parent: THREE.Group, stone: THREE.Material, seed: number, random: () => number, surfaces: ViaductSurfaces) {
  const bridge = new THREE.Group()
  bridge.name = 'Viaduct'
  parent.add(bridge)
  let map: THREE.DataTexture | undefined
  const fallback = () => map ??= granite(seed)
  const b = new Batch(), l = BRIDGE_HALF * 2
  const inner = new THREE.Mesh(vaults(b), masonry(surfaces.lining, fallback, true))
  inner.name = 'Viaduct vaults'
  const ledges: SnowLedge[] = []
  const facing = new THREE.Mesh(arch(random, ledges), masonry(surfaces.walls, fallback, false))
  facing.name = 'Viaduct facing'
  bridge.add(inner, facing)
  for (const [bay, x] of piers.entries()) {
    if (Math.abs(x) === BRIDGE_HALF) {
      b.box(cutStone, x, 9.7, 0, 4.2, 37.4, 5.6)
      b.box(cutStone, x, -2, 0, 5.33, 14, 6.42)
    }
    b.box(0x474749, x, 5.1, 0, 5.66, 0.39, 6.91)
    b.box(0x63636b, x, 5.35, 0, 5.71, 0.13, 7.02)
    b.box(0x211f24, x, 15.23, 0, 4.58, 0.44, 6.24)
    b.box(0x444249, x, 15.62, 0, 4.75, 0.56, 6.48)
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const dx = random() * 4 - 2
        const lit = inspectionLights.has(bay) && dx > 0.55 && side > 0
        b.oval(lit ? 0xb89c7b : 0x929aae, x + dx, 16, side * 3.29, 0.31 + random() * 0.64, 0.08 + random() * 0.23, 0.46)
        b.oval(0x818ca2, x - dx, 5.4, side * 3.37, 0.42 + random() * 0.48, 0.13, 0.26)
      }
      pierTrim(b, x, side)
      b.box(coping, x, 27.96, side * 3.08, 1.86, 0.68, 0.81)
      b.box(0x9caabd, x, 28.38, side * 3.2, 1.98, 0.17, 0.82)
      b.box(coping, x, 29.46, side * 2.94, 1.2, 0.86, 0.83)
      b.oval(0x94a2ba, x, 29.91, side * 2.98, 0.77, 0.35, 0.61)
    }
  }
  // Only the east end needs short sections. The overlap covers the outer
  // edge of the widest course on the tightest curve (3.24 / 124 per metre).
  function course(start: number, end: number) {
    const x = (start + end) / 2, w = end - start + 0.064
    b.box(cutStone, x, 28.82, 0, w, 0.8, 6.1)
    b.box(coping, x, 28.48, 0, w, 0.3, 6.42)
    b.box(0x5e5f68, x, 28.67, 0, w, 0.083, 6.47)
    b.box(0xc1cbdc, x, 29.38, 0, w, 0.38, 5.87)
    b.box(0x778394, x, 29.55, 0, w, 0.16, 3.14)
    for (const side of [-1, 1]) b.box(coping, x, 29.45, side * 2.88, w, 0.58, 0.54)
  }
  course(-BRIDGE_HALF, 53)
  for (let x = 53; x < BRIDGE_HALF; x += 2) course(x, Math.min(x + 2, BRIDGE_HALF))
  for (const side of [-1, 1]) {
    const count = Math.round(l / 1.32)
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * l / count - BRIDGE_HALF
      b.box(cutStone, x, 28.1, side * 2.96, 0.56, 0.47, 0.37)
      const deposit = Math.sin(x * 0.88) * 0.6 + Math.cos(x * 0.32) + random()
      if (deposit > 0.56) b.oval(0x969ca3, x, 28.7, side * 3.16, 0.53 + random() * 0.68, 0.07 * deposit, 0.19)
    }
  }
  snowMantle(bridge, random, ledges)
  b.finish(bridge, stone)
  layOutBridge(bridge)
}

export function buildRailway(parent: THREE.Group, seed: number, surfaces: ViaductSurfaces = {}) {
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const stone = new THREE.MeshLambertMaterial()
  crossing(parent, stone, seed, random, surfaces)
  // Keep the far banks out of the draw when riding beside the locomotive.
  const sectors = Array.from({ length: 4 }, () => new Batch())
  const sector = (d: number) => sectors[Math.floor((d / routeLength * 4 + 0.5) % 4)]
  const rest = routeLength - BRIDGE_HALF * 2
  const n = Math.ceil(rest / 4)
  for (let i = 0; i < n; i++) {
    const d = BRIDGE_HALF + rest * (i + 0.5) / n
    const b = sector(d)
    const { position: p, forward: f } = sampleTrack(d)
    const yaw = -Math.atan2(f.z, f.x)
    b.box(cutStone, p.x, 28.42, p.z, 4.16, 1.93, 5.1, yaw)
    b.box(snow, p.x, 29.42, p.z, 4.16, 0.36, 5.2, yaw)
    if (i % 5 === 2) {
      const foot = p.z < -255 ? 16 : -9
      b.box(cutStone, p.x, (foot + 27.52) / 2, p.z, 3.2, 27.52 - foot, 4.43, yaw)
      b.box(coping, p.x, 26.71, p.z, 5.38, 1.69, 5, yaw)
    }
  }
  const count = 3 * Math.round(routeLength / (3 * 0.94))
  // Ballast and soot darken the snow under the track, especially where it
  // leaves the stone bridge. The short strips follow the rounded bends.
  for (let i = 0; i < count; i+=3) {
    const d = routeLength * (i+1) / count
    if (d < BRIDGE_HALF || d > routeLength-BRIDGE_HALF) continue
    const {position:p,forward:f} = sampleTrack(d)
    const yaw = -Math.atan2(f.z, f.x)
    const ballast = i%2 ? 0x48414a : 0x514955
    sector(d).box(ballast,p.x,RAIL_Y-.41,p.z,2.93,.108,3.4,yaw)
  }
  for (let i = 0; i < count; i++) {
    const d = routeLength * i / count
    const b = sector(d)
    const { position: p, forward: f } = sampleTrack(d)
    const yaw = -Math.atan2(f.z, f.x)
    const icy = Math.min(d, routeLength - d) < BRIDGE_HALF && Math.sin(0.83 * d) + Math.cos(0.17 * d) > 0.22
    b.box(icy ? 0x949eaa : 0x493934, p.x, RAIL_Y - 0.3, p.z, 0.31, 0.19, 3.02, yaw)
    if (i % 3 === 0) {
      for (const side of [-1.03, 1.03]) {
        const plate = Math.sin(0.64 * d + side) + Math.cos(d * 1.3)
        const worn = plate > 0.84 ? 0x969ba6 : plate < -0.55 ? 0x5b5a62 : 0x777780
        const steel = Math.min(d, routeLength - d) > BRIDGE_HALF ? 0xb5b7c4 : worn
        b.box(steel, p.x - f.z * side, RAIL_Y - 0.106, p.z + f.x * side, 2.87, 0.212, 0.17, yaw)
      }
    }
  }
  for (const b of sectors) b.finish(parent, stone)
}
