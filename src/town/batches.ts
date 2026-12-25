import * as T from 'three'

export class Batch {
  private matrices: number[] = []
  private colors: number[] = []
  private temp = new T.Object3D()
  private tint = new T.Color()
  geometry: T.BufferGeometry
  material: T.Material

  constructor(geometry: T.BufferGeometry, material: T.Material) {
    this.geometry = geometry
    this.material = material
  }

  add(color: number, x: number, y: number, z: number, w: number, h: number, d: number,
      yaw = 0, roll = 0, pitch = 0) {
    const obj = this.temp
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.rotation.set(pitch, yaw, roll, 'YXZ')
    obj.updateMatrix()
    obj.matrix.toArray(this.matrices, this.matrices.length)
    this.tint.setHex(color).toArray(this.colors, this.colors.length)
  }

  build() {
    const mesh = new T.InstancedMesh(this.geometry, this.material, this.matrices.length / 16)
    mesh.instanceMatrix.array.set(this.matrices)
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(this.colors), 3)
    this.matrices = []
    this.colors = []
    return mesh
  }
}

export function texture(data: Uint8Array, width: number, height: number) {
  const map = new T.DataTexture(data, width, height)
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// The warm core stays readable below a pixel on the ridge. Negative sizes are
// diffuse spills over windows; the one large source is the star's diffraction.
function lightMaterial(time: T.IUniform<number>) {
  return new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    uniforms: { height: { value: 1080 }, time },
    vertexShader: `
      uniform float height;
      uniform float time;
      attribute vec2 lamp;
      varying vec3 light;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * p;
        float depth = max(0.1, -p.z);
        float size = abs(lamp.x) * height * 0.5 * projectionMatrix[1][1] / depth;
        gl_PointSize = clamp(size, lamp.x > 0.0 ? 3.5 : 1.0, 180.0);
        float flicker = lamp.x < 0.0 ? 1.0 : 0.94 + 0.12 * sin(time * 2.1 + lamp.y * 80.0);
        light = vec3(lamp.x, lamp.y, flicker * (1.0 - smoothstep(340.0, 1080.0, depth)));
      }`,
    fragmentShader: `
      varying vec3 light;
      void main() {
        vec2 uv = abs(gl_PointCoord * 2.0 - 1.0);
        float r = length(uv);
        float halo = pow(max(0.0, 1.0 - r), 3.0);
        vec3 gold = vec3(1.0, 0.47 + 0.19 * light.y, 0.14 + 0.13 * light.y);
        vec3 rgb = gold * halo * 0.37;
        if (light.x < 0.0) {
          rgb *= 0.36;
        } else {
          rgb += vec3(1.0, 0.89, 0.63) * (1.0 - smoothstep(0.045, 0.24, r));
          if (light.x > 10.0) {
            float ray = min(min(uv.x, uv.y), abs(uv.x - uv.y) * 1.3);
            rgb += gold * (halo + exp(-ray * 90.0) * max(0.0, 1.0 - r));
          }
        }
        gl_FragColor = vec4(rgb * light.z, 1.0);
      }`,
  })
}

export class TownKit {
  readonly time = { value: 0 }
  private batches: Batch[] = []
  private sources: number[] = []
  private params: number[] = []
  private surface = new T.MeshLambertMaterial()
  boxes = this.batch(new T.BoxGeometry())
  brass = this.batch(new T.SphereGeometry(0.5, 8, 5),
    new T.MeshPhongMaterial({ specular: 0xffdfac, shininess: 18, emissive: 0x351500 }))
  needles = this.batch(new T.ConeGeometry(0.5, 1, 8))
  glow = this.batch(new T.OctahedronGeometry(0.5), new T.MeshBasicMaterial())

  batch(geometry: T.BufferGeometry, material: T.Material = this.surface) {
    const batch = new Batch(geometry, material)
    this.batches.push(batch)
    return batch
  }

  light(x: number, y: number, z: number, size: number) {
    this.sources.push(x, y, z)
    this.params.push(size, Math.abs(Math.sin(47 * x + y * 12 + z)))
  }

  finish(scene: T.Scene, renderer: T.WebGLRenderer) {
    const group = new T.Group()
    group.name = 'Northstar • Old Town'
    const meshes = this.batches.map(batch => batch.build())
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.sources, 3))
    geometry.setAttribute('lamp', new T.Float32BufferAttribute(this.params, 2))
    const material = lightMaterial(this.time)
    group.add(...meshes, new T.Points(geometry, material))
    scene.add(group)
    return {
      update(t: number) {
        material.uniforms.time.value = t
        material.uniforms.height.value = renderer.domElement.height
      },
      dispose() {
        scene.remove(group)
        for (const mesh of meshes) {
          mesh.dispose()
          mesh.geometry.dispose()
        }
        for (const mat of new Set(meshes.map(mesh => mesh.material))) {
          if ('map' in mat && mat.map instanceof T.Texture) mat.map.dispose()
          mat.dispose()
        }
        geometry.dispose()
        material.dispose()
      },
    }
  }
}

export class Frame {
  x: number
  y: number
  z: number
  yaw: number
  kit: TownKit
  private c: number
  private s: number

  constructor(kit: TownKit, x = 0, y = 0, z = 0, yaw = 0) {
    this.kit = kit
    this.x = x
    this.y = y
    this.z = z
    this.yaw = yaw
    this.c = Math.cos(yaw)
    this.s = Math.sin(yaw)
  }

  at(x: number, y: number, z: number, yaw = 0) {
    return new Frame(this.kit, this.x + this.c * x + this.s * z, this.y + y,
      this.z - this.s * x + this.c * z, this.yaw + yaw)
  }

  put(batch: Batch, color: number, x: number, y: number, z: number, w: number, h: number, d: number,
      roll = 0, pitch = 0) {
    batch.add(color, this.x + this.c * x + this.s * z, this.y + y, this.z - this.s * x + this.c * z,
      w, h, d, this.yaw, roll, pitch)
  }

  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0) {
    this.put(this.kit.boxes, color, x, y, z, w, h, d, roll)
  }

  light(x: number, y: number, z: number, size: number) {
    this.kit.light(this.x + this.c * x + this.s * z, this.y + y, this.z - this.s * x + this.c * z, size)
  }
}
