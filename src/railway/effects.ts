import * as THREE from 'three'
import { lamps, STACK_X, STACK_Y } from './train.ts'
import { PERIOD, trainPose } from './route.ts'

function texture(size: number, paint: (x: number, y: number) => [number, number]) {
  const pixels = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [luma, opacity] = paint(2 * (x + 0.5) / size - 1, 2 * (y + 0.5) / size - 1)
      const i = 4 * (y * size + x)
      pixels[i] = pixels[i + 1] = pixels[i + 2] = 255 * Math.min(1, Math.max(0, luma))
      pixels[i + 3] = 255 * Math.min(1, Math.max(0, opacity))
    }
  }
  const map = new THREE.DataTexture(pixels, size, size)
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

function headlight(engine: THREE.Group) {
  const map = texture(96, (x, y) => [1, Math.pow(Math.max(0, 1 - Math.hypot(x, y)), 3)])
  for (const { x, y, z, r } of lamps) {
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xffb34e, blending: THREE.AdditiveBlending, depthWrite: false }))
    halo.position.set(x + 0.42, y, z)
    halo.scale.setScalar(r * (z === 0 ? 17 : 12))
    engine.add(halo)
  }
  // A flared pool of light, with two sharp glints at rail gauge. No extra
  // lights or shadow maps are needed for the rest of the world.
  const spillMap = texture(128, (u, v) => {
    const x = (u + 1) / 2, z = v * 4.32
    const falloff = Math.min(1, x * 7) * (1 - x) ** 1.45
    const beam = Math.exp(-((z / (1.75 + 2.2 * x)) ** 2))
    const rail = Math.exp(-625 * (Math.abs(z) - 1.03) ** 2)
    return [1, (0.69 * beam + 0.54 * rail) * falloff * Math.min(1, (1 - Math.abs(v)) * 5)]
  })
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(24, 8.64), new THREE.MeshBasicMaterial({
    map: spillMap, color: 0xffb558, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }))
  spill.rotation.x = -Math.PI / 2
  spill.position.set(18.8, 0.07, 0)
  engine.add(spill)
}

function vaporTexture(seed: number) {
  const noise = new Float32Array(128 * 128)
  for (let i = 0; i < noise.length; i++) noise[i] = (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const value = (x: number, y: number) => noise[(x & 127) + ((y & 127) << 7)]
  const smooth = (u: number) => u * u * (3 - 2 * u)
  function sample(x: number, y: number) {
    const ix = Math.floor(x), iy = Math.floor(y), u = smooth(x - ix), v = smooth(y - iy)
    return (1 - v) * ((1 - u) * value(ix, iy) + u * value(ix + 1, iy)) + v * ((1 - u) * value(ix, iy + 1) + u * value(ix + 1, iy + 1))
  }
  return texture(128, (x, y) => {
    let cloud = 0
    for (let f = 4; f <= 64; f *= 2) cloud += (sample(x * f + f, y * f) - 0.5) / Math.sqrt(f)
    const density = 1 - Math.hypot(x, y) + cloud * 0.63
    return [0.57 + 0.35 * y + cloud * 0.69, Math.min(1, density * 1.42) * Math.min(1, (1 - Math.max(Math.abs(x), Math.abs(y))) * 8)]
  })
}

export function buildEffects(root: THREE.Group, engine: THREE.Group, camera: THREE.Camera, seed: number) {
  headlight(engine)
  const frequency = 12, count = 72
  const positions = new THREE.BufferAttribute(new Float32Array(count * 12), 3)
  const color = new THREE.BufferAttribute(new Float32Array(count * 16), 4)
  const uvs: number[] = [], indices: number[] = []
  for (let i = 0; i < count * 4; i += 4) {
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', color)
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  const steam = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map: vaporTexture(seed), transparent: true, depthWrite: false, vertexColors: true,
  }))
  steam.frustumCulled = false
  root.add(steam)
  const corner = new THREE.Vector3(), tone = new THREE.Color(), warm = new THREE.Color(0xffe1be), cold = new THREE.Color(0x758ba9)
  return (time: number) => {
    // Reconstruct each puff at its original chimney pose, so even a seek onto
    // a bend has the right exhaust history and does not need a warm-up step.
    const tick = time * frequency, newest = Math.floor(tick)
    for (let i = 0; i < count; i++) {
      const born = newest - count + 1 + i
      const age = (tick - born) / frequency, life = (tick - born) / count
      const phase = 2 * Math.PI * ((born % (PERIOD * frequency)) / (PERIOD * frequency))
      const swirl = phase * 827 + seed + age * 0.84
      const pulse = 0.5 + 0.5 * Math.cos(phase * 394 + 0.72 * Math.sin(phase * 155))
      const gust = Math.sin(phase * 96 + seed + age * 0.71)
      const { position: p, forward: f } = trainPose(born / frequency)
      p.addScaledVector(f, STACK_X)
      p.x -= age * (1.82 + 0.28 * gust) + 0.19 * Math.sin(phase * 394)
      p.z += age * (0.29 + 0.61 * gust) + life * 1.19 * Math.sin(swirl)
      p.y += STACK_Y + 2.01 * Math.log1p(age * 2.5) + age * 0.29 + Math.sqrt(life) * (gust + 1.01 * Math.cos(swirl) + pulse)
      const radius = (0.58 + 1.29 * Math.sqrt(age)) * (0.81 + 0.26 * pulse + 0.16 * Math.sin(phase * 673))
      const alpha = (0.39 + 0.36 * pulse) * (1 - life) ** 1.6 * Math.min(1, age * 10)
      tone.copy(warm).lerp(cold, 1 - 0.83 * Math.exp(-age * 1.56))
      const a = 0.53 * Math.sin(swirl), c = Math.cos(a), s = Math.sin(a)
      for (let j = 0; j < 4; j++) {
        const x = (j === 0 || j === 3 ? -1 : 1) * radius * 1.13
        const y = (j < 2 ? -1 : 1) * radius
        corner.set(c * x - s * y, s * x + c * y, 0).applyQuaternion(camera.quaternion).add(p)
        positions.setXYZ(i * 4 + j, corner.x, corner.y, corner.z)
        color.setXYZW(i * 4 + j, tone.r, tone.g, tone.b, alpha)
      }
    }
    positions.needsUpdate = color.needsUpdate = true
  }
}
