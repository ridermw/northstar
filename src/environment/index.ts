import * as THREE from 'three'
import type { Context, Part } from '../core/types'
import { riverbank } from '../valley/land.ts'
import { routeLength, sampleTrack } from '../railway/route.ts'

// All meshes, particle fields and shaders here are original procedural artwork.
const sea = -8
const tau = Math.PI * 2
type Quality = 'high' | 'low'

function randomStream(seed: number) {
  let n = seed | 0
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0
    return (n >>> 0) / 4294967296
  }
}

function hash(x: number, z: number, seed: number) {
  let n = Math.imul(x, 0x8da6b343) ^ Math.imul(z, 0xd8163841) ^ seed
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

const smooth = (u: number) => u * u * (3 - 2 * u)
const fade = (a: number, b: number, v: number) => smooth(Math.min(1, Math.max(0, (v-a)/(b-a))))
const mix = (a: number, b: number, u: number) => a + (b-a)*u

function noise(x: number, z: number, seed: number) {
  const i = Math.floor(x), j = Math.floor(z)
  const u = smooth(x-i), v = smooth(z-j)
  return mix(mix(hash(i, j, seed), hash(i+1, j, seed), u),
    mix(hash(i, j+1, seed), hash(i+1, j+1, seed), u), v)
}

function shore(x: number, z: number, seed: number) {
  const d = Math.hypot(Math.max(0, Math.abs(x)-190), Math.max(0, Math.abs(z+5)-120))
  if (!d) return 0
  // The south quay has a built retaining wall and stairs dropping to the fishing piers.
  if (z>115 && Math.abs(x)<=186) return -12*fade(0,3,d)
  const patch = noise(x/24,z/26,seed)
  const rim = 1 + 8*patch + 4*noise(x/5,z/5,seed)
  const lip = fade(0,5,d)*(.32+1.5*patch)*noise(x/12,z/11,seed)
  return mix(lip, -12, fade(rim, rim+11, d))
}

function bank(x: number, z: number, seed: number) {
  const left = x < 0
  const inset = ((z-(left ? 235 : 193))/18)**2
  const dx = Math.min(Math.abs(x) - (left ? 65 : 125) - inset, (left ? 510 : 555)-Math.abs(x))
  const edge = Math.min(dx, z-165, 340-z)
  if (edge<=0) return -12
  const coves = 10*noise(x/38, z/29, seed) + 4*noise(x/10, z/9, seed) + 2*noise(x/4,z/4,seed)
  const swell = noise(x/50,z/58,seed) * .7 + .3*noise(x/19,z/25,seed)
  return mix(-12, (left ? 13 : 11)*swell, fade(0, 20, edge-coves))
}

// The camera looks through a notch in the ridge, not over a continuous bank.
function overlook(x: number, z: number, seed: number) {
  if (z<288 || z>452 || x< -132 || x>122) return -12
  const left = Math.hypot((x+58+.35*(z-340))/69, (z-351)/61)
  const right = Math.hypot((x-49+.21*(z-345))/55, (z-367)/60)
  const drift = .15*(noise(x/19,z/17,seed)-.5) + .06*(noise(x/7,z/8,seed)-.5)
  const ridge = Math.max(36*fade(1,.26,left+drift), 25*fade(1,.24,right+drift))
  const edge = Math.min(452-z,z-288,x+132,122-x)
  return ridge*fade(0,10,edge)-12
}

// Angular bearings, apex heights and widths of the glacial valleys. The broad
// gap on the north shore leaves clean sky behind the star on the town tree.
const inner = [[-.9,183,.41],[-.58,150,.31],[-.41,116,.34],[-.22,90,.21],
  [.32,92,.27],[.58,122,.35],[.83,151,.32]]
const spurs = [[-.97,243,.32],[-.72,167,.22],[-.565,184,.18],[-.497,234,.16],
  [-.452,204,.10],[-.37,128,.16],[-.306,167,.097],[-.279,148,.084],[-.212,116,.112],
  [-.126,134,.078],[-.098,120,.066],[.059,102,.09],[.15,143,.115],[.28,154,.22],
  [.348,201,.13],[.397,176,.14],
  [.64,212,.32],[.81,147,.16],[.932,255,.31]]
const divide = [[-.91,310,.36],[-.69,246,.235],[-.625,267,.19],[-.55,222,.21],
  [-.386,243,.196],[-.341,211,.114],[-.298,172,.074],[-.144,137,.079],[-.101,151,.057],
  [.038,133,.088],[.112,162,.11],[.24,196,.161],[.291,217,.182],[.45,258,.206],
  [.533,228,.19],[.72,284,.29],[.85,245,.207],[.97,188,.25]]

function skyline(bearing: number, peaks: number[][], base: number) {
  let top = base
  for (const [center, height, width] of peaks) {
    const distance = Math.abs(bearing-center)/width
    top = Math.max(top, mix(height,base,distance))
  }
  return top
}

function mountains(x: number, z: number, seed: number) {
  const r = Math.hypot(x,z)
  if (r < 435) return -12
  const nx = x/r, nz = z/r
  const warp = noise(x/235,z/235,seed)-.5
  const radial = r + warp*91 + (noise(x/76,z/76,seed)-.5)*16
  const channel = fade(0, 165, z)*fade(545, 340, z)
  const rise = fade(459, 680, radial)*mix(1, fade(665, 825, r), channel)
  if (!rise) return -12
  const crag = (scale: number) => 1 - Math.abs(noise(x/scale, z/scale, seed)*2-1)
  const ribs = crag(135)*.48 + crag(61)*.3 + crag(27)*.15 + crag(13)*.07
  const bearing = nx + warp*.052
  let height = 0
  if (r < 980) {
    const nearPeak = 765 + (noise(nx*3,nz*3,seed)-.5)*145
    const nearHeight = skyline(bearing,inner,48) - .41*Math.abs(radial-nearPeak)
    const foothills = 24 + 36*noise(x/210,z/182,seed) + 23*Math.abs(nx)
    const mass = Math.max(foothills,nearHeight)
    const shoulders = noise(nx*41,nz*41,seed+5)-.5
    height = mass + (ribs-.62)*(12+mass*.32) + shoulders*mass*.13
    if (r <= 700) return mix(-12,height,rise)
    height *= 1-fade(850,980,r)
  }

  // Offset the passes in successive ranges. The two sides of each glacier
  // have different grades: a steep headwall and a long apron towards town.
  const azimuth = bearing + .18*nz*fade(.65,1,Math.abs(nx))
  const cleft = noise(x/49+z/113,z/101,seed+31) - .5
  const blade = azimuth + .023*cleft + .007*(ribs-.5)
  const relief = (ribs-.57)*.23 + cleft*.13
  let glacier = 48 + 46*noise(x/315,z/241,seed)
  if (r < 1400) {
    const crest = 1070 + (noise(nx*7,nz*7,seed+17)-.5)*165
    const summit = skyline(blade,spurs,66)
    const offset = radial-crest
    glacier = Math.max(glacier, (summit*(1+relief) - Math.max(-.54*offset,.89*offset))*fade(1400,1260,r))
  }
  if (r > 1080) {
    const crest = 1570 + (noise(nx*6,nz*6,seed+47)-.5)*186
    const summit = skyline(blade,divide,85)
    const offset = radial-crest
    glacier = Math.max(glacier, (summit*(1+relief) - Math.max(-.42*offset,.66*offset))*fade(1080,1240,r))
  }
  return mix(-12,Math.max(height,glacier*fade(700,850,r)),rise)
}

/** Surface elevation in metres, including the fjord. The town centre is Y=0. */
export function heightAt(x: number, z: number, seed = 1225) {
  let y = sea
  if (Math.abs(x)<222 && Math.abs(z+5)<152) y = Math.max(y, shore(x,z,seed))
  if (z>165 && z<340) y = Math.max(y, bank(x,z,seed))
  return Math.max(y, overlook(x,z,seed), mountains(x,z,seed))
}

function geometry(xyz: number[], colors: number[], indices: number[]) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
  if (colors.length) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function terrainGeometry(xyz: number[], colors: number[], indices: number[]) {
  // The water is opaque. Keep the intersecting faces at the tideline, but
  // don't submit entire submerged grid cells behind the expensive water pass.
  let end = 0
  for (let i=0; i<indices.length; i+=3) {
    const a = indices[i], b = indices[i+1], c = indices[i+2]
    if (Math.max(xyz[3*a+1],xyz[3*b+1],xyz[3*c+1]) < sea) continue
    indices[end++] = a
    indices[end++] = b
    indices[end++] = c
  }
  indices.length = end
  return geometry(xyz,colors,indices)
}

function tile(indices: number[], i: number, width: number) {
  indices.push(i, i+width, i+1, i+1, i+width, i+width+1)
}

// A linear reflectance map, not an overlay: the warm lantern, moonlight and
// contact decals all continue to shade the same perfectly level snow.
function powder(seed: number) {
  const side = 512
  const pixels = new Uint8Array(side*side*4)
  const rnd = randomStream(seed+82)
  for (let j=0; j<side; j++) for (let i=0; i<side; i++) {
    const k = (j*side+i)*4
    const edge = fade(0,24,Math.min(i,j,side-1-i,side-1-j))
    const patch = noise(i/48,j/36,seed)-.5
    const drift = noise(i/13,j/8+patch*4,seed+3)-.5
    const flake = noise(i/3,j/3,seed+8)-.5
    const crumbled = fade(-.22,.28,patch+drift*.7)
    const tint = (patch*17+drift*6)*edge
    const dust = (patch*34+drift*31+flake*(15+34*crumbled))*edge
    const sparkle = rnd()>.987 ? 75 : 0
    const value = 181+dust+(rnd()-.5)*(17+29*crumbled)+sparkle
    pixels[k] = Math.min(255,value+tint)
    pixels[k+1] = Math.min(255,value)
    pixels[k+2] = Math.min(255,value-tint*.72)
    pixels[k+3] = 255
  }
  const map = new THREE.DataTexture(pixels,side,side)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

function packedSnow(x: number, z: number, seed: number) {
  const drift = noise(x/2.8,z/2,seed+12)
  const churn = noise(x/.46,z/.37,seed+19)
  const r = Math.hypot(x,z)
  const walk = fade(17,24,r)*fade(54,44,r)
  let value = 1 + walk*(.21*(drift-.6)+.14*(churn-.6))
  // Paired runner marks curve away behind the sleigh. Fresh powder interrupts
  // the grooves before they reach the spectators. Boot decals belong to cast.
  if (x>-13 && x<5 && z>24 && z<31) {
    const bend = .014*Math.min(0,x-1)**2
    const groove = Math.abs(Math.abs(z-28+bend+.052*(churn-.5))-.737)
    const wear = fade(-13,-7,x)*fade(5,3,x)*fade(0,.72,drift*.6+churn*.4)
    value += wear*(.14*fade(.16,0,Math.abs(groove-.16))-.32*fade(.15,.015,groove))
  }
  return value
}

function islands(seed: number) {
  const xyz: number[] = [], colors: number[] = [], indices: number[] = []
  const color = new THREE.Color(), rock = new THREE.Color(0x343d4c)
  function grid(xs: number[], zs: number[], elevation: typeof shore) {
    for (let j=0; j<zs.length; j++) for (let i=0; i<xs.length; i++) {
      const x = xs[i], z = zs[j]
      const y = elevation(x,z,seed)
      if (i+1<xs.length && j+1<zs.length) tile(indices, xyz.length/3, xs.length)
      xyz.push(x,y,z)
      const patch = noise(x/8,z/8,seed)
      color.set(elevation===shore ? 0xdce7fa : 0xb8c8dc)
      color.multiplyScalar(.72 + .25*patch + .12*noise(x/2,z/2,seed))
      if (elevation===shore && Math.abs(x)<56 && Math.abs(z)<56) color.multiplyScalar(packedSnow(x,z,seed))
      const ledge = 3.7*patch + 1.8*noise(x/2.4,z/2.4,seed)
      color.lerp(rock,fade(-.1,-2.3,y+ledge))
      color.multiplyScalar(.52 + .48*fade(sea,0,y))
      colors.push(color.r,color.g,color.b)
    }
  }
  const axis = (start: number, end: number, step: number) =>
    Array.from({length: 1+Math.ceil((end-start)/step)}, (_,i) => start+step*i)
  // Sample the handoff area more finely for colour only. No displacement.
  const townAxis = (half: number, offset: number, detail: number[]) => {
    const coarse = [...axis(-half-27,-half,1.5), ...axis(-half+10,half-10,10), ...axis(half,half+27,1.5)]
    return [...new Set([...coarse.map(n=>n+offset), ...axis(-54,54,3), ...detail])].sort((a,b)=>a-b)
  }
  grid(townAxis(190,0,[-187,-186,186,187,...axis(-13,5,.5)]),townAxis(120,-5,axis(24,31,.1)),shore)
  const zs = axis(165,340,2.5)
  grid(axis(-510,-65,2.5),zs,bank)
  grid(axis(125,555,2.5),zs,bank)
  grid(axis(-132,122,2),axis(288,452,2),overlook)

  // Ice-polished outcrops break the waterline, especially under the bridge.
  // Use the same draw as the snowfield, but split their normals at the cap.
  const rnd = randomStream(seed+130)
  const groundCount = xyz.length
  for (let v=0; v<groundCount; v+=3) {
    const x = xyz[v], y = xyz[v+1], z = xyz[v+2]
    if (y<sea-1.8 || y>sea+1.7 || (z<164 && z>110 && Math.abs(x)<190)) continue
    if (rnd()>.26 || Math.abs(z-280-.24*x)<5) continue
    const size = 1.2+2.9*rnd(), width = .42+.61*rnd(), tilt = .33*rnd()-.165
    const base = xyz.length/3
    for (const [radius,h,tint] of [[.88,-1.1,0x162536],[1,.27,0x4f5668],
      [.83,.57,0x626f80],[.83,.57,0xa6bada],[.72,.68,0xdce4f6],[0,.77,0xe3e9fe]]) {
      const start = xyz.length/3
      for (let i=0; i<6; i++) {
        const angle = tau*i/6+tilt*5
        const r = radius*size*(.85+.3*hash(i,v,seed))
        xyz.push(x+r*Math.sin(angle),sea+h*size+tilt*r*Math.cos(angle),z+width*r*Math.cos(angle))
        color.set(tint).multiplyScalar(.56+.32*rnd())
        colors.push(color.r,color.g,color.b)
        if (start===base || start===base+18) continue
        const a = start+i, b = start+(i+1)%6
        indices.push(a-6,b-6,a)
        if (radius>0) indices.push(a,b-6,b)
      }
    }
  }
  const land = terrainGeometry(xyz,colors,indices)
  const uv = []
  for (let i=0; i<xyz.length; i+=3) {
    const x = xyz[i], z = xyz[i+2]
    uv.push((.93*x+.37*z+.62*noise(x/4,z/4,seed))/8,
      (.93*z-.37*x+.54*noise(x/3,z/3,seed+1))/8)
  }
  land.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  const material = new THREE.MeshLambertMaterial({vertexColors:true,map:powder(seed)})
  material.color.setScalar(255/182)
  return new THREE.Mesh(land,material)
}

const field = `
  float hash2(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float grain(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),
               mix(hash2(i+vec2(0,1)),hash2(i+vec2(1)),f.x), f.y);
  }
`

function ranges(seed: number, quality: Quality) {
  const xyz: number[] = [], indices: number[] = [], shade: number[] = []
  // Concentrate samples on the northern skyline without adding a seam or
  // changing the underlying surface between quality levels.
  const steps = quality === 'high' ? 704 : 512
  const rings = quality === 'high' ? 90 : 68
  const bearings = Array.from({length:steps}, (_,i) => {
    const a = i*tau/steps
    const angle = a-.42*Math.sin(a)
    return {x:-Math.sin(angle),z:-Math.cos(angle),angle}
  })
  const west = bearings.findIndex(b=>b.z>=0)
  for (let j=0; j<=rings; j++) {
    const u = j/rings, radius = 390 + 870*u + 556*u*u
    const start = j*steps
    for (let i=0; i<steps; i++) {
      const x = bearings[i].x*radius, z = bearings[i].z*radius
      if (j<rings) {
        const a = start+i, b = start+(i+1)%steps
        indices.push(a,a+steps,b,b,a+steps,b+steps)
      }
      xyz.push(x,mountains(x,z,seed),z)
    }
    // Sweep an approximate moon shadow over both sides of each contour.
    // Long ridges can shade several neighbouring gullies at once.
    for (const dir of [-1,1]) {
      let horizon = xyz[(start+west)*3+1]
      const length = dir===1 ? steps-2*west : 2*west
      for (let k=0; k<=length; k++) {
        const i = (west+dir*k+steps)%steps
        const y = xyz[(start+i)*3+1]
        const previous = (i-dir+steps)%steps
        const arc = Math.abs(bearings[i].angle-bearings[previous].angle)
        horizon = Math.max(y,horizon-.48*radius*Math.min(arc,tau-arc))
        shade[start+i] = fade(0,21,horizon-y)
      }
    }
  }
  // The fog limit is closer than the peaks. Shade these distant faces in
  // their own atmospheric palette so the snow line survives at 1.5 km.
  const mat = new THREE.ShaderMaterial({
    vertexShader: `
      attribute float shade;
      varying float shadow;
      varying vec3 world, slope;
      void main() {
        shadow = shade;
        slope = normal;
        world = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying float shadow;
      varying vec3 world;
      varying vec3 slope;
      ${field}
      void main() {
        vec3 face = normalize(cross(dFdx(world),dFdy(world)));
        float r = length(world.xz);
        float alpine = smoothstep(710.,940.,r);
        float farRange = smoothstep(1210.,1480.,r);
        vec3 n = normalize(mix(slope,face,.17+.31*alpine));
        // Drift along the fall line. Rock ribs cut through the snow on steep
        // faces, while the broad, gently sloping glacial shelves stay white.
        vec2 p = world.xz + world.y*vec2(.29,-.44);
        float drift = grain(p*.016);
        float vein = grain(vec2(p.x*.093+p.y*.034,p.y*.037) + drift*3.);
        float grit = grain(p*.34+world.y*.13);
        float cover = n.y + .29*(drift-.5) + .33*(vein-.5) + .19*(grit-.5);
        float crown = smoothstep(97.,208.,world.y+23.*(drift-.5));
        float saddle = (1.-smoothstep(.021,.082,abs(world.x/r+.209))) * alpine * (1.-farRange);
        float snow = smoothstep(.71,.99,cover + .10*alpine + .18*crown - .29*saddle);
        float light = max(0.,dot(n,normalize(vec3(-.88,.75,-.14))))*(1.-.81*shadow);
        vec3 stone = mix(vec3(.047,.08,.141),vec3(.176,.24,.339),light);
        vec3 frost = mix(vec3(.126,.19,.285),vec3(.417,.505,.638),light);
        frost += vec3(.134,.15,.17)*crown*(.24+.76*light);
        float ice = smoothstep(.64,.87,vein*.54+grit*.46)*light*crown;
        vec3 col = mix(stone,frost+ice*vec3(.10,.14,.18),snow) * (.823+.24*grit+.14*vein-.19*shadow);
        float mist = 1.-smoothstep(15.,142.,world.y+(drift-.5)*35.);
        float haze = .078 + .105*alpine + .167*farRange + .23*mist;
        haze += .12*smoothstep(550.,1850.,length(world-cameraPosition));
        col = mix(col,vec3(.282,.367,.505),haze) * (1.-.15*saddle);
        gl_FragColor = vec4(pow(col,vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`,
  })
  const g = terrainGeometry(xyz,[],indices)
  g.setAttribute('shade',new THREE.Float32BufferAttribute(shade,1))
  const mesh = new THREE.Mesh(g,mat)
  mesh.renderOrder = 5
  return mesh
}

// Needle sprays occupy the left of the atlas. Snow pillows and trunk sample
// the solid white strip on the right, keeping the whole fir in one batch.
function needleAtlas(seed: number) {
  const rnd = randomStream(seed+274)
  const side = 256, data = new Uint8Array(side*side*4)
  function sprig(x: number, y: number, dx: number, dy: number, width: number, tone: number) {
    const n = Math.max(1,Math.ceil(Math.hypot(dx,dy)))
    for (let i=0; i<=n; i++) {
      const t = i/n, u = Math.round(x+dx*t), v = Math.round(y+dy*t)
      const r = Math.floor(width*(1-.75*t))
      for (let b=v-r; b<=v+r; b++) for (let a=u-r; a<=u+r; a++) {
        if (a<0 || a>=224 || b<0 || b>=side) continue
        const k = 4*(b*side+a)
        data[k] = data[k+1] = data[k+2] = tone
        data[k+3] = 255
      }
    }
  }
  sprig(112,0,0,251,5,108)
  for (let i=0; i<34; i++) {
    const sign = i%2 ? 1 : -1, t = i/34
    const y = 3+216*t+4*rnd()
    const dx = sign*(43+56*rnd())*(1-t*.78), dy = (27+51*rnd())*(1-.7*t)
    const tone = 91+63*rnd()
    sprig(112,y,dx,dy,3.2,tone)
    for (let j=0; j<17; j++) {
      const f = j/17, size = (.5+rnd()*.6)*(1-.45*t)
      const x = 112+f*dx, z = y+f*dy
      const w = sign*(j%2 ? 6 : 23)*size, h = (j%2 ? 28 : 5)*size
      sprig(x,z,w,h,2.3,tone+35)
      for (let k=0; k<8; k++) {
        sprig(x+k*w/8,z+k*h/8,sign*(k%2 ? -3 : 7),4+rnd()*6,1,tone+85*rnd())
      }
    }
  }
  for (let y=0; y<side; y++) data.fill(255,4*(y*side+228),4*(y+1)*side)
  const map = new THREE.DataTexture(data,side,side)
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

function fir(detail: number, seed: number) {
  const xyz: number[] = [], colors: number[] = [], indices: number[] = []
  const rnd = randomStream(seed)
  const color = new THREE.Color()
  function vertex(x: number,y: number,z: number,hex: number,shade=1) {
    color.set(hex).multiplyScalar(shade)
    xyz.push(x,y,z)
    colors.push(color.r,color.g,color.b)
    return xyz.length/3-1
  }
  if (detail === 0) {
    for (let axis=0; axis<2; axis++) {
      for (let tier=0; tier<3; tier++) {
        const w = .195 - .035*tier
        const y = tier===0 ? -.22 : .08+.187*tier
        const i = vertex(-axis*w,y,(1-axis)*w,0x0d1a26)
        vertex(axis*w,y,(axis-1)*w,0x172836)
        vertex(0,.49+.255*tier,0,0x7890a0)
        indices.push(i,i+1,i+2)
      }
    }
  } else if (detail===3) {
    const uv: number[] = []
    const section = [[-1,0],[-.78,.54],[-.16,.88],[.54,.72],[1,.06],[.64,-.25],[-.67,-.29]]
    const rings = [[0,.17],[.24,.81],[.49,1],[.73,.94],[.91,.58],[1,.055]]
    for (let i=0; i<=7; i++) {
      const a = tau*i/7, x = .015*Math.cos(a), z = .015*Math.sin(a)
      const base = vertex(x,-.13,z,0x342f32)
      vertex(x*.18,.995,z*.18,0x263748)
      if (i<7) indices.push(base,base+1,base+2,base+2,base+1,base+3)
    }
    for (let i=0; i<16; i++) uv.push(.95,.5)
    for (let i=0; i<101; i++) {
      const t = i/101, a = 2.4*i + .52*rnd()
      const c = Math.cos(a), s = Math.sin(a)
      const length = (.192-.167*t)*(.69+.4*rnd())
      const width = length*(.31+.17*rnd())
      const sag = (.092-.065*t)*(.63+.68*rnd())
      const height = .13+.868*t+.008*(rnd()-.5)
      const shade = .29+.26*rnd()+.19*t
      const bend = width*(rnd()-.5)*.75
      const spine = (u: number) => height-sag*(.38*u+.62*u*u+.13*Math.sin(Math.PI*u))
      function point(u: number, side: number, y: number, tint: number, light: number, tx=.95, ty=.5) {
        const r = u*length, offset = side+bend*u*u
        uv.push(tx,ty)
        return vertex(c*r-s*offset,y,s*r+c*offset,tint,shade*light)
      }
      // A folded fan drapes over each limb. Two smaller angled sprays hang
      // below it so the branch still reads when seen edge-on from the train.
      const twist = rnd()-.5
      for (let j=0; j<=4; j++) {
        const u = j/4, w = width*(.84+.25*rnd())
        for (let k=-1; k<=1; k++) {
          const y = spine(u)-w*Math.abs(k)*(.62+twist*k)
          const v = point(u,k*w,y,0x203336,1.13,(k+1)*.21875,u)
          if (j && k>-1) indices.push(v-4,v-3,v,v-4,v,v-1)
        }
      }
      for (const sign of [-1,1]) {
        const start = .26+.41*rnd(), reach = .32+.21*rnd()
        for (let j=0; j<=2; j++) {
          const u = start+reach*j/2
          const y = spine(u)-width*(.10+.49*j)
          const side = sign*width*(.09+.23*j)
          const v = point(u-.18,side,y+width*.18,0x162a31,.97,0,j/2)
          point(u+.18,side,y-width*.18,0x203639,1.1,.4375,j/2)
          if (j) indices.push(v-2,v-1,v,v,v-1,v+1)
        }
      }
      // Leave some twigs bare and break the snow into unequal windward caps.
      if (rnd()<.16) continue
      const end = .72+.25*rnd(), weight = .39+.28*rnd()
      let previous = 0
      for (const [fraction,w] of rings) {
        const u = end*fraction
        const ringStart = xyz.length/3
        const size = w*width*weight*(.81+.33*rnd())
        for (let j=0; j<section.length; j++) {
          const [side,lift] = section[j]
          const y = spine(u) + size*(lift*(.63+.43*rnd())-.09+side*twist*.34)
          const v = point(u,side*size,y,j<5 ? 0xc8d8ef : 0x182f35,.71+.39*lift)
          if (u>0) {
            const next = (j+1)%section.length
            indices.push(previous+j,previous+next,v,previous+next,ringStart+next,v)
          }
        }
        previous = ringStart
      }
    }
    const fir = geometry(xyz,colors,indices)
    fir.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    return fir
  } else {
    for (let i=0; i<=5; i++) {
      const a = tau*i/5, x = .019*Math.cos(a), z = .019*Math.sin(a)
      const base = vertex(x,-.17,z,0x362d32)
      vertex(x*.3,.87,z*.3,0x182430)
      if (i<5) indices.push(base,base+1,base+2,base+2,base+1,base+3)
    }
    const tiers = detail===2 ? 8 : 5
    for (let layer=0; layer<tiers; layer++) {
      const t = layer/tiers
      const y = .065 + t*.83
      const width = .23*(1-t*.8)
      const high = layer===tiers-1 ? 1 : y+.35-t*.095
      const n = detail===2 ? 8 : 5
      const offset = 4*layer+rnd()
      for (let b=0; b<n; b++) {
        const a = tau*b/n+offset, c = Math.cos(a), s = Math.sin(a)
        const len = width*(.78+.27*rnd())
        const drop = .048*rnd()
        const shade = .47+.39*rnd()+.14*t
        const snow = 0xe0edff, green = 0x162d33
        const point = (r: number, side: number, h: number, tint: number, value=1) =>
          vertex((r*c-side*s)*len,h,(r*s+side*c)*len,tint,value*shade)
        const root = point(0,0,high,snow)
        point(.56,-.34,y+.099-drop,snow,.68)
        point(1,0,y+.044-drop,snow)
        point(.56,.34,y+.099-drop,snow,.67)
        if (detail===2) {
          // Snow settles along the rib. The green skirt hangs below its curled lip.
          point(.57,0,y+.14-drop,snow)
          point(.87,-.155,y+.049-drop,snow,.74)
          point(.87,.155,y+.049-drop,snow,.84)
          indices.push(root,root+1,root+4, root,root+4,root+3,
            root+1,root+5,root+4, root+4,root+5,root+2,
            root+4,root+2,root+6, root+4,root+6,root+3)
        } else {
          indices.push(root,root+1,root+2, root,root+2,root+3)
        }
        const skirt = point(0,0,high-.08,green)
        point(.72,-.39,y+.025-drop,green)
        point(.97,0,y-.055-drop,green)
        point(.72,.39,y+.025-drop,green)
        indices.push(skirt,skirt+1,skirt+2,skirt,skirt+2,skirt+3)
      }
    }
  }
  return geometry(xyz,colors,indices)
}

function forest(seed: number, quality: Quality) {
  const rnd = randomStream(seed+13)
  const trees = [0,1,2,3].map(() => [] as THREE.Matrix4[])
  const tree = new THREE.Object3D()
  const bends: THREE.Vector3[] = []
  for (let s=0; s<routeLength; s+=4) {
    const p = sampleTrack(s).position
    if (p.z>145 && Math.abs(p.x)>147) bends.push(p)
  }
  function inCut(x: number, z: number) {
    return bends.some(p=>(x-p.x)**2+(z-p.z)**2 < 10**2)
  }
  function plant(x: number, y: number, z: number, h: number, detail: number) {
    const width = h*(.71+.48*rnd())
    tree.position.set(x,y-.16,z)
    tree.scale.set(width,h,width)
    tree.rotation.set(rnd()*.07-.035,tau*rnd(),rnd()*.07-.035)
    // Consume the same random draws before pruning so the framing firs and
    // all trees outside the railway cut retain their transforms.
    if (Math.abs(x)>160 && z>165 && z<340 && inCut(x,z)) return
    tree.updateMatrix()
    trees[detail].push(tree.matrix.clone())
  }
  for (let x=-413; x<414; x+=5) for (let z=167; z<339; z+=5) {
    const px = x+3.9*rnd(), pz = z+3.9*rnd()
    const y = bank(px,pz,seed)
    const distance = Math.abs(pz-280-.24*px)
    if (y<-.4 || distance<6 || y<mountains(px,pz,seed)) continue
    const density = (.26+noise(px/36,pz/33,seed))*(px<0 ? .82 : .34)
    if (rnd()>density) continue
    const h = Math.min(4+12*rnd()**1.3, (distance<25 ? 22 : 27)-y)
    const detail = px>-143 && px<0 && pz<288 ? 2 : Math.abs(px)<260 ? 1 : 0
    plant(px,y,pz,h,detail)
  }
  for (let i=0; i<12500; i++) {
    const angle = rnd()*tau, r = 474+226*rnd()
    const x = r*Math.cos(angle), z = r*Math.sin(angle)
    const y = mountains(x,z,seed)
    if (y<1 || y>110 || y<bank(x,z,seed) || Math.abs(z-280-.24*x)<12) continue
    if (rnd()>.24+noise(x/59,z/53,seed)) continue
    plant(x,y,z,7+13*rnd(),0)
  }
  const framing = [[-23,316,85],[-13,313,69],[-9,316,52],[103,314,31]]
  for (const [x,z,top] of framing) {
    const y = Math.max(overlook(x,z,seed),riverbank(x,z))
    plant(x,y,z,top-y,3)
  }
  for (let x=-100; x<92; x+=7) for (let z=305; z<435; z+=7) {
    const px = x+4*rnd(), pz = z+4*rnd(), y = overlook(px,pz,seed)
    if (y<0 || px> -24 && px<25 || rnd()>.71) continue
    if (framing.some(([fx,fz])=>Math.hypot(fx-px,fz-pz)<8)) continue
    const ceiling = px< -44 ? 47 : px<0 ? 35 : 27
    plant(px,y,pz,Math.min(ceiling-y,6+15*rnd()),2)
  }
  return trees.map((matrices,detail) => {
    const mat = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
    if (detail===3) {
      mat.map = needleAtlas(seed)
      mat.alphaTest = .35
    }
    const low = quality==='low'
    const mesh = new THREE.InstancedMesh(fir(low && detail===2 ? 1 : detail,seed+detail),mat,matrices.length)
    mesh.name = ['Alpine forest','Shore firs','Ridge firs','Framing firs'][detail]
    let count = 0
    matrices.forEach((matrix,i) => {
      if (low && detail!==3 && i%2) return
      mesh.setMatrixAt(count,matrix)
      mesh.setColorAt(count++,new THREE.Color().setScalar(.55+.45*hash(detail,i,seed)))
    })
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    return mesh
  })
}

function sky(time: THREE.IUniform<number>, seed: number) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { time, seed: {value: seed%137} },
    vertexShader:`
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform float time, seed;
      ${field}
      float curtain(float h) {
        return smoothstep(-.032,.009,h) * exp(-max(h,0.)*15.);
      }
      void main() {
        vec3 d = normalize(ray);
        vec3 col = mix(vec3(.326,.42,.55),vec3(.048,.096,.201),smoothstep(-.076,.296,d.y));
        col *= 1.-.54*smoothstep(.24,.95,d.y);
        if (d.y < .49) {
          // Every oscillation closes on the 90 s shot, including the noise
          // coordinates. The six-minute train view sees four complete cycles.
          float phase = time*.06981317;
          vec2 drift = vec2(sin(phase),cos(phase));
          float u = d.x+.16*d.z-.088*d.y;
          float veil = grain(vec2(6.*u,28.*d.y+.85*d.z)+.18*drift);
          float swell = sin(7.*u+drift.x*.76);
          float fold = sin(21.*u+2.2*swell+drift.y*.64);
          float hem = .134+.044*swell+.018*fold+.016*sin(38.*u+1.8*fold);
          float beam = .38*grain(vec2(165.*u+fold,drift.y))+.62*grain(vec2(25.*u,drift.x));
          float glow = curtain(d.y-hem)*(.57+.43*sin(13.*u+.63*drift.x+fold*.45));
          glow += .32*curtain(d.y-.189+.051*fold-.039*swell);
          col += (1.-smoothstep(.17,.49,d.y)) * (
            (veil-.5)*vec3(.049,.057,.071) + glow*(.18+beam)*vec3(.076,.212,.156));
        }
        // Stereographic projection keeps the star pattern continuous around the horizon.
        vec2 p = d.xz / max(.4,1.+d.y) * 102. + seed;
        vec2 cell = floor(p);
        float magnitude = hash2(cell);
        vec2 offset = .15+.7*vec2(hash2(cell+7.),hash2(cell+19.));
        float radius = length(fract(p)-offset);
        float aa = clamp(length(fwidth(p))*.52,.028,.14);
        float spark = (1.-smoothstep(.0,aa+.073*pow(magnitude,80.),radius));
        float rate = 19.+floor(19.*offset.y);
        float flicker = .86+.21*sin(time*.06981317*rate+magnitude*742.);
        col += vec3(.79,.89,1.)*spark*flicker*smoothstep(.68,1.,magnitude)*smoothstep(-.035,.14,d.y);
        gl_FragColor = vec4(pow(col,vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`,
  })
  const dome = new THREE.Mesh(new THREE.BoxGeometry(),mat)
  dome.frustumCulled = false
  dome.renderOrder = 8
  return dome
}

