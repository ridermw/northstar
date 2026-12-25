import * as T from 'three'
import { surface } from '../materials.ts'

// Shared maps are borrowed as uniforms, never assigned to material.map. Town
// disposal frees its own materials without touching the caller's textures.
const sampling = `
  uniform sampler2D grainColor;
  uniform sampler2D grainNormal;
  uniform sampler2D grainArm;
  uniform sampler2D powderColor;
  uniform sampler2D powderNormal;
  varying vec2 skin;
  varying vec3 finish;
  vec3 relief(vec3 n, vec3 p1, vec3 p2, vec2 a, vec2 b, vec3 bump) {
    vec3 u = cross(p2, n), v = cross(n, p1);
    vec3 t = u * a.x + v * b.x, s = u * a.y + v * b.y;
    float k = inversesqrt(max(1e-12, max(dot(t, t), dot(s, s))));
    return normalize(t * k * bump.x + s * k * bump.y + n * bump.z);
  }`

// Metres on each box face, with the grain following its longer edge.
const boxSkin = `
  vec3 span = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec3 metres = position * span, axis = abs(normal);
  vec2 edge = axis.x > 0.5 ? span.zy : axis.y > 0.5 ? span.xz : span.xy;
  skin = axis.x > 0.5 ? metres.zy : axis.y > 0.5 ? metres.xz : metres.xy;
  if (edge.y > edge.x) skin = skin.yx;
  vec3 origin = instanceMatrix[3].xyz;
  float lot = fract(sin(dot(origin, vec3(12.99, 78.23, 37.72))) * 4375.5);
  float shade = dot(instanceColor, vec3(0.21, 0.72, 0.07));
  float cold = step(instanceColor.r * 1.02, instanceColor.b) * step(0.2, shade);
  float open = step(18.0, length(origin.xz));
  // Presents stay paper and pale trim stays stone. Dark stain shows its grain.
  float stain = (1.0 - smoothstep(0.13, 0.25, shade)) * (1.0 - cold) * open;
  stain *= min(min(span.x, span.y), span.z) > 2.2 ? 0.6 : 1.0;
  finish = vec3(stain, cold * open, 0.0);
  skin = skin / mix(2.4, 5.5, cold) + vec2(lot, lot * 7.3);`

const gableSkin = `
  vec3 span = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), 1.0);
  skin = vec2(position.y * span.y, position.x * span.x) / 2.4 + fract(instanceMatrix[3].x * 0.37);
  finish = vec3(0.8, 0.0, 0.0);`

const roofSkin = `
  float turn = weather.x * 6.28318;
  skin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * tile.xy / 5.5 + weather.x * 9.0;
  finish = vec3(0.0, tile.w, 0.0);`

type Kind = 'box' | 'gable' | 'roof'

// Full detail uses one physical program per kind and at most three samples on
// a pixel. Low detail and tests keep the original single Lambert response.
export function physical(kind: Kind) {
  const timber = surface('timber'), powder = surface('powder')
  if (!timber || !powder) return undefined
  const material = new T.MeshStandardMaterial({ roughness: 0.84, vertexColors: kind === 'roof' })
  material.customProgramCacheKey = () => `town-physical-${kind}`
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      grainColor: { value: timber.color }, grainNormal: { value: timber.normal }, grainArm: { value: timber.arm },
      powderColor: { value: powder.color }, powderNormal: { value: powder.normal },
    })
    const place = { box: boxSkin, gable: gableSkin, roof: roofSkin }[kind]
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 skin;\nvarying vec3 finish;')
      .replace('#include <project_vertex>', `${place}\n#include <project_vertex>`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${sampling}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec2 skinX = dFdx(skin), skinY = dFdy(skin);
        float texels = 512.0 * max(length(skinX), length(skinY));
        float near = 1.0 - smoothstep(12.0, 40.0, texels);
        float grain = finish.x * near, frost = finish.y * near;
        ${kind === 'roof' ? 'frost *= 1.0 - exposed;' : ''}
        vec3 bump = vec3(0.0, 0.0, 1.0);
        // Explicit gradients let distant and painted pixels skip every sample.
        // Dividing by each map's mean adds texture without shifting the paint.
        if (grain > 0.02) {
          vec3 wood = textureGrad(grainColor, skin, skinX, skinY).rgb / vec3(0.087, 0.069, 0.048);
          vec3 arm = textureGrad(grainArm, skin, skinX, skinY).rgb;
          diffuseColor.rgb *= mix(vec3(1.0), clamp(wood, 0.45, 1.65) * arm.r, grain);
          roughnessFactor = mix(roughnessFactor, arm.g, grain);
          bump = textureGrad(grainNormal, skin, skinX, skinY).xyz * 2.0 - 1.0;
          bump.xy *= 0.9 * grain;
        } else if (frost > 0.02) {
          vec3 snow = textureGrad(powderColor, skin, skinX, skinY).rgb / vec3(0.381, 0.376, 0.387);
          diffuseColor.rgb *= mix(vec3(1.0), clamp(snow, 0.68, 1.2), frost * 0.75);
          bump = textureGrad(powderNormal, skin, skinX, skinY).xyz * 2.0 - 1.0;
          bump.xy = (bump.xy - 0.153) * 0.8 * frost;
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 stepX = dFdx(-vViewPosition), stepY = dFdy(-vViewPosition);
        if (abs(bump.x) + abs(bump.y) > 0.001) {
          normal = relief(normal, stepX, stepY, skinX, skinY, bump);
        }`)
  }
  return material
}
