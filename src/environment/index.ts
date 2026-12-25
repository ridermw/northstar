import * as THREE from 'three'
import type { Context, Part } from '../core/types'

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
const outer = [[-.85,286,.35],[-.68,214,.21],[-.49,258,.29],[-.31,166,.21],
  [-.21,155,.18],[.19,178,.17],[.32,221,.23],[.46,195,.2],[.64,262,.31],[.91,197,.27]]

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
  const nearPeak = 765 + (noise(nx*3,nz*3,seed)-.5)*145
  const farPeak = 1210 + (noise(nx*4,nz*4,seed+17)-.5)*235
  const nearHeight = skyline(bearing,inner,48) - .41*Math.abs(radial-nearPeak)
  const farHeight = skyline(bearing,outer,109) - .58*Math.abs(radial-farPeak)
  const foothills = 24 + 36*noise(x/210,z/182,seed) + 23*Math.abs(nx)
  const mass = Math.max(foothills,nearHeight,farHeight)
  const shoulders = noise(nx*41,nz*41,seed+5)-.5
  return mix(-12,mass + (ribs-.62)*(12+mass*.32) + shoulders*mass*.13,rise)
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

function tile(indices: number[], i: number, width: number) {
  indices.push(i, i+width, i+1, i+1, i+width, i+width+1)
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
      const ledge = 3.7*patch + 1.8*noise(x/2.4,z/2.4,seed)
      color.lerp(rock,fade(-.1,-2.3,y+ledge))
      color.multiplyScalar(.52 + .48*fade(sea,0,y))
      colors.push(color.r,color.g,color.b)
    }
  }
  const axis = (start: number, end: number, step: number) =>
    Array.from({length: 1+Math.ceil((end-start)/step)}, (_,i) => start+step*i)
  // Keep a fine mesh at the tideline but avoid triangulating the flat plaza at that density.
  const townAxis = (half: number) => [
    ...axis(-half-27,-half,1.5), ...axis(-half+10,half-10,10), ...axis(half,half+27,1.5),
  ]
  grid([...townAxis(190),-187,-186,186,187].sort((a,b)=>a-b),
    townAxis(120).map(z=>z-5), shore)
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
        indices.push(a-6,b-6,a,a,b-6,b)
      }
    }
  }
  return new THREE.Mesh(geometry(xyz,colors,indices), new THREE.MeshLambertMaterial({vertexColors:true}))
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

const worldVertex = `
  varying vec3 world;
  varying vec3 slope;
  void main() {
    slope = normal;
    world = (modelMatrix * vec4(position,1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
  }
`