// Only one two-triangle veil, behind the last houses and in front of the
// return railway. Shading just the peaks can't lift the separate forest and
// embankment silhouettes. Depth testing keeps the town and tree crisp.
function valleyMist() {
  const mat = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`
      varying vec2 basin;
      void main() {
        basin = (modelMatrix * vec4(position,1.)).xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 basin;
      ${field}
      void main() {
        float drift = grain(basin*vec2(.011,.047));
        float wisps = grain(basin*vec2(.026,.12)+drift*.42);
        float altitude = basin.y+16.*(drift-.5)+5.*(wisps-.5);
        float depth = smoothstep(-20.,17.,altitude)*(1.-smoothstep(32.,82.,altitude));
        float mask = smoothstep(-116.,33.,cameraPosition.z)*(1.-smoothstep(290.,530.,abs(basin.x)));
        float light = (1.-smoothstep(46.,237.,abs(basin.x+22.))) * (1.-smoothstep(15.,52.,altitude));
        vec3 tint = mix(vec3(.32,.423,.557),vec3(.61,.48,.383),light*(.34+.44*drift));
        float alpha = depth*mask*(.18+.102*drift+.073*wisps);
        gl_FragColor = vec4(pow(tint,vec3(2.2)),alpha);
        #include <colorspace_fragment>
      }`,
  })
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(1060,128),mat)
  mist.position.set(0,31,-151)
  mist.renderOrder = -1
  return mist
}

