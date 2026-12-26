import * as T from 'three'

// Light returned by the square and its lanes, evaluated per pixel instead of
// by scene lights. Only faces turned towards the source receive it, so the far
// side of every house, and the streets beyond, keep their blue shadow.
const field = `
  varying vec3 hearthAt;
  varying vec3 hearthNormal;
  vec3 hearth() {
    float r = length(hearthAt.xz);
    vec3 n = normalize(hearthNormal);
    float height = max(0.0, hearthAt.y);
    float up = max(0.0, n.y);
    // Outside the fir, strongest on the first row, spent three streets away.
    float reach = smoothstep(19.0, 40.0, r) / (1.0 + pow(max(0.0, r - 54.0) / 17.0, 2.0)) * (1.0 - smoothstep(92.0, 128.0, r));
    float facing = max(0.0, dot(n.xz, -hearthAt.xz / max(r, 1.0)));
    float square = reach * (facing * (0.45 + 0.55 * exp(-height / 13.0)) + 0.16 * up);
    // Lamps and shopfronts fill the lanes below the eaves.
    float side = abs(hearthAt.x) - 24.0;
    float lane = exp(-side * side / 90.0) * exp(-height / 4.5) * (1.0 - smoothstep(70.0, 122.0, r)) * smoothstep(46.0, 58.0, r);
    lane *= max(0.0, -n.x * sign(hearthAt.x) * sign(side)) + 0.1 * up;
    // Doors and lanterns light broken stretches of every other street, low on
    // the walls. Whole blocks between them stay in shadow.
    float busy = smoothstep(0.1, 0.9, sin(hearthAt.x * 0.083 + 1.9 * sin(hearthAt.z * 0.051)) * sin(hearthAt.z * 0.074 + 1.4 * sin(hearthAt.x * 0.047)) + 0.45);
    float street = busy * exp(-height / 3.6) * (1.0 - up) * (1.0 - smoothstep(110.0, 175.0, r)) * smoothstep(54.0, 62.0, r);
    // The crowded quarter below the clock hall is lit from more doorways.
    street *= 1.0 + 0.9 * smoothstep(-55.0, -85.0, hearthAt.x) * smoothstep(-10.0, 20.0, hearthAt.z);
    // Neighbouring shops burn differently; the glow drifts along the row.
    float mottled = 0.78 + 0.22 * sin(hearthAt.x * 0.19 + 1.7 * sin(hearthAt.z * 0.13));
    return (vec3(1.0, 0.56, 0.23) * square * 1.5 + vec3(1.0, 0.47, 0.17) * lane * 0.95 + vec3(1.0, 0.5, 0.19) * street * 0.6) * mottled;
  }`

const warmed = new WeakSet<T.Material>()

export function hearthlight(material: T.Material) {
  const lit = material instanceof T.MeshLambertMaterial || material instanceof T.MeshStandardMaterial
  if (!lit || material.alphaTest > 0 || warmed.has(material)) return
  warmed.add(material)
  const dress = material.onBeforeCompile, key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => `town-hearth|${key}`
  material.onBeforeCompile = (shader, renderer) => {
    dress.call(material, shader, renderer)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 hearthAt;\nvarying vec3 hearthNormal;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        mat3 hearthTurn = mat3(instanceMatrix);
        hearthAt = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        hearthNormal = hearthTurn * (objectNormal / vec3(dot(hearthTurn[0], hearthTurn[0]),
          dot(hearthTurn[1], hearthTurn[1]), dot(hearthTurn[2], hearthTurn[2])));`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${field}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * hearth();`)
  }
}
