import * as T from 'three'
import { Batch, Frame, TownKit, texture } from './batches.ts'
import type { Contact } from './fir.ts'
import { randomStream } from './layout.ts'

// A rounded rectangle gives the snow a tighter occlusion gradient at the
// foundations than a blurred ellipse, particularly on the long town hall.
function groundPatch(warm: boolean) {
  const pixels = new Uint8Array(64 * 64 * 4)
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const u = (x - 31.5) / 32, v = (y - 31.5) / 32
    const r = (u ** 6 + v ** 6) ** (1 / 6)
    const falloff = Math.max(0, Math.min(1, (1 - r) / 0.58))
    const alpha = warm ? Math.max(0, 1 - Math.hypot(u, v)) ** 2 : falloff ** 2
    pixels.set([255, 255, 255, Math.round(alpha * 255)], (64 * y + x) * 4)
  }
  const material = new T.MeshBasicMaterial({
    map: texture(pixels, 64, 64), transparent: true, depthWrite: false,
    opacity: warm ? 0.95 : 0.86, fog: !warm,
    blending: warm ? T.AdditiveBlending : T.NormalBlending,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  })
  if (warm) unevenPool(material)
  return material
}

// Trodden snow and rough walls break lamplight into uneven pools: a small pale
// core near the source, then an amber skirt whose edge wanders. World-space
// variation keeps neighbouring pools from repeating the same oval.
function unevenPool(material: T.MeshBasicMaterial) {
  material.customProgramCacheKey = () => 'town-light-pool'
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 ground;\nvarying float wall;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        ground = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        wall = 1.0 - abs(normalize(instanceMatrix[1].xyz).y);`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 ground;\nvarying float wall;')
      .replace('#include <map_fragment>', `
        vec2 q = vMapUv * 2.0 - 1.0;
        vec2 g = vec2(ground.x * 0.8 + ground.z * 0.6, ground.z * 0.8 - ground.x * 0.6 + ground.y * 0.9);
        vec2 drift = vec2(sin(g.y * 0.47 + 1.3 * sin(g.x * 0.31)), sin(g.x * 0.53 + 1.1 * sin(g.y * 0.37 + 2.0)));
        // Masonry takes a smooth wash; ripples there would read as stripes.
        drift *= 1.0 - wall;
        float edge = max(abs(q.x), abs(q.y));
        float r = length(q + 0.17 * drift * (1.0 - edge));
        float skirt = pow(max(0.0, 1.0 - r), 2.0);
        float core = pow(max(0.0, 1.0 - 2.1 * r), 2.0);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0, 1.12, 1.3), core);
        diffuseColor.a *= (0.62 * skirt + 1.05 * core) * (0.92 + 0.3 * drift.x * drift.y) * mix(1.0, 0.6, wall);`)
  }
}

function chimneySmoke(time: T.IUniform<number>) {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time },
    vertexShader: `
      uniform float time;
      varying vec2 puff;
      varying float opacity;
      void main() {
        vec4 source = instanceMatrix[3];
        float age = fract(time / 7.5 + instanceMatrix[0][0]);
        float scale = instanceMatrix[1][1];
        float wave = source.x + 4.2 * age + time * 0.62831853;
        source.xyz += scale * vec3(-6.5 * age * age + 0.72 * age * sin(wave),
                                    8.5 * age, age * (1.9 + cos(wave)));
        vec4 p = modelViewMatrix * source;
        p.xy += position.xy * (1.6 + 5.7 * age) * scale;
        gl_Position = projectionMatrix * p;
        puff = position.xy * 2.0;
        opacity = 0.245 * smoothstep(0.0, 0.085, age) * (1.0 - age)
                  * (1.0 - smoothstep(300.0, 860.0, -p.z));
      }`,
    fragmentShader: `
      varying vec2 puff;
      varying float opacity;
      void main() {
        vec2 p = puff + 0.07 * sin(puff.yx * vec2(8.0, 6.0));
        float density = max(0.0, 1.0 - dot(p,p));
        gl_FragColor = vec4(0.70, 0.76, 0.87, density * density * opacity);
      }`,
  })
}

export class Winter {
  private shadow: Batch
  private pool: Batch
  private bank: Batch
  private smoke: Batch
  private random: () => number

  constructor(kit: TownKit, seed: number) {
    this.random = randomStream(seed + 638)
    this.shadow = kit.batch(new T.PlaneGeometry().rotateX(-Math.PI / 2), groundPatch(false))
    this.pool = kit.batch(new T.PlaneGeometry().rotateX(-Math.PI / 2), groundPatch(true))
    this.bank = kit.banks
    this.smoke = kit.batch(new T.PlaneGeometry(), chimneySmoke(kit.time))
  }

  foundation(f: Frame, width: number, depth: number, banks = true) {
    f.put(this.shadow, 0x091329, 0, 0.027, 0, width * 2.17, 1, depth * 2.17)
    if (!banks) return
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - 0.1)
      const z = (this.random() - 0.5) * depth * 0.46
      f.put(this.bank, 0xdce6f9, x, 0, z, 1.4 + this.random() * 0.78,
        0.45 + this.random() * 0.65, depth * (0.36 + this.random() * 0.32))
      for (const end of [-1, 1]) {
        if (this.random() < 0.24) continue
        f.put(this.bank, 0xe3ecff, side * width * 0.32, 0, end * depth / 2,
          width * 0.38, 0.37 + this.random() * 0.63, 1.4 + this.random() * 1.2)
      }
    }
  }

  // Parcels and the low boughs reuse the foundation batch. Overlapping lobes
  // keep the tree's edge irregular and leave the open snow beyond it clear.
  shelter(contacts: Contact[]) {
    for (let i = 0; i < 17; i++) {
      const a = i * 2 * Math.PI / 17 + 0.2 * Math.sin(i * 5), r = 11.6 + 0.8 * Math.sin(i * 3)
      this.shadow.add(0x172440, Math.sin(a) * r, 0.024, Math.cos(a) * r, 8.4, 1, 10.2, a)
    }
    for (const { x, z, w, d, yaw } of contacts) this.shadow.add(0x070d1c, x, 0.028, z, w * 2.1, 1, d * 2.1, yaw)
  }

  // The moon is high in the north-west. A second, wider penumbra reaches
  // across the snow towards the water, independent of the house's rotation.
  moonShadow(f: Frame, width: number, depth: number, height: number) {
    width *= f.k
    depth *= f.k
    height *= f.k
    const c = Math.abs(Math.cos(f.yaw)), s = Math.abs(Math.sin(f.yaw))
    const w = c * width + s * depth, d = c * depth + s * width
    this.shadow.add(0x111f38, f.x + height * 0.38, 0.026, f.z + height * 0.22,
      w * 1.55 + height, 1, d * 1.7 + height * 0.6, -0.28)
  }

  spill(f: Frame, x: number, z: number, w: number, d: number, color = 0xffa04d) {
    f.put(this.pool, color, x, 0.051, z, w, 1, d)
  }

  // Reflected window light caught on a wall below the eaves.
  wash(face: Frame, x: number, y: number, w: number, h: number, color = 0x8a4a20) {
    face.put(this.pool, color, x, y, 0.05, w, 1, h, 0, Math.PI / 2)
  }

  // Stand the same lamp falloff against the masonry. Two overlapping lobes
  // give a narrow hot foot and a softer wash above without extra scene lights.
  uplight(face: Frame, x: number, w: number, height: number) {
    face.put(this.pool, 0xffad5d, x, height * 0.25, 0.055, w, 1, height * 1.5, 0, Math.PI / 2)
    face.put(this.pool, 0xffc077, x, 1.3, 0.063, w * 0.52, 1, 5, 0, Math.PI / 2)
    face.light(x, 0.52, 0.73, 2.6)
    this.spill(face, x, 0.76, w + 1.3, 6.4)
  }

  // One even wash across a whole facade: light returned by the snowy square.
  flood(face: Frame, w: number, height: number) {
    face.put(this.pool, 0xd18a4a, 0, height * 0.3, 0.05, w, 1, height * 1.35, 0, Math.PI / 2)
    face.put(this.pool, 0xffb468, 0, 2.2, 0.06, w * 0.92, 1, 8, 0, Math.PI / 2)
  }

  chimney(f: Frame, height: number, factory: boolean) {
    if (this.random() > (factory ? 0.62 : 0.27)) return
    const phase = this.random(), size = 0.78 + this.random() * 0.48
    // The billboard shader reads phase and size from the two scale channels.
    for (let i = 0; i < 13; i++) {
      this.smoke.add(0xffffff, f.x, f.y + height * f.k, f.z, (phase + i) / 13, size, 1)
    }
  }
}
