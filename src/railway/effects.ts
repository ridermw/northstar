import * as THREE from 'three'
import { lamps, STACK_X, STACK_Y } from './train.ts'
import { locomotiveDistance, PERIOD, sampleTrack, trainPose } from './route.ts'
import { vaporAtlas } from './vapor.ts'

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

function headlight(root: THREE.Group, engine: THREE.Group) {
  const map = texture(128, (x, y) => {
    const radius = Math.hypot(x, y)
    const rays = Math.cos(6 * Math.atan2(y, x)) ** 16
    return [1, Math.max(0, 1 - radius) ** 3 * (0.62 + 0.17 * rays)]
  })
  const halos = lamps.map(({ x, y, z, r }) => {
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xffac49, blending: THREE.AdditiveBlending, depthWrite: false }))
    halo.position.set(x + 0.12 + r * 0.34, y, z)
    engine.add(halo)
    return halo
  })
  // Follow the rails around bends instead of projecting glints onto the snow.
  const span = 28, segments = 24, width = 3
  const spillMap = texture(256, (u, v) => {
    const x = (u + 1) * span / 2, z = v * width
    const falloff = Math.min(1, x * 0.46) * (1 - (x / span) ** 2) / (1 + (x / 9) ** 2)
    const beam = Math.exp(-((z / (1.4 + 0.11 * x)) ** 2))
    const offset = Math.abs(z) - 1.03
    const rail = Math.exp(-480 * offset ** 2)
    const marker = Math.exp(-1.4 * offset ** 2 - (x / 4) ** 2)
    return [1, (0.3 * beam + 0.52 * rail + 0.21 * marker) * falloff * Math.min(1, (1 - Math.abs(v)) * 6)]
  })
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(span, 2 * width, segments), new THREE.MeshBasicMaterial({
    map: spillMap, color: 0xffab54, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }))
  spill.name = 'Rail glints'
  spill.frustumCulled = false
  root.add(spill)
  const strip = spill.geometry.getAttribute('position')
  return (time: number, dim: number) => {
    // Dip the main lamp through the platform. Leave both marker lights lit.
    halos.forEach((halo, i) => {
      halo.scale.setScalar(lamps[i].r * (i === 0 ? 17 - 7 * dim : 10))
      halo.material.opacity = i === 0 ? 1 - 0.47 * dim : 1
    })
    spill.material.opacity = 1 - 0.38 * dim
    const start = locomotiveDistance(time) + lamps[0].x
    for (let i = 0; i <= segments; i++) {
      const { position: p, forward: f } = sampleTrack(start + i * span / segments)
      strip.setXYZ(i, p.x + width * f.z, p.y + 0.03, p.z - width * f.x)
      strip.setXYZ(i + segments + 1, p.x - width * f.z, p.y + 0.03, p.z + width * f.x)
    }
    strip.needsUpdate = true
    // Transparent sorting uses the world-space vertices' centre even when
    // frustum culling is off. It must follow the train after a seek.
    spill.geometry.computeBoundingSphere()
  }
}

function billboards(root: THREE.Group, camera: THREE.Camera, count: number, map: THREE.DataTexture, additive: boolean) {
  const positions = new THREE.BufferAttribute(new Float32Array(count * 12), 3)
  const color = new THREE.BufferAttribute(new Float32Array(count * 16), 4)
  const uvs = new THREE.BufferAttribute(new Float32Array(count * 8), 2)
  const indices: number[] = []
  for (let i = 0; i < count * 4; i += 4) {
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', color)
  geometry.setAttribute('uv', uvs)
  geometry.setIndex(indices)
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, vertexColors: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  }))
  mesh.name = additive ? 'Lamp scattering' : 'Chimney exhaust'
  mesh.frustumCulled = false
  root.add(mesh)
  const corner = new THREE.Vector3()
  return {
    set(i: number, p: THREE.Vector3, rx: number, ry: number, angle: number, tone: THREE.Color, alpha: number, tile?: number) {
      const c = Math.cos(angle), s = Math.sin(angle)
      for (let j = 0; j < 4; j++) {
        const u = j === 1 || j === 2 ? 1 : 0, v = j < 2 ? 0 : 1
        const x = (2 * u - 1) * rx, y = (2 * v - 1) * ry
        corner.set(c * x - s * y, s * x + c * y, 0).applyQuaternion(camera.quaternion).add(p)
        const slot = i * 4 + j
        positions.setXYZ(slot, corner.x, corner.y, corner.z)
        color.setXYZW(slot, tone.r, tone.g, tone.b, alpha)
        if (tile === undefined) uvs.setXY(slot, u, v)
        else uvs.setXY(slot, ((tile & 1) + u) / 2, (((tile >> 1) & 1) + v) / 2)
      }
    },
    flush() {
      positions.needsUpdate = color.needsUpdate = uvs.needsUpdate = true
      geometry.computeBoundingSphere()
    },
  }
}

