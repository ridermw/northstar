import * as T from 'three';
import { surface } from '../materials.ts';

// The shared CC0 scans are documented in src/assets/surfaces/README.md.
// The bank owns their lifetime. Only the mixed clothing meshes need this
// shader; the crowd, facial features and metalwork retain their dyes.
export function dress(court: T.Group, base: T.MeshLambertMaterial) {
  const fleece = surface('fleece'), wool = surface('wool');
  if (!fleece || !wool) return;
  const fabric = base.clone();
  fabric.name = 'Handoff knits';
  fabric.normalMap = fleece.normal;
  fabric.customProgramCacheKey = () => 'northstar-knits';
  fabric.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      fleeceColor: { value: fleece.color }, fleeceArm: { value: fleece.arm },
      woolColor: { value: wool.color }, woolNormal: { value: wool.normal }, woolArm: { value: wool.arm },
    });
    shader.vertexShader = `attribute float yarn; varying float vYarn;\n` + shader.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvYarn = yarn;');
    // The boucle scan is a bold black and white check. Retain the weave's
    // contrast rather than its colours, especially on the scarlet sleeves.
    shader.fragmentShader = `
      varying float vYarn;
      uniform sampler2D fleeceColor, fleeceArm, woolColor, woolNormal, woolArm;
    ` + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      if (abs(vYarn) > .5) {
        vec2 st = vNormalMapUv;
        bool boucle = vYarn > .5;
        vec3 albedo = boucle ? texture2D(woolColor, st).rgb : texture2D(fleeceColor, st).rgb;
        vec3 fiber = (boucle ? texture2D(woolNormal, st).xyz : texture2D(normalMap, st).xyz) * 2.0 - 1.0;
        vec2 arm = boucle ? texture2D(woolArm, st).rg : texture2D(fleeceArm, st).rg;
        float luma = dot(albedo, vec3(.2126, .7152, .0722));
        float grain = boucle ? .63 * (luma - .31) : 7.75 * (luma - .072);
        float nap = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.0);
        float light = .98 + grain + .7 * (arm.r - .94) + nap * arm.g * .26;
        diffuseColor.rgb *= clamp(light, .58, 1.32);
        fiber.xy *= boucle ? .72 : .82;
        normal = normalize(tbn * fiber);
      }
    `);
  };
  court.traverse(part => {
    if (part instanceof T.Mesh && part.geometry.hasAttribute('yarn')) part.material = fabric;
  });
  return fabric;
}
