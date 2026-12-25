import { FramebufferTexture, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`

// Isolate lamps before reducing resolution so even one-pixel windows contribute.
const extract = `
  uniform sampler2D frameMap;
  void main() {
    ivec2 origin = ivec2(gl_FragCoord.xy) * 4;
    ivec2 last = textureSize(frameMap, 0) - 1;
    vec3 sum = vec3(0.0);
    for (int y = 0; y < 4; ++y) {
      for (int x = 0; x < 4; ++x) {
        vec4 p = texelFetch(frameMap, min(origin + ivec2(x,y), last), 0);
        float lamp = smoothstep(0.48, 0.9, p.r) * smoothstep(0.22, 0.56, p.g);
        float warmth = smoothstep(-0.04, 0.25, p.r - p.b);
        sum += sRGBTransferEOTF(p).rgb * lamp * mix(0.12, 1.0, warmth);
      }
    }
    gl_FragColor = vec4(sum / 16.0, 1.0);
  }`

// Each off-centre tap straddles two texels. This covers a 36px square at full size.
const diffuse = `
  uniform sampler2D lights;
  varying vec2 vUv;
  const float offsets[5] = float[5](-3.25, -1.4, 0.0, 1.4, 3.25);
  const float weights[5] = float[5](0.06, 0.32, 0.24, 0.32, 0.06);
  void main() {
    vec2 stepUV = 1.0 / vec2(textureSize(lights, 0));
    vec3 glow = vec3(0.0);
    for (int y = 0; y < 5; ++y) {
      for (int x = 0; x < 5; ++x) {
        vec2 uv = vUv + vec2(offsets[x], offsets[y]) * stepUV;
        glow += texture2D(lights, uv).rgb * weights[x] * weights[y];
      }
    }
    gl_FragColor = vec4(glow, 1.0);
  }`

const composite = `
  uniform sampler2D frameMap;
  uniform sampler2D halo;
  varying vec2 vUv;
  void main() {
    vec3 c = sRGBTransferEOTF(texture2D(frameMap, vUv)).rgb;
    float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float shadow = 1.0 - smoothstep(0.015, 0.35, luma);
    // Ease the blue cast in moonlit snow without turning the black engine red.
    float cool = smoothstep(0.0, 0.035, c.b - c.r);
    c = mix(c, vec3(luma), 0.18 * cool * shadow);
    c *= mix(vec3(1.0), vec3(1.02, 0.99, 0.93), shadow);
    c *= 1.0 + 0.054 * smoothstep(0.006, 0.055, luma) * shadow;
    float gold = smoothstep(0.06, 0.5, c.r - c.b) * smoothstep(0.06, 0.28, c.g);
    c += gold * c * (1.0 - c) * vec3(0.53, 0.23, -0.10);

    vec2 pos = 2.0 * vUv - 1.0;
    float edge = smoothstep(0.12, 2.0, dot(pos, pos));
    c *= 1.0 - 0.28 * edge;
    vec2 glowUV = gl_FragCoord.xy / (4.0 * vec2(textureSize(halo, 0)));
    c += texture2D(halo, glowUV).rgb * vec3(0.19, 0.14, 0.09) * (1.0 - c);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`

export function createFinish(renderer: WebGLRenderer, params: URLSearchParams) {
  if (params.get('quality') === 'low' || params.get('fx') === 'off') return

  // Copy the resolved canvas instead of changing the world's MSAA or additive
  // blending. The copy contains sRGB bytes; only the last pass encodes again.
  const frameMap = { value: new FramebufferTexture(0, 0) }
  const lights = new WebGLRenderTarget(1, 1, { depthBuffer: false })
  const halo = new WebGLRenderTarget(1, 1, { depthBuffer: false })
  const uniforms = { frameMap, lights: { value: lights.texture }, halo: { value: halo.texture } }
  const materials = [extract, diffuse, composite].map(fragmentShader => new ShaderMaterial({
    uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false,
  }))
  const quad = new FullScreenQuad(materials[0])
  let disabled = false

  function dispose() {
    if (disabled) return
    disabled = true
    frameMap.value.dispose()
    lights.dispose()
    halo.dispose()
    for (const material of materials) material.dispose()
    quad.dispose()
  }

  function apply() {
    if (disabled) return
    const { width, height } = renderer.domElement
    const image = frameMap.value.image
    const resized = width !== image.width || height !== image.height
    const { autoClear, info } = renderer
    const autoReset = info.autoReset
    try {
      if (resized) {
        if (Math.max(width, height) > renderer.capabilities.maxTextureSize) return
        frameMap.value.dispose()
        frameMap.value = new FramebufferTexture(width, height)
        lights.setSize(Math.ceil(width / 4), Math.ceil(height / 4))
        halo.setSize(lights.width, lights.height)
      }
      // Three can skip a cached bind on unit 0, leaving the quarter-size halo
      // active. copyTexSubImage2D writes to the active unit, not the cached one.
      const gl = renderer.getContext()
      renderer.state.activeTexture(gl.TEXTURE0)
      renderer.copyFramebufferToTexture(frameMap.value)
      info.autoReset = false
      renderer.autoClear = false
      renderer.setRenderTarget(lights)
      quad.material = materials[0]
      quad.render(renderer)
      renderer.setRenderTarget(halo)
      quad.material = materials[1]
      quad.render(renderer)
      renderer.setRenderTarget(null)
      if (resized && gl.getError() !== gl.NO_ERROR) throw new Error('Could not allocate finish buffers')
      quad.material = materials[2]
      quad.render(renderer)
    } catch (error) {
      renderer.setRenderTarget(null)
      dispose()
      console.warn('Continuing without optical effects', error)
    } finally {
      info.autoReset = autoReset
      renderer.autoClear = autoClear
    }
  }

  return { apply, dispose }
}