function scattering(root: THREE.Group, camera: THREE.Camera, seed: number) {
  const slices = 34, flakes = 112
  const map = texture(64, (x, y) => [1, Math.max(0, 1 - x * x - y * y) ** 3])
  const batch = billboards(root, camera, slices + flakes + 2, map, true)
  const ember = new THREE.Color(0xff5b1c)
  const center = new THREE.Vector3(), glow = new THREE.Color(0xffaa45), ice = new THREE.Color(0xffe4bb)
  const lamp = lamps[0]
  return (time: number, dim: number) => {
    const { position: p, forward: f } = trainPose(time)
    const phase = time / PERIOD
    const fire = 0.22 + 0.027 * Math.sin(phase * 2 * Math.PI * 471) + 0.012 * Math.cos(phase * 2 * Math.PI * 819)
    for (let i = 0; i < 2; i++) {
      const side = (i * 2 - 1) * 1.24
      center.set(p.x - 4.8 * f.x - side * f.z, p.y + 1.38, p.z - 4.8 * f.z + side * f.x)
      batch.set(slices + flakes + i, center, 1.64, 0.96, 0, ember, fire)
    }
    p.addScaledVector(f, lamp.x + lamp.r * 0.6)
    p.y += lamp.y
    function place(x: number, y: number, z: number) {
      center.set(p.x + x * f.x - z * f.z, p.y + y - x * 0.145, p.z + x * f.z + z * f.x)
    }
    // Integrate soft cross sections at intervals proportional to beam width.
    for (let i = 0; i < slices; i++) {
      const x = 3.4 * (Math.exp(1.9 * i / slices) - 1)
      const radius = 0.78 + (0.34 - 0.15 * dim) * x
      place(x, 0, 0)
      batch.set(i, center, radius, radius, 0, glow, 0.067 * (1 - 0.65 * dim) / (1 + (x / 5.7) ** 2))
    }
    // 159 traversals of a 14 m cell per lap almost cancel the train's
    // 2,224 m travel. Fade the flakes at the cell edges before recycling.
    for (let i = 0; i < flakes; i++) {
      const h = seed + i * 73.13
      const x = 14 * ((i * 0.618 + 160 - phase * 159) % 1)
      const y = 5 * ((i * 0.283 + 92 - phase * 90) % 1) - 2.5
      const z = 1.85 * Math.sin(h) + 0.24 * Math.cos(phase * 2 * Math.PI * 68 + h)
      const r = 0.047 + 0.021 * Math.sin(h * 3)
      const falloff = Math.max(0, 1 - (y * y + z * z) / (0.64 + 0.18 * x) ** 2)
      const alpha = Math.min(1, x, 14 - x, 2.5 - Math.abs(y), lamp.y + y - x * 0.145) * falloff / (1 + (x / 6) ** 2)
      place(x, y, z)
      batch.set(i + slices, center, r, 1.4 * r, -0.36, ice, Math.max(0, alpha))
    }
    batch.flush()
  }
}

