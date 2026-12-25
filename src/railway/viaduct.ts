import * as THREE from 'three'
import { Batch } from './batch.ts'
import { BRIDGE_HALF, RAIL_Y, routeLength, sampleTrack } from './route.ts'

const bays = 18, pitch = 2 * BRIDGE_HALF / bays
const snow = 0xeff7ff, coping = 0x8a93a0, cutStone = 0x685f61

// Staggered granite courses with a darker mortar joint and a frosted top lip.
function granite(random: () => number) {
  const n = 256, pixels = new Uint8Array(n * n * 4)
  for (let row = 0; row < 16; row++) {
    const offset = row % 2 ? 16 : 0
    for (let col = 0; col < 8; col++) {
      const base = 58 + random() * 63
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 32; x++) {
          const i = ((row * 16 + y) * n + (col * 32 + x + offset) % n) * 4
          const level = base * (x === 0 || y === 0 ? 0.45 : y === 15 ? 1.46 : 1) + random() * 26
          pixels[i] = level
          pixels[i + 1] = level * 0.97
          pixels[i + 2] = level * 0.99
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

// One arch, including the inside of its vault. The facing stones stand proud
// of the wall, so even the underside has a silhouette when seen from the lake.
function arch() {
  const positions: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = []
  type Point = [number, number, number]
  function quad(a: Point, b: Point, c: Point, d: Point, shade: number, vault = false, block = false) {
    const i = positions.length / 3
    for (const p of [a, b, c, d]) {
      positions.push(...p)
      colors.push(shade, shade, shade)
      if (block) uvs.push(p === a || p === d ? 0.007 : 0.12, p === a || p === b ? 0.007 : 0.059)
      else uvs.push((vault ? p[2] : p[0]) / 8, (vault ? p[1] + Math.abs(p[0]) : p[1]) / 8)
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  const half = pitch / 2, radius = half - 2.1, spring = 15.8, depth = 2.82
  const stone = (angle: number, size: number, z: number): Point => [
    (radius + size) * Math.cos(angle), spring + (9.55 + size) * Math.sin(angle), z,
  ]
  const n = 27
  for (let i = 0; i < n; i++) {
    const a = Math.PI * i / n, b = Math.PI * (i + 1) / n
    quad(stone(a, 0, -depth), stone(a, 0, depth), stone(b, 0, depth), stone(b, 0, -depth), 0.6, true)
    for (const sign of [-1, 1]) {
      const z = depth * sign, face = z + (i === 13 ? 0.45 : 0.26) * sign
      const left = stone(b, 0, z), right = stone(a, 0, z)
      quad(left, right, [right[0], 28.53, z], [left[0], 28.53, z], 0.93)
      const size = i === 13 ? 1.61 : 1.17
      const start = a + 0.004, end = b - 0.004
      const shade = i === 13 ? 3.9 : 1.53 + (i % 3) * 0.29
      quad(stone(start, 0, face), stone(start, size, face), stone(end, size, face), stone(end, 0, face), shade, false, true)
      quad(stone(a, 0, z), stone(a, 0, face), stone(b, 0, face), stone(b, 0, z), 1.5, true)
      quad(stone(a, size, z), stone(a, size, face), stone(b, size, face), stone(b, size, z), 1.25, true)
      const rim = face + sign * 0.054
      quad(stone(a, 0.03, rim), stone(a, 0.17, rim), stone(b, 0.17, rim), stone(b, 0.03, rim), 2.94, false, true)
      const frost = Math.sin((a + b) / 2) ** 3
      quad(stone(a, size - 0.018, rim), stone(a, size + 0.14, rim), stone(b, size + 0.14, rim), stone(b, size - 0.018, rim), 1.6 + frost * 4, false, true)
    }
  }
  for (const side of [-1, 1]) {
    const x = radius * side
    for (const z of [-depth, depth]) quad([x, -9, z], [half * side, -9, z], [half * side, 28.53, z], [x, 28.53, z], 1)
    quad([x, -9, -depth], [x, -9, depth], [x, spring, depth], [x, spring, -depth], 0.64, true)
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
  const count = Math.ceil(2 * BRIDGE_HALF / 0.43)
  for (const side of [-1, 1]) {
    for (let i = 0; i <= count; i++) {
      const p = vertices.length / 3
      const x = (2 * i / count - 1) * BRIDGE_HALF
      const ridge = 0.04 * Math.sin(x * 4) + 0.056 * Math.sin(x * 1.44) + random() * 0.058
      const lip = 3.245 + ridge * 0.4 + random() * 0.058
      vertices.push(x, 29.61, 2.45 * side, x, 29.89 + ridge, 2.71 * side,
        x, 29.98 + ridge, 2.99 * side, x, 29.89 + ridge, lip * side,
        x, 29.65 - random() ** 4 * 0.28, (lip - 0.06) * side)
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

function crossing(parent: THREE.Group, stone: THREE.Material, random: () => number) {
  const bridge = new THREE.Group()
  bridge.position.z = 280
  bridge.rotation.y = -Math.atan(0.24)
  parent.add(bridge)
  const masonry = new THREE.MeshLambertMaterial({ map: granite(random), side: THREE.DoubleSide, vertexColors: true })
  const arches = new THREE.InstancedMesh(arch(), masonry, bays)
  const b = new Batch(), l = BRIDGE_HALF * 2
  for (let i = 0; i <= bays; i++) {
    const x = i * pitch - BRIDGE_HALF
    if (i < bays) arches.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x + pitch / 2, 0, 0))
    if (i === 0 || i === bays) b.box(cutStone, x, 9.7, 0, 4.2, 37.4, 5.6)
    b.box(cutStone, x, -2, 0, 5.33, 14, 6.44)
    b.box(coping, x, 5.1, 0, 5.66, 0.39, 6.91)
    b.box(snow, x, 5.36, 0, 5.84, 0.22, 7.13)
    b.box(0x413a3d, x, 15.23, 0, 4.78, 0.44, 6.34)
    b.box(coping, x, 15.62, 0, 5.19, 0.48, 6.86)
    b.box(snow, x, 15.98, 0, 5.33, 0.26, 7.04)
    for (const side of [-1, 1]) {
      b.oval(snow, x, 16.05, side * 3.13, 2.73, 0.36, 0.57)
      b.box(cutStone, x, 22.02, side * 2.92, 1.15, 11.99, 0.44)
      b.box(coping, x, 27.96, side * 3.08, 1.86, 0.68, 0.81)
      b.box(snow, x, 28.38, side * 3.2, 1.98, 0.17, 0.82)
      b.box(coping, x, 29.46, side * 2.94, 1.2, 0.86, 0.83)
      b.oval(snow, x, 29.91, side * 2.98, 0.77, 0.35, 0.61)
    }
  }
  bridge.add(arches)
  b.box(cutStone, 0, 28.82, 0, l, 0.8, 6.1)
  b.box(coping, 0, 28.48, 0, l, 0.3, 6.42)
  b.box(snow, 0, 28.7, 0, l, 0.13, 6.56)
  b.box(snow, 0, 29.38, 0, l, 0.38, 5.87)
  b.box(0x443e42, 0, 29.55, 0, l, 0.16, 3.14)
  for (const side of [-1, 1]) {
    b.box(coping, 0, 29.45, side * 2.88, l, 0.58, 0.54)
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