function ranges(seed: number) {
  const xyz: number[] = [], indices: number[] = []
  const steps = 896
  const radii = Array.from({length:91}, (_,i) => i<48 ? 390+i*10 : 870+(i-48)*18)
  for (const radius of radii) for (let i=0; i<=steps; i++) {
    const angle = -(i%steps)/steps*tau
    const x = Math.sin(angle)*radius, z = -Math.cos(angle)*radius
    if (radius !== radii[radii.length-1] && i<steps) tile(indices,xyz.length/3,steps+1)
    xyz.push(x,mountains(x,z,seed),z)
  }
  // The fog limit is closer than the peaks. Shade these distant faces in
  // their own atmospheric palette so the snow line survives at 1.5 km.
  const mat = new THREE.ShaderMaterial({
    vertexShader: worldVertex,
    fragmentShader: `
      varying vec3 world;
      varying vec3 slope;
      ${field}
      void main() {
        vec3 face = normalize(cross(dFdx(world),dFdy(world)));
        vec3 n = normalize(mix(slope,face,.43));
        vec2 p = world.xz + world.y * vec2(.26,.17);
        float veins = grain(p*.17) * .58 + grain(p*.52)*.29 + grain(p*1.2)*.13;
        float dusting = smoothstep(54.,188.,world.y + (grain(p*.024)-.5)*40.);
        float snow = smoothstep(.69,1.05,n.y + (veins-.5)*.58 + .23*dusting);
        float light = max(0.,dot(n,normalize(vec3(-.81,.73,-.3))));
        vec3 stone = mix(vec3(.047,.086,.15),vec3(.19,.26,.36),light);
        vec3 frost = mix(vec3(.12,.18,.27),vec3(.44,.53,.66),light);
        vec3 col = mix(stone,frost,snow) * (.76+.33*veins);
        float dist = length(world-cameraPosition);
        float haze = .08 + .44*smoothstep(640.,1900.,dist);
        haze += .13*(1.-smoothstep(0.,120.,world.y));
        col = mix(col,vec3(.25,.34,.47),haze);
        gl_FragColor = vec4(pow(col,vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`,
  })
  const g = geometry(xyz,[],indices)
  const normals = g.getAttribute('normal')
  for (let i=0; i<normals.count; i+=steps+1) {
    normals.setXYZ(i+steps,normals.getX(i),normals.getY(i),normals.getZ(i))
  }
  return new THREE.Mesh(g,mat)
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
    // A rounded cap and a lower skirt of needles share a drooping spine.
    // In these four foreground trees the viewer can see the boughs from above.
    const section = [[-1,0],[-.72,.46],[0,.78],[.72,.49],[1,0],[.8,-.39],[0,-.9],[-.8,-.39]]
    const rings = [[0,.23],[.32,.97],[.65,1],[.88,.65],[1,.05]]
    const snow = 0xbdd2ec, green = 0x122735
    for (let i=0; i<=7; i++) {
      const a = tau*i/7, x = .015*Math.cos(a), z = .015*Math.sin(a)
      const base = vertex(x,-.13,z,0x342f32)
      vertex(x*.18,.995,z*.18,0x263748)
      if (i<7) indices.push(base,base+1,base+2,base+2,base+1,base+3)
    }
    for (let i=0; i<119; i++) {
      const t = i/119, a = 2.4*i + .21*rnd()
      const c = Math.cos(a), s = Math.sin(a)
      const length = (.21-.18*t)*(.78+.35*rnd())
      const width = length*(.24+.14*rnd())
      const sag = (.094-.052*t)*(.71+.58*rnd())
      const height = .16+.84*t
      const shade = .31+.27*rnd()+.2*t
      const point = (r: number, side: number, y: number, tint: number, light: number) =>
        vertex(c*r-s*side,y,s*r+c*side,tint,shade*light)
      let previous = 0
      for (const [u,w] of rings) {
        const ringStart = xyz.length/3
        const spine = height - sag*(.56*u+.44*u*u) - .024*Math.sin(Math.PI*u)
        const size = w*width*(.83+.34*rnd())
        for (let j=0; j<section.length; j++) {
          const [side,lift] = section[j]
          const y = spine + size*lift*(.65+.46*rnd())
          const v = point(u*length,side*size,y,j<=4 ? snow : green, .74+.38*lift)
          if (u>0) {
            const next = (j+1)%section.length
            indices.push(previous+j,previous+next,v,previous+next,ringStart+next,v)
          }
        }
        previous = ringStart
        if (u===0 || u===1) continue
        // Individual tips break up the silhouette as the camera passes the ridge.
        for (const sign of [-1,1]) {
          const base = point(u*length,sign*size*.4,spine+.24*size,snow,.85)
          point(u*length+.6*size,sign*size*.79,spine+.07*size,snow,.97)
          point(u*length+.86*size,sign*size*(1.24+.4*rnd()),spine-size*.8,green,.85)
          point(u*length-.21*size,sign*size*1.14,spine-size*.37,snow,.68)
          point(u*length+.7*size,sign*size*1.07,spine-size*1.31,green,.82)
          indices.push(base,base+1,base+3, base+3,base+1,base+2, base+3,base+2,base+4)
        }
      }
    }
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
  function plant(x: number, y: number, z: number, h: number, detail: number) {
    const width = h*(.71+.48*rnd())
    tree.position.set(x,y-.16,z)
    tree.scale.set(width,h,width)
    tree.rotation.set(rnd()*.07-.035,tau*rnd(),rnd()*.07-.035)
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
  const framing = [[-21,349,84],[-27,337,73],[-14,351,54],[56,343,42]]
  for (const [x,z,top] of framing) {
    const y = overlook(x,z,seed)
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
      float curtain(float u,float height,float phase) {
        float fold = sin(18.*u + 2.4*sin(u*8.+phase) + phase);
        float hem = .121 + .042*sin(8.*u+phase) + .019*fold + .013*sin(41.*u+2.*fold);
        float h = height - hem;
        float beam = grain(vec2(155.*u+fold,phase))*.42 + grain(vec2(29.*u,phase))*.58;
        return smoothstep(-.024,.006,h) * exp(-max(h,0.)*15.) * (.18+beam) *
          (.56+.44*sin(13.*u+phase+fold*.35));
      }
      void main() {
        vec3 d = normalize(ray);
        vec3 col = mix(vec3(.27,.355,.49),vec3(.034,.078,.174),smoothstep(-.065,.245,d.y));
        col *= 1.-.48*smoothstep(.25,.92,d.y);
        float u = d.x + .16*d.z - .073*d.y;
        float phase = time*.032;
        float glow = curtain(u,d.y,phase) + .37*curtain(u-.21,d.y-.05,phase+2.);
        col += glow * vec3(.063,.219,.161);
        // Stereographic projection keeps the star pattern continuous around the horizon.
        vec2 p = d.xz / max(.4,1.+d.y) * 102. + seed;
        vec2 cell = floor(p);
        float magnitude = hash2(cell);
        vec2 offset = .15+.7*vec2(hash2(cell+7.),hash2(cell+19.));
        float radius = length(fract(p)-offset);
        float aa = clamp(length(fwidth(p))*.52,.028,.14);
        float spark = (1.-smoothstep(.0,aa+.073*pow(magnitude,80.),radius));
        float flicker = .85+.15*sin(time*1.9+magnitude*742.);
        col += vec3(.77,.88,1.)*spark*flicker*smoothstep(.68,1.,magnitude)*smoothstep(-.03,.16,d.y);
        gl_FragColor = vec4(pow(col,vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`,
  })
  const dome = new THREE.Mesh(new THREE.BoxGeometry(),mat)
  dome.frustumCulled = false
  dome.renderOrder = 8
  return dome
}

function fjord(time: THREE.IUniform<number>) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {time}, vertexShader: worldVertex,
    fragmentShader:`
      varying vec3 world;
      uniform float time;
      ${field}
      float lobe(float x, float width) {
        return 1./(1.+x*x/(width*width));
      }
      void main() {
        vec3 v = cameraPosition-world;
        float dist = length(v);
        vec2 p = world.xz * vec2(.39,2.8);
        float wave = grain(p*.36+vec2(time*.12,-time*.22));
        float ripple = grain(p+vec2(0.,time*.42));
        float tiny = grain(p*2.63+vec2(time*.47,0.));
        float chop = .43*wave+.37*ripple+.2*tiny;
        float fresnel = pow(1.-abs(v.y/dist),4.);
        vec3 col = mix(vec3(.021,.065,.127),vec3(.15,.237,.35),fresnel);
        col *= .46+1.05*chop;
        col += vec3(.063,.092,.138)*smoothstep(.64,.83,chop);
        if (world.z>113. && v.z>0.) {
          // Intersect the reflected view ray with planes through the lamp walk,
          // pier ends and tree. Surface ripples break each image into short streaks.
          vec2 ray = v.xy/max(.01,v.z);
          float bend = (wave-.5)*5.+(ripple-.5)*3.2;
          float x = world.x - (world.z-114.)*ray.x + bend;
          float y = (world.z-114.)*ray.y;
          float lantern = lobe(x-12.*round(x/12.),.72)*lobe(y-12.,8.)*step(abs(x),186.);
          float pierX = world.x - (world.z-155.)*ray.x + bend*.55;
          float dx = min(min(abs(pierX+140.),abs(pierX+98.)),abs(pierX+50.));
          dx = min(dx,min(min(abs(pierX-46.),abs(pierX-113.)),abs(pierX-155.)));
          float pier = lobe(dx,1.08)*lobe((world.z-155.)*ray.y-4.,5.)*step(155.,world.z);
          float treeX = world.x - world.z*ray.x + bend*2.;
          float tree = lobe(treeX,5.5)*lobe(world.z*ray.y-54.,24.);
          float glitter = .15+.82*smoothstep(.46,.68,chop)+1.06*smoothstep(.65,.81,chop);
          col += vec3(.99,.613,.248)*(lantern*.73+pier+tree*.68)*glitter;
        }
        col = mix(col,vec3(.24,.33,.455),smoothstep(220.,1030.,dist));
        gl_FragColor = vec4(pow(col,vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`,
  })
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4300,4300).rotateX(-Math.PI/2),mat)
  water.position.y = sea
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
        float t = position.y + time*(.55+.2*size);
        vec3 p = position + vec3(.24*time+.54*sin(t),-(.61+.49*size)*time,.36*cos(t));
        p = mod(p-cameraPosition+120.,240.)-120.;
        float d = length(p);
        alpha = (.33+.46*size)*smoothstep(1.,6.,d)*(1.-smoothstep(18.,105.,d));
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*p,1.);
        gl_PointSize = clamp((31.+45.*size)/max(1.,d),1.1,5.);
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
  const objects = [sky(time,ctx.seed), ranges(ctx.seed), islands(ctx.seed), fjord(time),
    ...forest(ctx.seed,quality), snowfall(time,ctx.seed,quality)]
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
        obj.geometry.dispose()
        obj.material.dispose()
      }
    },
  }
}
