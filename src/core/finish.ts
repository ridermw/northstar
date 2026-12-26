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
        float lamp = smoothstep(0.45, 0.94, p.r) * smoothstep(0.20, 0.56, p.g);
        float warmth = smoothstep(0.06, 0.34, p.r - p.b);
        sum += sRGBTransferEOTF(p).rgb * lamp * mix(0.04, 1.0, warmth);
      }
    }
    gl_FragColor = vec4(sum / 16.0, 1.0);
  }`

// A narrow core and a shallow tail. Store the diffuse light with a square-root
// encoding so the outer halo doesn't break into rings in an 8-bit target.
const diffuse = `
  uniform sampler2D lights;
  varying vec2 vUv;
  const float offsets[7] = float[7](-5.35, -3.25, -1.38, 0.0, 1.38, 3.25, 5.35);
  const float weights[7] = float[7](0.029, 0.075, 0.26, 0.272, 0.26, 0.075, 0.029);
  void main() {
    vec2 stepUV = 1.0 / vec2(textureSize(lights, 0));
    vec3 glow = vec3(0.0);
    for (int y = 0; y < 7; ++y) {
      for (int x = 0; x < 7; ++x) {
        vec2 uv = vUv + vec2(offsets[x], offsets[y]) * stepUV;
        glow += texture2D(lights, uv).rgb * weights[x] * weights[y];
      }
    }
    gl_FragColor = vec4(sqrt(glow), 1.0);
  }`

const composite = `
  uniform sampler2D frameMap;
  uniform sampler2D halo;
  varying vec2 vUv;
  vec3 emission(vec3 p) {
    float fire = smoothstep(0.05, 0.33, p.r - p.b) * smoothstep(0.23, 0.58, p.g);
    return p * p * (fire * smoothstep(0.52, 1.0, p.r));
  }
  void main() {
    vec4 pixel = texture2D(frameMap, vUv);
    vec3 c = sRGBTransferEOTF(pixel).rgb;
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
    vec3 inner = texture2D(halo, glowUV).rgb;
    inner *= inner;
    float compact = 1.0 - smoothstep(0.055, 0.31, inner.r);
    vec2 stepUV = 1.0 / vec2(textureSize(frameMap, 0));
    vec3 core = emission(pixel.rgb);
    vec3 adjacent = 0.25 * (
      emission(texture2D(frameMap, vUv + vec2(stepUV.x, 0.0)).rgb) +
      emission(texture2D(frameMap, vUv - vec2(stepUV.x, 0.0)).rgb) +
      emission(texture2D(frameMap, vUv + vec2(0.0, stepUV.y)).rgb) +
      emission(texture2D(frameMap, vUv - vec2(0.0, stepUV.y)).rgb));
    // Only the warm emission moves into adjacent pixels. Small bright sources
    // get a softer shoulder than broad surfaces such as the platform clock.
    c += (adjacent - core) * (0.07 + 0.21 * compact);
    float shoulder = core.r * compact;
    c = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), 0.36 * shoulder);
    c *= 1.0 - 0.135 * shoulder;
    c += inner * (0.15 + 0.42 * compact) * vec3(1.0, 0.88, 0.70) * (1.0 - c);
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
