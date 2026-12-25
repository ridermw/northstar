import * as THREE from 'three'
import { Batch } from './batch.ts'
import { BRIDGE_HALF, RAIL_Y, routeLength, sampleTrack } from './route.ts'

// Open the longer spans over the water; shorter ones approach the banks.
const piers = [-BRIDGE_HALF, -145, -124, -102, -78, -53, -27, 0, 27, 53, 78, 102, 124, 145, BRIDGE_HALF]
const spans = piers.slice(1).map((end, i) => {
  const half = (end - piers[i]) / 2
  return { half, center: end - half, radius: half - 2.1 }
})
const snow = 0xeff7ff, coping = 0x8a93a0, cutStone = 0x685f61
const spring = 15.8, depth = 2.82, rise = 9.55, voussoirs = 33
type Point = [number, number, number]

// Staggered granite courses with a darker mortar joint and a frosted top lip.
function granite(random: () => number) {
  const n = 512, pixels = new Uint8Array(n * n * 4)
  const stains = Array.from({ length: n }, (_, x) => 0.14 * Math.sin(x * 0.074) + 0.08 * Math.cos(x * 0.31) + random() * 0.11)
  for (let row = 0; row < 16; row++) {
    const offset = (row % 2 ? 32 : 0) + Math.floor(random() * 14)
    for (let col = 0; col < 8; col++) {
      const base = 98 + random() * 62, tint = random() * 0.16
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 64; x++) {
          const u = (col * 64 + x + offset) % n
          const i = ((row * 32 + y) * n + u) * 4
          const edge = Math.min(x, 63 - x, y, 31 - y) - random() ** 3 * 3
          const bevel = edge < 0 ? 0.4 : edge < 2 ? (y > 26 || x < 4 ? 1.42 : 0.67) : 1
          const grit = 77 * (random() - 0.5) + 15 * Math.sin(0.63 * x + Math.sin(y * 0.9) + col)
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

// Bake the light reflected from the snow into the inner masonry. Follow the
// ellipse by arc length so the courses don't pinch or reverse at the crown.
function vaults(map: THREE.Texture) {
  const positions: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = []
  const slices = 8
  spans.forEach(({ center, radius }, bay) => {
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
        uvs.push(z / 8 + bay * 0.37, length / 8)
        const dy = (y - 20.5 + 1.3 * Math.sin(bay * 13 + x / 4)) / 11
        const light = 0.79 + 0.18 * Math.sin(2.65 * bay + x * 0.13) + 0.11 * Math.cos(bay * 4.76)
        const wash = light * Math.exp(-dy * dy - 0.085 * (z - 0.23) ** 2)
        colors.push(0.04 + wash, 0.065 + 0.56 * wash, 0.115 + 0.29 * wash)
        if (row && j) indices.push(i - slices - 2, i - slices - 1, i, i, i - 1, i - slices - 2)
      }
    })
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide }))
}