function fjord(time: THREE.IUniform<number>) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {time},
    vertexShader:`
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 world;
      uniform float time;
      ${field}
      float lobe(float x, float width) {
        return 1./(1.+x*x/(width*width));
      }
      float pierLamp(vec2 ray, float bend, vec2 lamp) {
        float dz = world.z-lamp.y;
        return smoothstep(0.,3.,dz) * lobe(world.x-lamp.x-dz*ray.x+bend*.51,1.04)
          * lobe(dz*ray.y-4.56,5.5);
      }
      float brashIce(vec2 p) {
        // Ice rafts collect in the lee of the quay and the two wooded banks.
        // Their outlines stay anchored even while ripples move past them.
        float cove = (p.y-(p.x<0. ? 235. : 193.))/18.;
        float inlet = abs(p.x)-(p.x<0. ? 65. : 125.)-cove*cove;
        float bank = min(inlet,min(p.y-165.,340.-p.y));
        float d = min(18.-bank,max(p.y-124.,abs(p.x)-184.));
        if (d>35.) return 0.;
        float raft = grain(p*vec2(.071,.117));
        float plate = grain(p*vec2(.37,.57)+raft);
        float broken = grain(p*1.43);
        float pack = .56*raft+.33*plate+.11*broken-.24*smoothstep(0.,35.,d);
        return smoothstep(.62,.69,pack)*(.52+.32*plate+.16*broken);
      }
      void main() {
        vec3 v = cameraPosition-world;
        float dist = length(v);
        float wind = grain(world.xz*vec2(.021,.042)+time*.008);
        vec2 p = world.xz * vec2(.38,1.73);
        float wave = grain(p*.27+vec2(time*.085,wind*2.-time*.14));
        float ripple = grain(vec2(p.x+.07*p.y,p.y+.18*p.x)+vec2(wind,time*.31));
        float tiny = grain(p*1.97+vec2(time*.38,-wave));
        float chop = .43*wave+.38*ripple+.19*tiny;
        float fresnel = pow(1.-abs(v.y/dist),4.);
        vec3 col = mix(vec3(.047,.088,.157),vec3(.163,.232,.334),fresnel);
        col *= .4+.72*wind+.52*chop;
        col += vec3(.074,.097,.134)*smoothstep(.63,.82,chop)*wind;
        if (world.z>112. && world.z<365. && abs(world.x)<310.) {
          if (v.z>0.) {
            // Project the broken reflection back to each light's depth. The
            // outer pier lights sit much closer to the water than the quay.
            vec2 ray = v.xy/max(.1,v.z);
            float bend = ((wave-.5)*4.4+(ripple-.5)*2.8+(tiny-.5)*2.)*(.53+wind);
            float pier = pierLamp(ray,bend,vec2(-140.,159.2)) + pierLamp(ray,bend,vec2(-98.,171.4))
              + pierLamp(ray,bend,vec2(-50.,145.1)) + pierLamp(ray,bend,vec2(46.,161.7))
              + pierLamp(ray,bend,vec2(113.,151.4)) + pierLamp(ray,bend,vec2(155.,159.5));
            float x = world.x-(world.z-121.)*ray.x + bend + 4.3;
            float lamp = round(x/12.);
            float strength = hash2(vec2(lamp,12.5));
            float lantern = lobe(x-12.*lamp,.51+.69*strength) * (.12+.79*strength*strength)
              * lobe((world.z-121.)*ray.y-12.3,8.) * step(abs(lamp),15.);
            float house = world.x-(world.z-104.)*ray.x + bend*1.4;
            float block = round(house/21.);
            float warm = hash2(vec2(block,7.));
            float windows = lobe(house-21.*block+11.*(warm-.5),1.2+2.*warm)
              * lobe((world.z-104.)*ray.y-16.,10.) * smoothstep(.33,.96,warm) * step(abs(block),8.);
            // Lower terrace windows cast shorter streaks in front of the quay.
            float quay = world.x-(world.z-143.)*ray.x+bend*.77;
            float west = min(min(abs(quay+73.),abs(quay+34.)),abs(quay+8.));
            float east = min(min(abs(quay-7.),abs(quay-23.)),min(abs(quay-68.),abs(quay-79.)));
            float cabins = lobe(min(west,east),1.48)*lobe((world.z-143.)*ray.y-8.,6.5)*smoothstep(142.,149.,world.z);
            float treeX = world.x-world.z*ray.x+bend*2.3;
            float treeY = world.z*ray.y + (wave-.5)*13.;
            float garland = lobe(treeX,6.4)*lobe(treeY-54.,29.);
            float star = lobe(treeX,2.3)*lobe(treeY-87.7,17.);
            float glint = .13+.56*smoothstep(.42,.65,chop)+1.26*smoothstep(.61,.82,chop);
            float sparkle = smoothstep(.57,.87,.64*tiny+.36*ripple);
            float lights = lantern+.87*windows+1.08*pier+.69*cabins;
            float amber = lights*(glint+.5*sparkle)+(.8*garland+.51*star)*(.74*glint+1.36*sparkle);
            // Hold colour in overlapping reflections rather than clipping
            // the whole run of glints to the same bright orange.
            amber /= 1.+.58*amber;
            col += vec3(1.,.644,.303)*amber + vec3(.047,.133,.221)*smoothstep(.53,1.,amber);
          }
          col = mix(col,vec3(.32,.41,.52),brashIce(world.xz));
          float across = world.z-280.-.24*world.x;
          float under = 1.-smoothstep(3.,22.,abs(across));
          // The masonry spans widen towards mid-channel. Measure in bridge
          // coordinates so the shade stays centred under the actual piers.
          float station = abs(world.x+.24*(world.z-280.))*.9723873;
          float column = min(station,min(abs(station-27.),abs(station-53.)));
          column = min(column,min(abs(station-78.),abs(station-102.)));
          column = min(column,min(abs(station-124.),abs(station-145.)));
          column = min(column,abs(station-164.54));
          float footing = (1.-smoothstep(2.,7.,column))*(1.-smoothstep(4.,13.,abs(across)));
          col *= 1.-(.4*under+.32*footing)*(1.-smoothstep(160.,179.,abs(world.x)));
        }
        col = mix(col,vec3(.24,.33,.455),smoothstep(220.,1030.,dist));
        gl_FragColor = vec4(pow(col,vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`,
  })
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4300,4300).rotateX(-Math.PI/2),mat)
  water.position.y = sea
  water.renderOrder = 6
  return water
}

