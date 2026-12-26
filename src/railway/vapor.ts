import { DataTexture, LinearFilter } from 'three'

const clamp = (n: number) => Math.max(0, Math.min(1, n))
const smooth = (n: number) => n * n * (3 - 2 * n)

function turbulence(seed: number) {
  const grid = new Float32Array(32 ** 3)
  for (let i = 0; i < grid.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    grid[i] = seed / 4294967296 - 0.5
  }
  return (x: number, y: number, z: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z)
    const u = smooth(x - ix), v = smooth(y - iy), w = smooth(z - iz)
    const a = ix & 31, b = (ix + 1) & 31
    const c = (iy & 31) << 5, d = ((iy + 1) & 31) << 5
    const e = (iz & 31) << 10, f = ((iz + 1) & 31) << 10
    const front = (1 - v) * ((1 - u) * grid[a + c + e] + u * grid[b + c + e])
      + v * ((1 - u) * grid[a + d + e] + u * grid[b + d + e])
    const back = (1 - v) * ((1 - u) * grid[a + c + f] + u * grid[b + c + f])
      + v * ((1 - u) * grid[a + d + f] + u * grid[b + d + f])
    return (1 - w) * front + w * back
  }
}

// Bake four small volumes once. March down each column from the moon, then
// integrate towards the viewer: exposed ridges stay bright, folds self-shadow.
export function vaporAtlas(seed: number) {
  const noise = turbulence(seed)
  const size = 112, depth = 32
  const pixels = new Uint8Array((size * 2) ** 2 * 4)
  const light = new Float32Array(depth)
  for (let tile = 0; tile < 4; tile++) {
    for (let i = 0; i < size; i++) {
      const x = 2 * (i + 0.5) / size - 1
      light.fill(1)
      for (let j = size - 1; j >= 0; j--) {
        const y = 2 * (j + 0.5) / size - 1
        let opacity = 0, luma = 0
        for (let k = 0; k < depth; k++) {
          const z = 2 * (k + 0.5) / depth - 1
          const r2 = x * x + y * y + z * z
          if (r2 >= 1) continue
          const u = x * 3 + tile * 7.3, v = y * 3, w = z * 3
          const curl = noise(u + 8, v, w)
          const n = noise(u, v, w) + 0.6 * noise(u * 2 + curl, v * 2 - curl, w * 2)
            + 0.35 * noise(u * 4, v * 4 + 2 * curl, w * 4) + 0.2 * noise(u * 8, v * 8, w * 8)
          const density = smooth(clamp((0.36 - r2 + n * 0.72) * 5.1)) * clamp((1 - r2) * 5)
          const weight = (1 - opacity) * density * 0.38
          luma += weight * (0.159 + 0.8 * light[k] + 0.055 * y)
          opacity += weight
          light[k] *= 1 - 0.14 * density
        }
        const offset = 4 * ((j + (tile >> 1) * size) * size * 2 + i + (tile & 1) * size)
        const shade = 255 * clamp(luma / Math.max(opacity, 0.0001))
        // Warm reflected light only reaches the underside of the billow.
        const bounce = Math.max(0, -y)
        pixels[offset] = Math.min(255, shade * (1 + bounce * 0.28))
        pixels[offset + 1] = Math.min(255, shade * (1 + bounce * 0.08))
        pixels[offset + 2] = shade * (1 - bounce * 0.1)
        pixels[offset + 3] = 255 * smooth(clamp((opacity - 0.16) / 0.8))
      }
    }
  }
  const map = new DataTexture(pixels, size * 2, size * 2)
  map.minFilter = map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}
