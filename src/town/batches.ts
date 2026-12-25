import * as T from 'three'
import { treeRadius } from './layout.ts'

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

// A single folded profile replaces the overlapping slate and snow boxes on
// each roof pitch. The rolled edge is lit above and in shadow underneath.
function roofPitch() {
  const profile = [
    [-0.5, -0.5, 0.08], [-0.5, 0.32, 0.62], [-0.23, 0.51, 0.92],
    [0.44, 0.42, 0.86], [0.5, 0.27, 1], [0.5, -0.02, 0.66], [0.49, -0.5, 0.06],
  ]
  const position = [], colors = [], indices = []
  for (const [i, [x, y, color]] of profile.entries()) {
    const v = 2 * i
    for (const z of [-0.5, 0.5]) {
      position.push(x, y, z)
      const value = color * (1 + 0.15 * z)
      colors.push(value, value, value)
    }
    if (i) indices.push(v - 2, v - 1, v, v, v - 1, v + 1)
  }
  const last = 2 * (profile.length - 1)
  indices.push(last, last + 1, 0, 0, last + 1, 1)
  // Separate end boards keep the snow normals from curling at the gables.
  for (const z of [-0.5, 0.5]) {
    const v = position.length / 3
    for (const [x, y, color] of profile) {
      position.push(x, y, z)
      colors.push(color * 0.66, color * 0.71, color * 0.82)
    }
    for (let i = 1; i < profile.length - 1; i++) {
      if (z < 0) indices.push(v, v + i, v + i + 1)
      else indices.push(v, v + i + 1, v + i)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// Wind bares slate near the ridge and on the weather side while drifts hold in
// the lee. Everything varies per instance, in metres, at no geometry cost.
export function winterRoof(hipped = false) {
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  material.customProgramCacheKey = () => `town-roof-${hipped}`
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec4 tile;\nvarying vec3 weather;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 seat = instanceMatrix[3].xyz;
        vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        float chance = fract(sin(dot(seat, vec3(12.99, 78.23, 37.72))) * 4375.5);
        float lee = dot(normalize(mat3(instanceMatrix) * normal), normalize(vec3(0.6, 0.0, 0.5)));
        ${hipped
          ? 'tile = vec4(position.y * size.y * 1.5, position.x * size.x + position.z * size.z, position.y, step(-0.02, position.y));'
          : 'tile = vec4(position.x * size.x, position.z * size.z, 0.5 - position.x, step(0.2, position.y));'}
        weather = vec3(chance, lee, seat.x + seat.z * 1.7);`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 tile;\nvarying vec3 weather;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = tile.xy + weather.z;
        float drift = sin(q.x * 0.72 + 1.6 * sin(q.y * 0.43)) * sin(q.y * 0.58 + 1.2 * sin(q.x * 0.51))
          + 0.42 * sin(q.x * 1.9 + sin(q.y * 1.3) * 1.4) * sin(q.y * 1.63);
        float bare = drift * 0.52 + (weather.x - 0.86) * 1.5 + (tile.z - 0.45) * 0.62 - weather.y * 0.34;
        float exposed = smoothstep(-0.05, 0.24, bare) * smoothstep(0.55, 1.0, tile.w);
        float row = tile.x * 2.3;
        float fade = 1.0 - smoothstep(0.25, 0.8, fwidth(row));
        float joint = smoothstep(0.7, 0.96, fract(row)) * fade;
        float slab = fract(sin(dot(floor(vec2(row, tile.y * 1.7 + 0.5 * mod(floor(row), 2.0))), vec2(12.9, 78.2))) * 437.5);
        vec3 stone = mix(vec3(0.035, 0.05, 0.082), vec3(0.085, 0.07, 0.076), fract(weather.x * 7.0));
        stone *= 1.0 + (slab - 0.5) * 0.7 * fade;
        stone = mix(stone, vec3(0.34, 0.4, 0.52), joint * 0.5 + 0.07);
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.88 + 0.12 * drift), stone, exposed * 0.86);`)
  }
  return material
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
      attribute vec3 lamp;
      varying vec4 light;
      varying float pixels;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * p;
        float depth = max(0.1, -p.z);
        float size = abs(lamp.x) * height * 0.5 * projectionMatrix[1][1] / depth;
        // Strings stay legible from the ridge; loose pin lights fall away first.
        float strand = lamp.z > 0.5 ? smoothstep(1.7, 2.0, lamp.x) : 0.0;
        float minimum = lamp.z > 0.5 ? mix(2.6, 3.8 + 1.8 * smoothstep(2.5, 2.7, lamp.x), strand) : 3.5;
        float maximum = lamp.z > 0.5 && lamp.x < 10.0 ? 64.0 : 180.0;
        pixels = clamp(size, lamp.x > 0.0 ? minimum : 1.0, maximum);
        gl_PointSize = pixels;
        float flicker = lamp.x < 0.0 ? 1.0 : 0.94 + 0.12 * sin(time * 2.1 + lamp.y * 80.0);
        light = vec4(lamp.x, lamp.y, flicker * (1.0 - smoothstep(340.0, 1080.0, depth)), lamp.z);
        // Bulbs smaller than a pixel dim instead of merging into solid bands.
        if (lamp.z > 0.5 && lamp.x < 10.0) light.z *= mix(clamp(size / minimum, 0.5, 1.0), 1.0, strand);
      }`,
    fragmentShader: `
      varying vec4 light;
      varying float pixels;
      void main() {
        vec2 uv = abs(gl_PointCoord * 2.0 - 1.0);
        float r = length(uv);
        float falloff = max(0.0, 1.0 - r);
        float halo = falloff * falloff * falloff;
        vec3 gold = vec3(1.0, 0.47 + 0.19 * light.y, 0.14 + 0.13 * light.y);
        vec3 rgb = gold * halo * 0.37;
        if (light.x < 0.0) {
          rgb *= 0.36;
        } else if (light.w > 0.5 && light.x < 10.0) {
          // Champagne pin light: a hard filament and a restrained halo.
          vec3 wick = vec3(1.0, 0.7 + 0.12 * light.y, 0.27 + 0.2 * light.y);
          float bulb = max(0.13, 1.25 / pixels);
          rgb = wick * (1.0 - smoothstep(bulb * 0.55, bulb, r));
          rgb += vec3(1.0, 0.53, 0.15) * halo * 0.5;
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

// A shared lacquer response for the baubles and gilded finials. The broad
// reflection of the snow stays below the sharp, warm highlight as we orbit.
function lacquer() {
  return new T.ShaderMaterial({
    vertexShader: `
      varying vec3 facing;
      varying vec3 pigment;
      void main() {
        mat4 mv = modelViewMatrix * instanceMatrix;
        facing = normalize(mat3(mv) * normal);
        pigment = instanceColor;
        gl_Position = projectionMatrix * mv * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 facing;
      varying vec3 pigment;
      void main() {
        vec3 n = normalize(facing);
        float rim = pow(1.0 - max(0.0, n.z), 3.0);
        float glint = max(0.0, dot(n, normalize(vec3(-0.5, 0.56, 0.8))));
        vec3 color = pigment * (0.26 + 0.59 * smoothstep(-0.3, 0.86, n.y));
        color += vec3(0.11, 0.10, 0.13) * (rim + smoothstep(0.42, 0.9, -n.y));
        color += vec3(1.0, 0.75, 0.37) * (pow(glint, 72.0) + 0.12 * pow(glint, 9.0));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

// Walls meet the ground and trim sits against them, so skip the undersides.
export function openBox() {
  const geometry = new T.BoxGeometry()
  const index = Array.from(geometry.index!.array)
  index.splice(18, 6)
  geometry.setIndex(index)
  geometry.clearGroups()
  return geometry
}

export class TownKit {
  readonly time = { value: 0 }
  private batches: Batch[] = []
  private sources: number[] = []
  private params: number[] = []
  private surface = new T.MeshLambertMaterial()
  boxes = this.batch(openBox())
  roofs = this.batch(roofPitch(), winterRoof())
  brass = this.batch(new T.SphereGeometry(0.5, 8, 4), lacquer())
  needles = this.batch(new T.ConeGeometry(0.5, 1, 8))
  glow = this.batch(new T.OctahedronGeometry(0.5), new T.MeshBasicMaterial())

  batch(geometry: T.BufferGeometry, material: T.Material = this.surface) {
    const batch = new Batch(geometry, material)
    this.batches.push(batch)
    return batch
  }

  light(x: number, y: number, z: number, size: number) {
    this.sources.push(x, y, z)
    this.params.push(size, Math.abs(Math.sin(47 * x + y * 12 + z)), x * x + z * z <= treeRadius ** 2 ? 1 : 0)
  }

  finish(scene: T.Scene, renderer: T.WebGLRenderer) {
    const group = new T.Group()
    group.name = 'Northstar • Old Town'
    const meshes = this.batches.map(batch => batch.build())
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.sources, 3))
    geometry.setAttribute('lamp', new T.Float32BufferAttribute(this.params, 3))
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
          if ('emissiveMap' in mat && mat.emissiveMap instanceof T.Texture) mat.emissiveMap.dispose()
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