export function buildEffects(root: THREE.Group, engine: THREE.Group, camera: THREE.Camera, seed: number) {
  const spill = headlight(root, engine), beam = scattering(root, camera, seed)
  const frequency = 10, count = 132
  const steam = billboards(root, camera, count * 2, vaporAtlas(seed), false)
  const tone = new THREE.Color(), silver = new THREE.Color(0xdce1e7), cold = new THREE.Color(0x9cabc2)
  const sight = new THREE.Vector3(), offset = new THREE.Vector3()
  function opacityScale(point: THREE.Vector3, age: number) {
    // A near billow spans many pixels. Thin the overlapping layers in view
    // space without moving them or weakening the narrow jet at the mouth.
    const depth = Math.abs(offset.subVectors(point, camera.position).dot(sight))
    const near = 1 - THREE.MathUtils.smoothstep(depth, 15, 62)
    const expansion = THREE.MathUtils.smoothstep(age, 0.08, 0.72)
    return THREE.MathUtils.smoothstep(depth, 0.6, 7) * (1 - near * (0.26 + 0.6 * expansion))
  }
  return (seconds: number) => {
    const time = seconds % PERIOD
    const { position } = trainPose(time)
    const dim = Math.exp(-((position.x / 53) ** 4 + ((position.z + 260) / 35) ** 2))
    spill(time, dim)
    beam(time, dim)
    sight.set(0, 0, -1).applyQuaternion(camera.quaternion)
    // Reconstruct each puff at its original chimney pose, so even a seek onto
    // a bend has the right exhaust history and does not need a warm-up step.
    const tick = time * frequency, newest = Math.floor(tick)
    for (let i = 0; i < count; i++) {
      const born = newest - count + 1 + i
      const age = (tick - born) / frequency, life = (tick - born) / count
      // The atlas has four tiles and there are 3,600 births per lap, so the
      // same clump, rotation and light continue through zero on every seek.
      const phase = 2 * Math.PI * (born / (PERIOD * frequency))
      const swirl = phase * 827 + seed + age * 0.84
      const pulse = 0.5 + 0.5 * Math.cos(phase * 394 + 0.72 * Math.sin(phase * 155))
      const gust = Math.sin(phase * 96 + seed + age * 0.71)
      const { position: p, forward: f } = trainPose(born / frequency)
      // Coast through the station with the regulator eased. In the westbound
      // tailwind slower diffusion would otherwise obscure the platform clock.
      const draft = 1 - 0.87 * Math.exp(-((p.x / 58) ** 4 + ((p.z + 260) / 35) ** 2))
      p.addScaledVector(f, STACK_X)
      // Entrainment carries the plume west. The circulating lobes widen
      // behind the tender, then unwind and thin over the last coach.
      const roll = Math.sqrt(life) * Math.sin(swirl)
      const billow = phase * 328 + age * 0.64 + 0.68 * gust
      // The jet leaves vertically before the wind catches it.
      p.addScaledVector(f, 1.34 * (1 - Math.exp(-age * 6)))
      p.x -= age * (2.8 + 0.21 * gust) + 1.32 * roll
      p.z += age * (0.13 + 0.29 * gust) + 1.12 * roll
      p.y += STACK_Y + 1.48 * Math.log1p(age * 3.6) + age * 0.81 + Math.sqrt(life) * (1.2 * gust + 1.55 * Math.cos(billow) + pulse)
      // Keep the stack jet dense. As its cross section grows, distribute the
      // same mass across a wider area and leave gaps between drifting packets.
      const packet = 0.5 + 0.5 * Math.cos(phase * 168 + 1.2 * gust + age * 0.29)
      const mixing = age ** 2 / (age ** 2 + 2.1)
      // The channel opens to crosswind at the eastern spans. Break up old
      // exhaust crossing the inlet, without tying its opacity to the camera.
      const exposure = THREE.MathUtils.smoothstep(p.x, 20, 80) * THREE.MathUtils.smoothstep(p.z, 225, 280)
      const shear = exposure * THREE.MathUtils.smoothstep(age, 0.32, 1.85)
      // Sheltered steam rises and expands before the inlet wind tears it
      // apart. Ease in after emission, leaving the stack mouth unobstructed.
      const rise = (1 - shear) * draft * THREE.MathUtils.smoothstep(age, 0, 2.6)
      // The cool, entrained tail flattens over the coaches rather than
      // continuing to climb at the same rate as the hot jet.
      p.y += rise * (1.75 + 0.73 * packet) - 2.9 * THREE.MathUtils.smoothstep(age, 4.8, 9.6)
      const radius = (0.61 + 1.79 * age ** 0.64) * (0.83 + 0.27 * pulse + 0.15 * Math.cos(billow) + 0.08 * rise)
        * (1 - mixing * (0.23 - 0.19 * packet) - shear * (0.22 - 0.15 * pulse))
      // Let the last, thin eddies dissipate first. Keep denser lobes intact
      // over the coaches rather than spreading a translucent veil over town.
      const dilution = (1 - mixing * (0.78 - 0.68 * packet ** 2)) / (1 + (age / 7.2) ** 2)
      const gaps = 1 - shear * (0.89 + 0.08 * THREE.MathUtils.smoothstep(age, 3, 6) - 0.2 * pulse ** 2)
      const fade = (1 - life ** 2) ** 2 * (1 - THREE.MathUtils.smoothstep(age, 8.2, 12.1))
      const alpha = Math.min(1, draft * dilution * gaps * (0.63 + 0.37 * pulse) * fade * Math.min(1, age * 10) * (1 + 0.24 * rise))
      tone.copy(cold).lerp(silver, 0.42 + 0.35 * Math.exp(-age * 1.8)).multiplyScalar(1 - 0.38 * mixing)
      const a = 0.42 * Math.sin(swirl) + 0.22 * Math.sin(billow)
      steam.set(i * 2, p, radius * 1.09, radius, a, tone, alpha * opacityScale(p, age), born)
      const rollRadius = radius * Math.min(0.7, age * 0.65)
      const lift = Math.cos(swirl)
      p.y += rollRadius * (lift - 0.72 * rise)
      p.z += rollRadius * Math.sin(swirl)
      tone.multiplyScalar(0.96 + 0.44 * lift)
      steam.set(i * 2 + 1, p, radius * 0.76, radius * 0.66, -a, tone, alpha * 0.68 * opacityScale(p, age), born + 2)
    }
    steam.flush()
  }
}
