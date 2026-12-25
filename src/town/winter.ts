import * as T from 'three'
import { Batch, Frame, TownKit, texture } from './batches.ts'
import { randomStream } from './layout.ts'

// A rounded rectangle gives the snow a tighter occlusion gradient at the
// foundations than a blurred ellipse, particularly on the long town hall.
function groundPatch(warm: boolean) {
  const pixels = new Uint8Array(64 * 64 * 4)
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const u = (x - 31.5) / 32, v = (y - 31.5) / 32
    const r = (u ** 6 + v ** 6) ** (1 / 6)
    const falloff = Math.max(0, Math.min(1, (1 - r) / 0.56))
    const alpha = warm ? Math.max(0, 1 - Math.hypot(u, v)) ** 2 : falloff ** 2
    pixels.set([255, 255, 255, Math.round(alpha * 255)], (64 * y + x) * 4)
  }
  return new T.MeshBasicMaterial({
    map: texture(pixels, 64, 64), transparent: true, depthWrite: false,
    opacity: warm ? 0.42 : 0.73, fog: !warm,
    blending: warm ? T.AdditiveBlending : T.NormalBlending,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  })
}

function snowbank() {
  const vertices = [-0.09, 1, 0.09], indices = []
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    const x = Math.cos(a), z = Math.sin(a)
    vertices.push(0.29 * x, 0.61 + 0.13 * Math.sin(3 * a), 0.32 * z, 0.5 * x, -0.18, 0.5 * z)
    const j = 1 + 2 * i, k = 1 + 2 * ((i + 1) % 8)
    indices.push(0, k, j, j, k, j + 1, k, k + 1, j + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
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
    this.bank = kit.batch(snowbank())
    this.smoke = kit.batch(new T.PlaneGeometry(), chimneySmoke(kit.time))
  }

  foundation(f: Frame, width: number, depth: number, banks = true) {
    f.put(this.shadow, 0x0c162f, 0, 0.027, 0, width * 2.05, 1, depth * 2.03)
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

  spill(f: Frame, x: number, z: number, w: number, d: number) {
    f.put(this.pool, 0xffa04d, x, 0.051, z, w, 1, d)
  }

  chimney(f: Frame, height: number, factory: boolean) {
    if (this.random() > (factory ? 0.62 : 0.27)) return
    const phase = this.random(), size = 0.78 + this.random() * 0.48
    // The billboard shader reads phase and size from the two scale channels.
    for (let i = 0; i < 13; i++) {
      this.smoke.add(0xffffff, f.x, f.y + height, f.z, (phase + i) / 13, size, 1)
    }
  }
}