// The facing stones stand proud of the wall, so even the underside has a
// silhouette when seen from the lake.
function arch(random: () => number) {
  const positions: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = []
  function quad(a: Point, b: Point, c: Point, d: Point, shade: number, surface: 'wall' | 'edge' | 'block' = 'wall', warmth = 0) {
    const i = positions.length / 3
    const tile = Math.floor(random() * 8) / 8
    for (const p of [a, b, c, d]) {
      positions.push(...p)
      const streak = 1 + 0.17 * Math.sin(p[0] * 0.84) + 0.12 * Math.cos(p[0] * 3.7 + p[1] * 0.16)
      const value = shade * streak
      colors.push(value * (1.34 + warmth * 3.7), value * (1.12 + warmth * 1.07), value * (1 + warmth * 0.14))
      if (surface === 'block') uvs.push(tile + (p === a || p === d ? 0.034 : 0.122), p === a || p === b ? 0.007 : 0.056)
      else if (surface === 'edge') uvs.push(p[2] / 8, (p[1] + Math.abs(p[0])) / 8)
      else uvs.push(p[0] / 8, p[1] / 8)
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  for (const { center, radius, half } of spans) {
    // Recessed courses under the coping interrupt the long, straight deck.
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
        const start = a + 0.004, end = b - 0.004
        const shade = key ? 3.3 : 1.27 + random() * 0.93
        quad(stone(start, 0, face), stone(start, size, face), stone(end, size, face), stone(end, 0, face), shade, 'block')
        quad(stone(a, 0, z), stone(a, 0, face), stone(b, 0, face), stone(b, 0, z), 1.45, 'block', 1.56)
        quad(stone(a, size, z), stone(a, size, face), stone(b, size, face), stone(b, size, z), 1.25, 'edge')
        const rim = face + sign * 0.054
        quad(stone(a, 0.03, rim), stone(a, 0.21, rim), stone(b, 0.21, rim), stone(b, 0.03, rim), 2.13, 'block', 0.75)
        const frost = Math.sin((a + b) / 2) ** 3 * random()
        quad(stone(a, size - 0.018, rim), stone(a, size + 0.12 + frost * 0.22, rim),
          stone(b, size + 0.14, rim), stone(b, size - 0.018, rim), 1.6 + frost * 8, 'block')
      }
    }
    for (const side of [-1, 1]) {
      const x = center + radius * side, edge = center + half * side
      for (const z of [-depth, depth]) quad([x, -9, z], [edge, -9, z], [edge, 28.53, z], [x, 28.53, z], 1)
      const foot = center + (half - 2.67) * side
      for (const z of [-3.22, 3.22]) quad([foot, -9, z], [edge, -9, z], [edge, 5, z], [foot, 5, z], 0.88)
      quad([foot, -9, -3.22], [foot, -9, 3.22], [foot, 5, 3.22], [foot, 5, -3.22], 0.78, 'edge')
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// A wind-scoured ledge has a long shallow shoulder on the deck, spilling
// over the stone in a scalloped lip. The two edges share one geometry.
function snowMantle(bridge: THREE.Group, random: () => number) {
  const vertices: number[] = [], indices: number[] = []
  const count = Math.ceil(2 * BRIDGE_HALF / 0.24)
  for (const side of [-1, 1]) {
    for (let i = 0; i <= count; i++) {
      const p = vertices.length / 3
      const x = (2 * i / count - 1) * BRIDGE_HALF
      const ridge = 0.04 * Math.sin(x * 4) + 0.056 * Math.sin(x * 1.44) + random() * 0.058 + 0.09 * Math.sin(x * 0.46)
      const lip = 3.265 + ridge * 0.4 + random() * 0.078
      const drift = Math.max(0, Math.sin(x * 1.33) + Math.cos(x * 0.42)) * 0.16
      vertices.push(x, 29.61, 2.45 * side, x, 29.89 + ridge, 2.71 * side,
        x, 29.98 + ridge, 2.99 * side, x, 29.89 + ridge, lip * side,
        x, 29.65 - random() ** 4 * 0.22 - drift, (lip - 0.06) * side)
      if (i === 0) continue
      for (let k = p; k < p + 4; k++) indices.push(k - 5, k - 4, k, k - 4, k + 1, k)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  bridge.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: snow, side: THREE.DoubleSide })))
}

function pierTrim(b: Batch, x: number, side: number, random: () => number) {
  // Stepped quoins and a recessed panel under the springing line.
  for (const edge of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const width = i % 2 ? 0.76 : 0.51
      const color = [0x81797b, 0x716a70, 0x928989][Math.floor(random() * 3)]
      b.box(color, x + edge * (2.14 - width / 2), 5.88 + i * 0.79, side * 2.86, width, 0.74, 0.22)
    }
    b.box(0x514850, x + edge * 1.13, 10.24, side * 2.88, 0.2, 9.63, 0.19)
    b.box(coping, x + edge * 0.62, 21.82, side * 3.06, 0.18, 11.61, 0.31)
  }
  b.box(0x473c43, x, 22.02, side * 2.92, 1.15, 11.99, 0.44)
  for (let i = 0; i < 9; i++) {
    b.box(i % 2 ? 0x726974 : cutStone, x, 16.96 + i * 1.12, side * 3.14, 0.79, 1.07, 0.13)
  }
  // The boundary markers carry the same compass as the tender.
  if (x !== 0 && Math.abs(x) !== 78 && Math.abs(x) !== 145) return
  b.cyl(0x44404a, x, 25.1, side * 3.17, 1.21, 0.3, 'z')
  b.hoop(coping, x, 25.1, side * 3.34, 1.12)
  for (let i = 0; i < 4; i++) b.box(0x9f9587, x, 25.1, side * 3.35, i % 2 ? 1.1 : 1.73, 0.14, 0.12, 0, i * Math.PI / 4)
  b.cyl(coping, x, 25.1, side * 3.43, 0.23, 0.12, 'z')
  b.oval(snow, x, 26.26, side * 3.26, 0.72, 0.16, 0.21)
}