function snowfall(time: THREE.IUniform<number>, seed: number, quality: Quality) {
  const rnd = randomStream(seed+91)
  const xyz = new Float32Array(3*(quality==='high' ? 100000 : 22000))
  for (let i=0; i<xyz.length; i++) xyz[i] = rnd()*240
  const g = new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.BufferAttribute(xyz,3))
  const mat = new THREE.ShaderMaterial({
    uniforms:{time}, transparent:true, depthWrite:false,
    vertexShader:`
      uniform float time;
      varying float alpha;
      void main() {
        float size = fract(position.x*.817+position.z*.687);
        float phase = time*.01745329252;
        float t = position.y + phase*(31.+floor(13.*size));
        float gust = sin(phase*3.);
        float fall = time*(2./3.)*(1.+step(.84,size)) + 1.2*gust;
        vec3 p = position + vec3(4.6*gust+.54*sin(t),-fall,.36*cos(t));
        p = mod(p-cameraPosition+120.,240.)-120.;
        float d = length(p);
        float sky = smoothstep(-.03,.14,p.y/max(d,1.));
        alpha = (.33+.46*size)*smoothstep(1.,6.,d)*(1.-smoothstep(18.+13.*sky,105.,d));
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*p,1.);
        gl_PointSize = clamp((31.+45.*size+13.*sky)/max(1.,d),1.1+.4*sky,5.);
      }`,
    fragmentShader:`
      varying float alpha;
      void main() {
        float flake = 1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
        gl_FragColor = vec4(.72,.85,1.,alpha*flake);
        #include <colorspace_fragment>
      }`,
  })
  const flakes = new THREE.Points(g,mat)
  flakes.frustumCulled = false
  flakes.renderOrder = 9
  return flakes
}

export function createEnvironment(ctx: Context, quality: Quality = 'high'): Part {
  const time = {value:ctx.clock.time}
  const objects = [sky(time,ctx.seed), ranges(ctx.seed,quality), islands(ctx.seed), fjord(time),
    ...forest(ctx.seed,quality), snowfall(time,ctx.seed,quality), valleyMist()]
  const group = new THREE.Group()
  group.name = 'Midnight fjord'
  group.add(...objects)
  ctx.scene.add(group)
  return {
    update(t) { time.value = t },
    dispose() {
      ctx.scene.remove(group)
      for (const obj of objects) {
        if (obj instanceof THREE.InstancedMesh) obj.dispose()
        if (obj.material instanceof THREE.MeshLambertMaterial) obj.material.map?.dispose()
        obj.geometry.dispose()
        obj.material.dispose()
      }
    },
  }
}