function crossing(parent: THREE.Group, stone: THREE.Material, random: () => number) {
  const bridge = new THREE.Group()
  bridge.position.z = 280
  bridge.rotation.y = -Math.atan(0.24)
  parent.add(bridge)
  const map = granite(random)
  const masonry = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, vertexColors: true })
  bridge.add(vaults(map), new THREE.Mesh(arch(random), masonry))
  const b = new Batch(), l = BRIDGE_HALF * 2
  for (const x of piers) {
    if (Math.abs(x) === BRIDGE_HALF) {
      b.box(cutStone, x, 9.7, 0, 4.2, 37.4, 5.6)
      b.box(cutStone, x, -2, 0, 5.33, 14, 6.42)
    }
    b.box(coping, x, 5.1, 0, 5.66, 0.39, 6.91)
    b.box(0xa4b3c7, x, 5.35, 0, 5.71, 0.13, 7.02)
    b.box(0x413a3d, x, 15.23, 0, 4.78, 0.44, 6.34)
    b.box(coping, x, 15.62, 0, 5.19, 0.48, 6.86)
    b.box(0x9cabbf, x, 15.91, 0, 5.25, 0.14, 6.97)
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const dx = random() * 4 - 2
        b.oval(snow, x + dx, 15.96, side * 3.13, 0.47 + random() * 0.64, 0.12 + random() * 0.22, 0.47)
        b.oval(snow, x - dx, 5.4, side * 3.37, 0.62 + random() * 0.48, 0.19, 0.26)
      }
      pierTrim(b, x, side, random)
      b.box(coping, x, 27.96, side * 3.08, 1.86, 0.68, 0.81)
      b.box(snow, x, 28.38, side * 3.2, 1.98, 0.17, 0.82)
      b.box(coping, x, 29.46, side * 2.94, 1.2, 0.86, 0.83)
      b.oval(snow, x, 29.91, side * 2.98, 0.77, 0.35, 0.61)
    }
  }
  b.box(cutStone, 0, 28.82, 0, l, 0.8, 6.1)
  b.box(coping, 0, 28.48, 0, l, 0.3, 6.42)
  b.box(0xb2becd, 0, 28.67, 0, l, 0.083, 6.47)
  b.box(snow, 0, 29.38, 0, l, 0.38, 5.87)
  b.box(0x443e42, 0, 29.55, 0, l, 0.16, 3.14)
  for (const side of [-1, 1]) {
    b.box(coping, 0, 29.45, side * 2.88, l, 0.58, 0.54)
    const count = Math.round(l / 1.32)
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * l / count - BRIDGE_HALF
      b.box(cutStone, x, 28.1, side * 2.96, 0.56, 0.47, 0.37)
      const deposit = Math.sin(x * 0.88) * 0.6 + Math.cos(x * 0.32) + random()
      if (deposit > 0.56) b.oval(snow, x, 28.7, side * 3.16, 0.53 + random() * 0.68, 0.07 * deposit, 0.19)
    }
  }
  snowMantle(bridge, random)
  b.finish(bridge, stone)
}

export function buildRailway(parent: THREE.Group, seed: number) {
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const stone = new THREE.MeshLambertMaterial()
  crossing(parent, stone, random)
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
    b.box(0x493934, p.x, RAIL_Y - 0.3, p.z, 0.31, 0.19, 3.02, yaw)
    if (i % 3 === 0) {
      for (const side of [-1.03, 1.03]) {
        b.box(0xb5b7c4, p.x - f.z * side, RAIL_Y - 0.106, p.z + f.x * side, 2.87, 0.212, 0.17, yaw)
      }
    }
  }
  for (const b of sectors) b.finish(parent, stone)
}
