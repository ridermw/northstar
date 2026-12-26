import * as THREE from 'three'
import type { Context, Part } from '../core/types'
import { surface } from '../materials.ts'
import { canal, inletDistance } from '../coast.ts'
import { bellPoint, riverbank } from '../valley/land.ts'
import { cornice, windwardFirs } from '../valley/cornice.ts'
import { docks, elevation, landing, quayEdge, waterside } from '../valley/harbor.ts'
import { fishRow } from '../valley/walk.ts'
import { boughAtlas, snowySpruce } from './boughs.ts'
import { BRIDGE_HALF, bridgeCross, bridgeStation, routeLength, sampleTrack } from '../railway/route.ts'
import { piers } from '../railway/viaduct.ts'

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

// The north-east cove cuts a short beach into the level town.
function shore(x: number, z: number, seed: number) {
  return Math.min(townShore(x,z,seed), mix(0,-12,fade(0,6,inletDistance(x,z))))
}

function townShore(x: number, z: number, seed: number) {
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
  const wander = .15*(noise(x/19,z/17,seed)-.5) + .06*(noise(x/7,z/8,seed)-.5)
  const ridge = Math.max(36*fade(1,.26,left+wander), 25*fade(1,.24,right+wander))
  const edge = Math.min(452-z,z-288,x+132,122-x)
  return Math.max(ridge,drift(x,z,seed),cornice(x,z)+12)*fade(0,10,edge)-12
}

// Wind slab breaks into short scarps that face the valley.
function crust(x: number, z: number, seed: number) {
  const along = .8*x-.6*z+7*noise(x/11,z/11,seed+63)
  const step = along/6.5-Math.floor(along/6.5)
  const broken = fade(.38,.62,noise(x/6,z/6,seed+64))
  return broken*(1.5*step-1.5*fade(.86,1,step)) + .7*(noise(x/1.7,z/1.7,seed+65)-.5)
}

// Storm-snapped firs at the foot of the near pair: x, z, height and spread.
const snags = [[56.5,359,8.5,1.15],[60.5,357.5,6.2,1.3],[58.5,362.5,5.2,1.35],[64.5,354.5,7.4,1.1],[53.5,362,7,1.2],[67.5,358,4.6,1.4]]

// Young firs break up the snow under the camera: x, z and height. The first
// group fills the foot of the opening frame, the rest the tall phone framing.
const saplings = [
  [54.2,363.4,8],[56.4,361.2,6],[59,360.8,9],[61.6,358.2,6.5],[63.4,359.6,5],[66.2,356.2,8.5],[69,354.6,6],[57.6,364.6,5],
  [59,366,9],[63,363.5,11],[62.5,368,8],[66.5,366,10],[66,371,8],[70,362,10],[70.5,367.5,11],[70,373,8],[74,364.5,9],[74.5,370,10],
  [74,375,7],[78,361.5,9],[78.5,367,11],[78.5,372.5,8],[82.5,364,10],[82.5,369.5,9],[73.5,358.5,8],[86.5,367,8],[60.5,372.5,7],[56.5,369.5,7],
  [80,357.5,9],[83.5,359.5,11],[87,360.5,9],[86.5,356,8],[90,364,8],[81.5,354,7],
]

const youngTrees = [...snags,...saplings]

// Rocky spurs below the opening camera carry the two near firs. Gullies split
// them on the way down to the first arch, so no single drift spans the shot.
function drift(x: number, z: number, seed: number) {
  const along = (x-50)*.87-(z-375)*.49, across = (x-50)*.49+(z-375)*.87
  const reach = Math.hypot(along/(along<0 ? 44 : 62),across/(across<0 ? 40 : 46))
  if (reach>=1) return 0
  const wander = 9*(noise(x/13,z/13,seed+66)-.5)
  const gully = Math.abs(((across+wander+.22*along)/15+40)%1-.5)*2
  const cut = fade(.42,.06,gully)*(5+9*fade(-14,24,along))
  const ledge = 5*(facet(x/9,z/9,seed+67)-.5)+3.2*(facet(x/3.7,z/3.7,seed+68)-.5)
  const pillows = 3*(noise(x/5,z/5,seed+61)-.5)+crust(x,z,seed)
  // Snow banks up around each trunk in low, uneven steps.
  let heap = 0
  if(x>49 && x<95 && z>350 && z<380)for (const [sx,sz] of youngTrees) {
    const d2 = (x-sx)**2+((z-sz)*1.25)**2
    if (d2<16) heap = Math.max(heap,2.6*fade(4,.5,Math.sqrt(d2)))
  }
  // Rock steps carry on down the slope that only the tall framing sees.
  heap += 7*(facet(x/4.3,z/4.3,seed+71)-.4)*fade(6,18,along)
  heap += 4.5*(facet(x/3.1,z/3.1,seed+70)-.3)*fade(17,6,Math.hypot((x-61)*.8,(z-359)*1.2))
  return fade(1,.36,reach)*(63-.42*Math.max(0,along)+ledge+pillows-cut+heap)
}

// Compass bearing from the tree in degrees, distance, summit height, ridge
// heading, ridge length and steepness. Each massif is a chain of flat-sided
// horns stepping down its ridge, so near and far ranges slide past each other.
const massifs = [
  // The western wall leans down towards town behind a dark, nearer shoulder.
  [-62,1210,206,96,300,.8],[-45,1240,186,84,430,.78],[-37,860,62,64,330,.3],[-58,810,74,40,220,.34],
  // Broken summits either side of the glacier at the head of the fjord.
  [-29,1500,190,118,290,.72],[-20.5,1330,116,74,150,.66],[-18,1660,170,300,200,.76],
  [-4,1510,112,62,170,.66],[5,1690,176,112,260,.66],[14,1500,128,128,180,.72],
  [24,1640,224,62,250,.7],[33,1450,158,118,250,.64],[43,1600,214,62,320,.68],
  [58,1130,146,20,280,.56],[71,1420,204,150,350,.62],
  // The remaining walls close the basin behind the ridge and the station.
  [88,1090,158,190,300,.55],[106,1370,199,30,350,.6],[127,1120,150,215,310,.55],[149,1400,188,70,340,.6],
  [171,1190,150,265,320,.55],[194,1430,194,110,330,.6],[216,1130,156,300,310,.55],[239,1390,201,160,350,.6],
  [259,1090,162,340,300,.55],[278,1340,198,200,340,.6],[-75,1060,150,20,260,.55],
]

// Broken crests join the massifs. Each entry is a bearing in degrees and a
// height; the line between two entries is one straight, tilted ridge.
type Crest = {r:number;sway:number;front:number;back:number;line:number[][]}
const crests: Crest[] = [
  // Bare foothills form a dark shelf along the head of the fjord.
  {r:1235,sway:52,front:.34,back:.5,line:[[-90,70],[-66,88],[-52,60],[-43,70],[-36,34],[-30,52],[-24,40],[-19,12],[-14,26],
    [-9,34],[-4,8],[2,22],[6,30],[10,8],[16,18],[20,42],[25,36],[29,12],[35,40],[40,64],[46,34],[60,84],[75,66],[90,82]]},
  // The main wall runs behind it, unbroken from the western massif to the east.
  {r:1600,sway:74,front:.5,back:.6,line:[[-90,150],[-70,120],[-57,148],[-48,108],[-39,139],[-34,84],[-27,124],[-23,74],
    [-18,118],[-13,72],[-10,66],[-7,82],[-3,84],[1,60],[7,120],[11,88],[17,74],[20,96],[26,150],[31,92],[38,112],[45,155],[56,112],[70,150],[90,130]]},
]
// Long spurs run down from the wall towards the fjord and cross in front of
// each other: bearing, distance and height at the top, then at the foot, slope.
const spurs = [
  [-38,1500,132,-29,1290,84,.62],[-26,1480,112,-33,1240,70,.6],[-16,1540,104,-22,1300,72,.6],
  [-9,1500,84,-2,1280,58,.6],[6,1560,108,-1,1310,60,.6],[9,1550,102,14,1300,44,.46],
  [24,1590,150,17,1330,46,.44],[27,1540,138,33,1270,80,.6],[42,1540,128,36,1300,84,.6],[47,1500,146,53,1240,84,.6],
].map(([b0,r0,h0,b1,r1,h1,slope]) => {
  const x = r0*Math.sin(b0*tau/360), z = -r0*Math.cos(b0*tau/360)
  return {x,z,dx:r1*Math.sin(b1*tau/360)-x,dz:-r1*Math.cos(b1*tau/360)-z,h0,h1,slope}
})

function crest(bearing: number, line: number[][]) {
  let i = 1
  while (i<line.length-1 && line[i][0]<bearing) i++
  const [a,low] = line[i-1], [b,high] = line[i]
  const height = mix(low,high,Math.min(1,Math.max(0,(bearing-a)/(b-a))))
  // Lower the saddles more than the crests.
  return height*mix(.66,1,fade(60,150,height))
}

type Horn = {x:number;z:number;top:number;reach:number;faces:number[][]}
const horns: Horn[] = massifs.flatMap(([bearing,r,height,heading,length,steep],m) => {
  const rnd = randomStream(m*7919+41), chain: Horn[] = []
  const x0 = r*Math.sin(bearing*tau/360), z0 = -r*Math.cos(bearing*tau/360)
  const a = heading*tau/360, dx = Math.sin(a), dz = -Math.cos(a)
  function horn(x: number, z: number, top: number, slope: number) {
    const turn = tau*rnd(), n = 5+Math.floor(rnd()*2)
    const faces = Array.from({length:n},(_,i) => {
      const angle = turn+tau*(i+.55*(rnd()-.5))/n, grade = slope*(.68+.75*rnd())
      return [Math.cos(angle)*grade,Math.sin(angle)*grade]
    })
    // Faces meet at up to 95 degrees, so the lowest corner is a little further out.
    chain.push({x,z,top,reach:(top+12)/(slope*.68*.62),faces})
  }
  horn(x0,z0,height,steep)
  const count = Math.round(length/72)
  for (let i=1; i<=count; i++) {
    const u = i/count, along = length*(u+.22*(rnd()-.5)/count), across = (i%2 ? 1 : -1)*(12+44*rnd())
    const top = height*(1-.6*u**.8)*(.84+.24*rnd())
    horn(x0+dx*along-dz*across,z0+dz*along+dx*across,top,steep*(.85+.4*rnd()))
  }
  // A short back ridge and one buttress keep the summit from standing alone.
  horn(x0-dx*70-dz*18,z0-dz*70+dx*18,height*(.66+.14*rnd()),steep)
  horn(x0+dz*82*(rnd()<.5 ? 1 : -1),z0-dx*82*(rnd()<.5 ? 1 : -1),height*(.52+.16*rnd()),steep)
  return chain
})

// Hashed heights on a triangle grid. Unlike value noise this leaves flat
// planes and hard creases, which read as broken rock at a distance.
function facet(x: number, z: number, seed: number) {
  const skew = (x+z)*.366, i = Math.floor(x+skew), j = Math.floor(z+skew)
  const u = x+skew-i, v = z+skew-j
  const a = hash(i,j,seed), c = hash(i+1,j+1,seed)
  return u>v ? a+(hash(i+1,j,seed)-a)*(u-v)+(c-a)*v : a+(hash(i,j+1,seed)-a)*(v-u)+(c-a)*u
}

// One wooded headland closes the far water on the right: x, z, half length, half width and height.
const headland = [[132,-702,24,13,3],[172,-712,40,20,8],[218,-728,54,30,26],[276,-748,66,42,46],[350,-772,84,52,64],[446,-772,84,60,54],[-46,-838,34,13,5],[-8,-846,24,10,3]]
function skerry(x: number, z: number, seed: number) {
  if (x< -100 || x>560 || z<-860 || z>-630) return -12
  let top = -12
  for (const [cx,cz,long,wide,high] of headland) {
    const reach = Math.hypot((x-cx)/long,(z-cz)/wide)+.34*(noise(x/21,z/21,seed+81)-.5)
    if (reach<1.25) top = Math.max(top,mix(high,-12,smooth(Math.max(0,reach/1.25)**1.15)))
  }
  return top>-11 ? top+7*(facet(x/15,z/15,seed+82)-.5)*fade(-7,12,top) : top
}

function mountains(x: number, z: number, seed: number) {
  return Math.max(skerry(x,z,seed),alps(x,z,seed))
}

function alps(x: number, z: number, seed: number) {
  const r = Math.hypot(x,z)
  if (r < 435) return -12
  const nx = x/r, nz = z/r
  const warp = noise(x/235,z/235,seed)-.5
  const radial = r + warp*91 + (noise(x/76,z/76,seed)-.5)*16
  const channel = fade(0, 165, z)*fade(545, 340, z)
  // An arm of the fjord runs north-east behind town, up to the glacier snouts.
  const arm = fade(-.5,-.34,nx+.09*(noise(x/85,z/85,seed+84)-.5))*fade(.8,.62,nx)*fade(.05,-.25,nz)
  const rise = fade(mix(459,985,arm), mix(680,1120,arm), radial)*mix(1, fade(665, 825, r), channel)
  if (!rise) return -12

  // Wooded foothills lap over each other, then glaciers climb between the horns.
  const knoll = noise(x/150+3,z/118,seed+7)
  const hills = 9 + 46*knoll*knoll + 15*Math.abs(nx) + 17*(facet(x/58,z/58,seed+8)-.3) + 7*(facet(x/23,z/23,seed+10)-.5)
  const tongue = .5+.5*Math.sin(Math.atan2(nx,-nz)*13+1.1)
  const ice = 3 + 36*fade(900,1720,r)*(.45+.55*tongue) + 9*noise(x/190,z/150,seed+9)
  let height = mix(hills,ice,fade(780,1020,r))

  // Fold the approach to each face, so ridgelines zigzag and gullies branch.
  const px = x + 46*(facet(x/97,z/97,seed+21)-.5) + 17*(facet(x/37,z/37,seed+22)-.5)
  const pz = z + 46*(facet(x/97,z/97,seed+23)-.5) + 17*(facet(x/37,z/37,seed+24)-.5)
  let rock = -99
  for (const horn of horns) {
    const dx = px-horn.x, dz = pz-horn.z
    if (Math.abs(dx)>horn.reach || Math.abs(dz)>horn.reach) continue
    let drop = 0
    for (const face of horn.faces) drop = Math.max(drop,dx*face[0]+dz*face[1])
    // Headwalls steepen towards the summit and ease into a snow apron.
    rock = Math.max(rock,horn.top-drop-26*(1-Math.exp(-drop/21)))
  }
  if (nz<.1 && r>900) {
    const bearing = Math.atan2(px,-pz)*360/tau, distance = Math.hypot(px,pz)
    for (const {r:middle,sway,front,back,line} of crests) {
      const offset = distance-middle-sway*Math.sin(bearing*.21+middle)
      // Ice has rounded the crest, so each side eases away from it.
      const eased = Math.hypot(offset,34)-34, drop = offset<0 ? front*eased : back*eased
      rock = Math.max(rock,mix(-99,crest(bearing,line)-drop,fade(.1,-.1,nz)))
    }
  }
  if (nz<-.35 && r>1000) for (const {x:sx,z:sz,dx,dz,h0,h1,slope} of spurs) {
    const t = Math.min(1,Math.max(0,((px-sx)*dx+(pz-sz)*dz)/(dx*dx+dz*dz)))
    rock = Math.max(rock,mix(h0,h1,t**.8)-slope*Math.hypot(px-sx-dx*t,pz-sz-dz*t))
  }
  if (rock>height-12) {
    const chipped = 13*(facet(x/64,z/64,seed+31)-.5) + 13*(noise(x/47,z/47,seed+33)-.5) + 8*(facet(x/27,z/27,seed+32)-.5)
    rock += chipped*fade(0,45,rock-height)
    height = Math.max(height,rock)
  }
  return mix(-12,height,rise)
}

/** Surface elevation in metres, including the fjord. The town centre is Y=0. */
export function heightAt(x: number, z: number, seed = 1225) {
  let y = sea
  if (Math.abs(x)<222 && Math.abs(z+5)<152) y = Math.max(y, shore(x,z,seed))
  if (z>165 && z<340) y = Math.max(y, bank(x,z,seed))
  return Math.max(y, overlook(x,z,seed), promontory(x,z,seed), mountains(x,z,seed))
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
  function grid(xs: number[], zs: number[], elevation: typeof shore, omit?: (x: number, z: number) => boolean) {
    for (let j=0; j<zs.length; j++) for (let i=0; i<xs.length; i++) {
      const x = xs[i], z = zs[j]
      const y = elevation(x,z,seed)
      if (i+1<xs.length && j+1<zs.length && !omit?.(x,z)) tile(indices, xyz.length/3, xs.length)
      xyz.push(x,y,z)
      const patch = noise(x/8,z/8,seed)
      color.set(elevation===shore ? 0xdce7fa : 0xb8c8dc)
      color.multiplyScalar(.72 + .25*patch + .12*noise(x/2,z/2,seed))
      if (elevation===shore && Math.abs(x)<56 && Math.abs(z)<56) color.multiplyScalar(packedSnow(x,z,seed))
      const ledge = 3.7*patch + 1.8*noise(x/2.4,z/2.4,seed)
      color.lerp(rock,fade(-.1,-2.3,y+ledge))
      color.multiplyScalar(.52 + .48*fade(sea,0,y))
      // Hollows between the near drifts keep the blue of the unlit valley.
      if (elevation===overlook) {
        const wall = Math.hypot(overlook(x+.8,z,seed)-y,overlook(x,z+.8,seed)-y)/.8
        const near = fade(8,24,y), scuffed = noise(x/2.1,z/2.1,seed+69)
        color.lerp(rock,near*.86*fade(.95,1.6,wall+.7*(scuffed-.5)))
        color.multiplyScalar(1-near*(-.12+.36*fade(.6,.2,noise(x/4.3,z/4.3,seed+62))))
      }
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
  const merge = (a: number[], b: number[]) => [...new Set([...a,...b])].sort((m,n)=>m-n)
  // Cut the cove's corner out of the coarse town grid and mesh it separately.
  // The patch keeps every coarse sample along the join, so no seam can open.
  const west = 65, south = 15
  const townX = townAxis(190,0,[-187,-186,west,186,187,...axis(-13,5,.5)])
  const townZ = townAxis(120,-5,[south,...axis(24,31,.1)])
  grid(townX,townZ,shore,(x,z)=>(x>=west && z<south) || (x>=0 && x<60 && z>=54))
  grid(merge(townX.filter(x=>x>=west),axis(west,190,2.5)),merge(townZ.filter(z=>z<=south),axis(-125,south,2.5)),shore)
  grid(merge(townX.filter(x=>x>=0 && x<=60),axis(0,60,1.5)),merge(townZ.filter(z=>z>=54),axis(54,114,1.5)),shore)
  const zs = axis(165,340,2.5)
  grid(axis(-510,-65,2.5),zs,bank)
  grid(axis(125,555,2.5),zs,bank)
  // Extra rows and columns resolve the wind-packed lumps on the near cornice.
  grid(merge(axis(-132,122,2),axis(8,106,1)),merge(axis(288,452,2),axis(328,402,1)),overlook)

  // Ice-polished outcrops break the waterline, especially under the bridge.
  // Use the same draw as the snowfield, but split their normals at the cap.
  const rnd = randomStream(seed+130)
  const groundCount = xyz.length
  for (let v=0; v<groundCount; v+=3) {
    const x = xyz[v], y = xyz[v+1], z = xyz[v+2]
    if (y<sea-1.8 || y>sea+1.7 || (z<164 && z>110 && Math.abs(x)<190) || (x>0&&x<60&&z>54&&z<=110)) continue
    if (rnd()>.26 || Math.abs(z-280-.24*x)<5) continue
    if (railDistance(x,z)<6) {
      // Spend this outcrop's draws so that the others stay where they were.
      for (let i=0; i<38; i++) rnd()
      continue
    }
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
  // The same powder breaks up the moonlight on the near drifts.
  const crystals = surface('powder')
  if (crystals) {
    material.normalMap = crystals.normal
    material.normalScale.setScalar(.85)
  } else {
    material.bumpMap = material.map
    material.bumpScale = 1.1
  }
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
        vec3 n = normalize(mix(slope,face,.45-.2*alpine));
        // Cut couloirs and buttresses finer than the mesh. The relief is fixed
        // to the rock, and fades out before it can shimmer in the distance.
        vec2 q = world.xz*.021 + world.y*vec2(.012,-.017);
        float warp = grain(q*.6);
        float buttress = 1.-abs(2.*grain(q+warp*1.7)-1.);
        float couloir = 1.-abs(2.*grain(q*2.7+warp*2.3)-1.);
        float upper = smoothstep(-4.,46.,world.y);
        float relief = (6.5*buttress+3.*couloir)*alpine*upper;
        vec3 dx = dFdx(world), dy = dFdy(world);
        vec3 rx = cross(dy,face), ry = cross(face,dx);
        float area = dot(dx,rx);
        vec3 bump = (dFdx(relief)*rx+dFdy(relief)*ry)*sign(area)/max(abs(area),.0001);
        n = normalize(n-bump*min(1.,.8/max(length(bump),.0001)));
        // Drift along the fall line. Rock ribs cut through the snow on steep
        // faces, while the broad, gently sloping glacial shelves stay white.
        vec2 p = world.xz + world.y*vec2(.29,-.44);
        float drift = grain(p*.016);
        float vein = grain(vec2(p.x*.093+p.y*.034,p.y*.037) + drift*3.);
        float grit = grain(p*.34+world.y*.13);
        float cover = mix(n.y,slope.y,.45) - .16*(1.-buttress)*upper + .1*(1.-upper) + .2*(drift-.5) + .24*(vein-.5) + .13*(grit-.5);
        float crown = smoothstep(55.,150.,world.y+23.*(drift-.5));
        float snow = smoothstep(.7,.9,cover + .2*alpine + .08*crown);
        float light = smoothstep(.16,.9,dot(n,normalize(vec3(-.9,.5,.16))))*(1.-.81*shadow);
        // Broken cloud lets the moon reach a few massifs and leaves the rest blue.
        float moon = smoothstep(.34,.68,grain(world.xz*.0047+vec2(3.7,1.2)));
        light *= mix(1.,mix(.5,1.16,moon),alpine);
        vec3 stone = mix(vec3(.088,.125,.195),vec3(.175,.232,.325),light);
        vec3 frost = mix(vec3(.225,.3,.425),vec3(.6,.69,.825),light);
        frost += vec3(.085,.098,.115)*crown*(.1+.9*light);
        float ice = smoothstep(.64,.87,vein*.54+grit*.46)*light*crown;
        frost *= .7+.3*smoothstep(15.,105.,world.y);
        vec3 col = mix(stone,frost+ice*vec3(.10,.14,.18),snow) * mix(1.,.72+.28*smoothstep(.12,.6,buttress),upper) * (.823+.24*grit+.14*vein-.19*shadow);
        float mist = 1.-smoothstep(4.,62.,world.y+(drift-.5)*30.);
        // Nearer shoulders fall into shade. Each range behind them is paler.
        // The apron behind the open water takes the deepest shade.
        float east = smoothstep(-420.,60.,world.x);
        col *= mix(.76,1.,smoothstep(780.,1180.,r+130.*(drift-.5))) * mix(mix(.86,.72,east),1.,smoothstep(1230.,1470.,r));
        float behind = smoothstep(1180.,1460.,r);
        // Three planes of air: shoulders, the main wall, then the pale back range.
        float away = length(world-cameraPosition);
        float haze = .03 + .1*alpine + .22*smoothstep(1480.,1740.,away) + .22*smoothstep(1880.,2160.,away);
        haze += mist*(.4+drift)*alpine*mix(.12,.24,behind);
        // Thin fog lies along the far shore, so the waterline has no hard edge.
        float bank = (1.-smoothstep(-8.,14.+22.*drift,world.y))*smoothstep(860.,1010.,r)*(1.-smoothstep(-300.,0.,world.z));
        col = mix(col,vec3(.235,.315,.445),haze);
        // Moonlit vapour gathers in pools along the shore and leaves dark points between.
        col = mix(col,mix(vec3(.19,.26,.37),vec3(.31,.405,.535),smoothstep(.35,.7,grain(world.xz*.011+9.))),.8*bank);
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

// Plan distance to the nearest rail, exact to a few centimetres up to 26 m.
const railCell = 26
const rails = new Map<string, THREE.Vector3[]>()
for (let s=0; s<routeLength; s+=1.5) {
  const p = sampleTrack(s).position
  const key = `${Math.floor(p.x/railCell)},${Math.floor(p.z/railCell)}`
  rails.set(key,[...(rails.get(key) ?? []),p])
}
export function railDistance(x: number, z: number) {
  const i = Math.floor(x/railCell), j = Math.floor(z/railCell)
  let nearest = railCell
  for (let a=i-1; a<=i+1; a++) for (let b=j-1; b<=j+1; b++)
    for (const p of rails.get(`${a},${b}`) ?? []) nearest = Math.min(nearest,Math.hypot(x-p.x,z-p.z))
  return nearest
}

// Loaded firs on the slope under the camera: x, z, summit and spread. Their
// limbs overlap along the lower left and stop well short of the bridge landing.
const crowns = [[66.2,384,68.2,1.35],[69.6,380.2,66,1.3],[73.4,378.2,63.6,1.25],[65.4,376.6,65.4,1.05],
  [70.4,373.4,60.6,1.05],[75.4,372.6,57.2,.95],[66.6,369.4,59.6,.85],[60.6,375,65.8,.95]]

const bankFirs = [[69.4,363.2,5.4],[72.4,364.4,3.6],[75,363.6,5],[78,364.6,3.4],[66.4,365.4,3.2],[73.6,369.4,3],[69,369.6,3.8],[79.6,368.4,4.2]]

function forest(seed: number, quality: Quality) {
  const rnd = randomStream(seed+13)
  const trees = [0,1,2,3,4,5,6,7].map(() => [] as THREE.Matrix4[])
  const tree = new THREE.Object3D()
  function plant(x: number, y: number, z: number, h: number, detail: number) {
    const width = h*(.71+.48*rnd())
    tree.position.set(x,y-.16,z)
    tree.scale.set(width,h,width)
    tree.rotation.set(rnd()*.07-.035,tau*rnd(),rnd()*.07-.035)
    // Consume the same random draws before pruning so the framing firs and
    // all trees outside the railway cut retain their transforms.
    const clear = Math.abs(x)>160 ? 10 : 6
    if (railDistance(x,z)<Math.max(clear,3.4+.3*width)) return
    tree.updateMatrix()
    trees[detail].push(tree.matrix.clone())
  }
  for (let x=-413; x<414; x+=5) for (let z=167; z<339; z+=5) {
    const px = x+3.9*rnd(), pz = z+3.9*rnd()
    const y = bank(px,pz,seed)
    // The straight survey line only holds the random draws in step.
    const distance = railDistance(px,pz)
    if (y<-.4 || Math.abs(pz-280-.24*px)<6 || y<mountains(px,pz,seed)) continue
    const density = (.26+noise(px/36,pz/33,seed))*(px<0 ? .82 : .34)
    if (rnd()>density) continue
    const h = Math.min(4+12*rnd()**1.3, (distance<25 ? 22 : 27)-y)
    const detail = px>-143 && px<0 && pz<288 ? 2 : Math.abs(px)<260 ? 1 : 0
    plant(px,y,pz,h,detail)
  }
  for (let i=0; i<26000; i++) {
    const angle = rnd()*tau, r = 474+226*rnd()
    const x = r*Math.cos(angle), z = r*Math.sin(angle)
    const y = mountains(x,z,seed)
    if (y<1 || y>110 || y<bank(x,z,seed) || Math.abs(z-280-.24*x)<12) continue
    // Stands thin to bare snow between the knolls and stop at the first cliffs.
    if (rnd()>1.5*fade(.4,.68,noise(x/83,z/71,seed+44))-.006*y) continue
    plant(x,y,z,7+13*rnd(),0)
  }
  // A separate stream leaves every other tree where it was.
  const wood = randomStream(seed+83)
  for (let i=0; i<4200; i++) {
    const far = i>=1800, angle = mix(-.52,.72,wood()), r = 985+215*wood()**1.4
    const x = far ? r*Math.sin(angle) : 120+440*wood(), z = far ? -r*Math.cos(angle) : -850+200*wood()
    const y = mountains(x,z,seed), h = (far ? 9 : 7)+11*wood(), turn = tau*wood()
    // Stands gather in the hollows and leave snow on the open knolls.
    if (y<(far ? -3 : 1) || y>64 || wood()>2.6*noise(x/46,z/40,seed+85)-.55) continue
    tree.position.set(x,y-.5,z)
    tree.scale.set(.85*h,h,.85*h)
    tree.rotation.set(0,turn,0)
    tree.updateMatrix()
    trees[0].push(tree.matrix.clone())
  }
  for (let i=0; i<90; i++) {
    const x = 164+70*wood(), z = -212+36*wood(), y = promontory(x,z,seed), h = 6+8*wood(), turn = tau*wood()
    if (y<-1 || z> -194 || railDistance(x,z)<14) continue
    tree.position.set(x,y-.4,z)
    tree.scale.set(.8*h,h,.8*h)
    tree.rotation.set(0,turn,0)
    tree.updateMatrix()
    trees[1].push(tree.matrix.clone())
  }
  // Trunk positions, crown elevations and spread. The first two stand close to
  // the opening camera, clear of the path it takes back over the ridge.
  const framing = [[66,383,87,.68,.03],[61.2,373.7,78,.43,.02],[-9,316,52,1,0],[99,321,30,.6,0]]
  const lean = new THREE.Vector3(), upright = new THREE.Vector3(0,1,0), twist = new THREE.Quaternion()
  for (const [i,[x,z,top,spread,tilt]] of framing.entries()) {
    const y = Math.max(overlook(x,z,seed),riverbank(x,z)), h = top-y
    tree.position.set(x,y-.16,z)
    tree.scale.set(h*spread,h,h*spread)
    // Both near trunks lean a few degrees out over the valley.
    lean.set(.68*tilt,1,-.73*tilt).normalize()
    tree.quaternion.setFromUnitVectors(upright,lean).multiply(twist.setFromAxisAngle(upright,1.9*i+.4))
    tree.updateMatrix()
    // Only the first two stand close enough to need the finer snow.
    trees[i<2 ? 3 : 4].push(tree.matrix.clone())
  }
  for (const [i,[x,z,top,spread]] of crowns.entries()) {
    const y = overlook(x,z,seed)-1, h = top-y
    tree.position.set(x,y,z)
    tree.scale.set(h*spread,h,h*spread)
    tree.rotation.set(.06*Math.sin(i*2.1),i*1.3+.5,.06*Math.cos(i*1.7))
    tree.updateMatrix()
    trees[6].push(tree.matrix.clone())
  }
  for(const [i,[x,z,top]] of windwardFirs.entries()) {
    const y=overlook(x,z,seed)-.65, h=top-y
    tree.position.set(x,y,z)
    tree.scale.set(1.51*h,h,1.51*h)
    tree.rotation.set(.03*Math.sin(i*2.7),i*1.37,.022*Math.cos(i))
    tree.updateMatrix()
    trees[7].push(tree.matrix.clone())
  }
  // Young firs root in the drifts and break their outline.
  for (const [i,[x,z,h]] of bankFirs.entries()) {
    tree.position.set(x,overlook(x,z,seed)-.5,z)
    tree.scale.set(.95*h,h,.95*h)
    tree.rotation.set(.05*Math.sin(i*2.7),i*1.9,.05*Math.cos(i*3.1))
    tree.updateMatrix()
    trees[2].push(tree.matrix.clone())
  }
  for (const [i,[x,z,h,spread]] of snags.entries()) {
    // The model is snapped at .62 of its full height.
    const full = h/.62
    tree.position.set(x,overlook(x,z,seed)-1.1,z)
    tree.scale.set(full*spread,full,full*spread)
    tree.rotation.set(.11*Math.sin(i*2.3),i*1.7,.13*Math.cos(i*1.9))
    tree.updateMatrix()
    trees[5].push(tree.matrix.clone())
  }
  for (let x=-100; x<92; x+=7) for (let z=305; z<435; z+=7) {
    const px = x+4*rnd(), pz = z+4*rnd(), y = overlook(px,pz,seed)
    if (y<0 || px> -24 && px<25 || rnd()>.71 || drift(px,pz,seed)>6 || y>=27) continue
    if (framing.some(([fx,fz])=>Math.hypot(fx-px,fz-pz)<8)) continue
    const ceiling = px< -44 ? 47 : px<0 ? 35 : 27
    plant(px,y,pz,Math.min(ceiling-y,6+15*rnd()),2)
  }
  for (const [x,z,h] of saplings) plant(x,drift(x,z,seed)-12.4,z,h,2)
  return trees.map((matrices,detail) => {
    const mat = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
    if (detail>=3) {
      mat.map = mat.bumpMap = boughAtlas(randomStream(seed+274))
      mat.bumpScale = 1.4
      mat.alphaTest = .35
    }
    const low = quality==='low'
    const mesh = new THREE.InstancedMesh(detail>=3 ? snowySpruce(randomStream(seed+3),detail===3 && !low,detail===5 ? .62 : 1,detail===5 || detail===7,detail===3 || detail===6) :
      fir(low && detail===2 ? 1 : detail,seed+detail),mat,matrices.length)
    mesh.name = ['Alpine forest','Shore firs','Ridge firs','Framing firs','Viaduct firs','Broken firs','Foreground crowns','Windward firs'][detail]
    let count = 0
    matrices.forEach((matrix,i) => {
      if (low && detail<3 && i%2) return
      mesh.setMatrixAt(count,matrix)
      mesh.setColorAt(count++,new THREE.Color().setScalar(detail===3 || detail>=6 ? 1 : .55+.45*hash(detail,i,seed)))
    })
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    return mesh
  })
}

// A small promontory stands out into the open water behind the harbour, well
// inside the curve of the northern line.
function promontory(x: number, z: number, seed: number) {
  if (x<134 || x>240 || z< -224 || z> -164) return -12
  const reach = Math.hypot((x-194)/(x<194 ? 43 : 38),(z+192+.12*(x-194))/(17+.09*(x-166)))+.3*(noise(x/11,z/11,seed+86)-.5)
  return mix(-12,1.5+7*fade(166,216,x)+3*noise(x/9,z/9,seed+87),fade(1.08,.42,reach))
}

// A harbour light and a few cottages mark its tip. One draw with baked colour.
function harbourLight(seed: number) {
  const parts: number[] = [], colors: number[] = [], indices: number[] = []
  const tint = new THREE.Color()
  function add(g: THREE.BufferGeometry, x: number, y: number, z: number, color: number, gain = 1) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), start = parts.length/3
    tint.set(color)
    for (let i=0; i<p.count; i++) {
      const lit = gain*(gain>1 ? 1 : .55+.45*Math.max(0,-.8*n.getX(i)+.6*n.getY(i)))
      parts.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z)
      colors.push(tint.r*lit,tint.g*lit,tint.b*lit)
    }
    for (let i=0; i<g.index!.count; i++) indices.push(start+g.index!.getX(i))
    g.dispose()
  }
  // Snowy ground, darker where rock meets the tide.
  const start = 0, across = 41
  for (let j=0; j<=22; j++) for (let i=0; i<across; i++) {
    const x = 134+2.6*i, z = -222+2.6*j, y = promontory(x,z,seed)
    const slope = promontory(x+1.5,z,seed)-promontory(x-1.5,z,seed)
    const snow = fade(-6.5,-3,y+3*(noise(x/3,z/3,seed+88)-.5)), light = .5+.4*Math.max(-.6,Math.min(1,slope/3))+.2*(noise(x/5,z/5,seed+89)-.5)
    parts.push(x,y,z)
    tint.setRGB(mix(.012,.068,snow)*light*1.5,mix(.018,.097,snow)*light*1.5,mix(.03,.16,snow)*light*1.5)
    colors.push(tint.r,tint.g,tint.b)
    if (i<across-1 && j<22) tile(indices,start+j*across+i,across)
  }
  const x = 160, z = -194, y = promontory(x,z,seed)-.5
  add(new THREE.CylinderGeometry(1.5,2.5,15,10),x,y+7.5,z,0x9fb0c8)
  add(new THREE.CylinderGeometry(2.4,2.4,.6,10),x,y+15.3,z,0x2b3a52)
  add(new THREE.CylinderGeometry(1.35,1.35,2.5,8),x,y+16.8,z,0xffc36b,3.4)
  add(new THREE.ConeGeometry(2.1,2,8),x,y+19,z,0x2b3a52)
  for (const [cx,cz,turn] of [[168,-189,.3],[178,-187,-.25],[187,-193,.15],[196,-186,-.1],[206,-191,.35],[217,-187,0]]) {
    const cy = promontory(cx,cz,seed)-.6
    add(new THREE.BoxGeometry(6.4,4.4,4.8).rotateY(turn),cx,cy+2.2,cz,0x27303f)
    add(new THREE.ConeGeometry(5,3.6,4).rotateY(turn+tau/8),cx,cy+6.1,cz,0x5f7291)
    for (const side of [-1.7,1.5]) add(new THREE.BoxGeometry(1.2,1.5,.3).translate(side,2.4,2.5).rotateY(turn),cx,cy,cz,0xffa950,1.9)
  }
  const mesh = new THREE.Mesh(geometry(parts,colors,indices),new THREE.MeshBasicMaterial({vertexColors:true,fog:false}))
  mesh.name = 'Harbour light'
  return mesh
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
      void main() {
        vec3 d = normalize(ray);
        vec3 col = mix(vec3(.235,.305,.42),vec3(.048,.09,.18),smoothstep(-.076,.27,d.y));
        col *= 1.-.54*smoothstep(.24,.95,d.y);
        if (d.y < .49) {
          // Every oscillation closes on the 90 s shot, including the noise
          // coordinates. The six-minute train view sees four complete cycles.
          float phase = time*.06981317;
          vec2 drift = vec2(sin(phase),cos(phase));
          float az = atan(d.x,-d.z);
          float veil = grain(vec2(5.*az+2.,26.*d.y)+.18*drift);
          col += (1.-smoothstep(.17,.49,d.y))*(veil-.5)*vec3(.03,.036,.046);
          // Hanging sheets with open sky between them. Each has a centre bearing,
          // half width, hem height and climb; the brightest stands right of the star.
          vec3 silk = vec3(0.);
          for (int i=0; i<5; i++) {
            vec4 s = i==0 ? vec4(.1,.17,.034,.17) : i==1 ? vec4(-.2,.075,.05,-.28)
              : i==2 ? vec4(-.52,.13,.088,.12) : i==3 ? vec4(.62,.24,.07,-.08) : vec4(-1.1,.2,.1,.1);
            float k = float(i);
            // Folds travel along the sheet and lean its rays as they pass.
            float x = az-s.x-.035*sin(phase+k*2.1)-.3*(d.y-s.z);
            float wave = x*(27.-2.*k)+k*2.4+.8*drift.x;
            float bend = sin(wave)+.35*sin(2.3*wave+1.3*drift.y);
            float hem = s.z+s.w*x*smoothstep(-.3,.3,x+.12)+.008*bend+.005*sin(phase*2.+k);
            float h = d.y-hem;
            float sheet = smoothstep(-.007,.009,h)*(.6*exp(-max(h,0.)*34.)+.4*exp(-max(h,0.)*11.));
            float ray = .5*grain(vec2(x*150.+5.*bend,3.1*k+.6*drift.y))+.5*grain(vec2(x*48.+2.*bend,k*5.+drift.x));
            float crease = .5+.75*pow(.5+.5*cos(wave),3.);
            float ends = 1.-smoothstep(.35,1.,abs(x)/s.y);
            float glow = sheet*ends*crease*(.5+.8*ray*ray)*(i==0 ? 1.25 : i==1 ? .72 : .5);
            silk += glow*mix(vec3(.085,.4,.265),vec3(.075,.2,.26),smoothstep(0.,.1,h));
          }
          col += silk*(1.-smoothstep(.2,.49,d.y));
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
        float flicker = .9+.1*sin(time*.06981317*rate+magnitude*742.);
        col += vec3(.79,.89,1.)*spark*flicker*smoothstep(.83,1.,magnitude)*smoothstep(-.02,.2,d.y)*.9;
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
        vec3 tint = mix(vec3(.32,.423,.557),vec3(.61,.48,.383),light*(.16+.22*drift));
        float alpha = depth*mask*(.05+.3*smoothstep(.32,.8,drift)+.07*wisps);
        // Lift the veil off the open cove so its far shoreline stays legible.
        alpha *= 1.-.72*smoothstep(40.,120.,basin.x);
        gl_FragColor = vec4(pow(tint,vec3(2.2)),alpha);
        #include <colorspace_fragment>
      }`,
  })
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(1060,128),mat)
  mist.position.set(0,31,-151)
  mist.renderOrder = -1
  return mist
}

// Bake the finished shoreline and moored boats into one small lookup. Ice then
// follows any change to the banks. R is metres to land / 40, G is mooring shade.
const inlet = {x:-216,z:-180,width:216,height:266,cell:2}

function inletMap(seed: number) {
  const {x:x0,z:z0,width,height,cell} = inlet
  const range = new Float32Array(width*height)
  for (let j=0; j<height; j++) for (let i=0; i<width; i++) {
    const x = x0+(i+.5)*cell, z = z0+(j+.5)*cell
    // The quay wall steps in and out per bay, and the fishing terraces lie below it.
    const quay = z>112 && Math.abs(x)<=186 && z<quayEdge(Math.round(x/12)) && inletDistance(x,z)<=0
    const ground = Math.max(heightAt(x,z,seed),riverbank(x,z),elevation(x,z))
    range[j*width+i] = quay || ground>sea+.05 ? 0 : 99
  }
  // Two sweeps carry the nearest shore across the open water.
  const relax = (i: number, j: number, di: number, dj: number) => {
    const a = i+di, b = j+dj
    if (a<0 || a>=width || b<0 || b>=height) return
    const k = j*width+i
    range[k] = Math.min(range[k],range[b*width+a]+cell*Math.hypot(di,dj))
  }
  for (const dir of [-1,1]) for (let n=0; n<width*height; n++) {
    const k = dir<0 ? n : width*height-1-n
    const i = k%width, j = Math.floor(k/width)
    relax(i,j,dir,0); relax(i,j,0,dir); relax(i,j,dir,dir); relax(i,j,-dir,dir)
  }
  const data = new Uint8Array(width*height*4)
  for (let j=0; j<height; j++) for (let i=0; i<width; i++) {
    const k = j*width+i, x = x0+(i+.5)*cell, z = z0+(j+.5)*cell
    let shade = 0
    for (const {x:dock,length} of docks) {
      const end = landing(dock)+13.8+length
      // A pier and the hull beside it, smeared towards the ridge camera.
      const pier = fade(4.4,2,Math.abs(x-dock-.6))*fade(end+13,end,z)
      const hull = fade(4.6,1.8,Math.abs(x-dock-6))*fade(end+17,end+4,z)*fade(end-13,end-10,z)
      shade = Math.max(shade,pier,hull)
    }
    data[4*k] = 255*Math.min(1,range[k]/40)
    data[4*k+1] = 255*shade
    // Shade under the deck and around the footings, along the surveyed curve.
    const across = Math.abs(bridgeCross(x,z)), station = bridgeStation(x,z)
    const footing = Math.min(...piers.map(p=>Math.abs(station-p)))
    const under = .4*fade(22,3,across)+.32*fade(7,2,footing)*fade(13,4,across)
    data[4*k+2] = 255*under*fade(BRIDGE_HALF+20,BRIDGE_HALF,Math.abs(station))
    data[4*k+3] = 255
  }
  const map = new THREE.DataTexture(data,width,height)
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

// Lamps and windows that stand over the water, read from the same data that
// builds them: x, height above the fjord, z and strength.
function waterLights() {
  const lights: THREE.Vector4[] = []
  const add = (x: number, y: number, z: number, strength: number) => lights.push(new THREE.Vector4(x,y-sea,z,strength))
  // One lantern stands near the outer end of each pier.
  for (const {x,length} of docks) add(x,-3.44,landing(x)+13.1+length,2.6)
  for (const [x,z,s,a] of waterside) add(x+5.27*s*Math.sin(a),elevation(x,z)+.37+2.24*s,z+5.27*s*Math.cos(a),.81)
  // Front windows of the low fish sheds under the chapel cliff.
  for (const [x,z,y,s,yaw] of fishRow) add(x+5.46*s*Math.sin(yaw),y+1.64*s,z+5.46*s*Math.cos(yaw),2.3)
  // The four lamps on the seaward parapet of the canal bridge.
  const {x,west,east} = canal(85), span = (east-west-6)/3
  for (let i=0; i<4; i++) add(x+(i-1.5)*span,3.75,87.7,1.1)
  return lights
}

function fjord(time: THREE.IUniform<number>, seed: number) {
  const sources = waterLights()
  // The chapel floor stands .7 m above the point, wherever that is regraded.
  const chapel = riverbank(bellPoint.x,bellPoint.z)+.7-sea
  const mat = new THREE.ShaderMaterial({
    uniforms: {time, inlet: {value:inletMap(seed)}, chapel: {value:chapel}, sources: {value:sources}},
    vertexShader:`
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 world;
      uniform float time;
      uniform float chapel;
      uniform vec4 sources[${sources.length}];
      uniform sampler2D inlet;
      ${field}
      float lobe(float x, float width) {
        return 1./(1.+x*x/(width*width));
      }
      // The seawall steps in and out by bay, and stops at the canal mouth.
      float quayLip(float bay) {
        float a = .5+.5*cos(bay*.82), b = .5+.5*sin(bay*.47);
        return 115.+8.*a*a+9.*b*b;
      }
      float quayBay(float bay) {
        return step(abs(bay),15.)*step(${((canal(116).east-canal(116).west)/2).toFixed(2)},abs(12.*bay-${canal(116).x.toFixed(2)}));
      }
      float raftIce(vec2 p, float shore) {
        // Thin sheets hold against the banks and break up towards the channel.
        // Their outlines stay anchored even while ripples move past them.
        if (shore>19.) return 0.;
        float sheet = grain(p*vec2(.062,.105)+4.);
        float plate = grain(p*vec2(.31,.47)+sheet*2.);
        float broken = grain(p*1.27);
        float pack = .55*sheet+.31*plate+.14*broken-.015*max(0.,shore-3.);
        float crack = smoothstep(.02,.09,abs(grain(p*vec2(.19,.27)+plate*.6)-.5));
        return smoothstep(.49,.53,pack)*crack*(.5+.34*plate+.16*broken);
      }
      void main() {
        vec3 v = cameraPosition-world;
        float dist = length(v);
        // Every layer drifts around a closed loop: 45, 30 and 22.5 seconds. The
        // surface repeats exactly on both the 90 s flight and the full train lap.
        float turn = time*.1396263402;
        vec2 swell = vec2(sin(turn),cos(turn));
        vec2 lap = vec2(sin(turn*1.5),cos(turn*1.5));
        vec2 flick = vec2(cos(turn*2.),sin(turn*2.));
        float wind = grain(world.xz*vec2(.021,.042)+.12*swell);
        vec2 p = world.xz * vec2(.38,1.73);
        float wave = grain(p*.27+vec2(0.,wind*2.)+1.15*swell);
        float ripple = grain(vec2(p.x+.07*p.y,p.y+.18*p.x)+vec2(wind,0.)+1.5*lap);
        float tiny = grain(p*1.97-vec2(0.,wave)+1.4*flick);
        float chop = .43*wave+.38*ripple+.19*tiny;
        float fresnel = pow(1.-abs(v.y/dist),4.);
        vec3 col = mix(vec3(.047,.088,.157),vec3(.163,.232,.334),fresnel);
        col *= .4+.72*wind+.52*chop;
        col += vec3(.074,.097,.134)*smoothstep(.63,.82,chop)*wind;
        const vec2 origin = vec2(${inlet.x}.,${inlet.z}.), extent = vec2(${inlet.width*inlet.cell}.,${inlet.height*inlet.cell}.);
        vec2 local = (world.xz-origin)/extent;
        vec2 border = min(local,1.-local)*extent;
        float sheltered = smoothstep(0.,16.,min(border.x,border.y));
        vec3 cove = texture2D(inlet,local).rgb;
        float shore = cove.x*40.;
        // Still water in the north-east cove holds the paler sky over the glacier.
        float lee = sheltered*smoothstep(68.,96.,world.x)*(1.-smoothstep(-8.,14.,world.z));
        col += lee*vec3(.038,.052,.07)*(.45+.9*wind);
        if (world.z<365. && abs(world.x)<310. && (world.z>112. || world.z>88. && world.x>0. && world.x<62.)) {
          if (v.z>0.) {
            // Project the broken reflection back to each light's depth. The
            // outer pier lights sit much closer to the water than the quay.
            vec2 ray = v.xy/max(.1,v.z);
            float bend = ((wave-.5)*3.5+(ripple-.5)*2.1+(tiny-.5)*1.7)*(.48+wind);
            float near = 0.;
            for (int i=0; i<${sources.length}; i++) {
              vec4 s = sources[i];
              float dz = world.z-s.z, rise = dz*ray.y-s.y;
              near += s.w*smoothstep(0.,3.,dz)*lobe(world.x-s.x-dz*ray.x+bend*.53,.79)*lobe(rise,6.7+.61*s.y);
            }
            // Quay lamps: find the bay at the mean wall, then use its real edge.
            float lamp = round((world.x-(world.z-121.)*ray.x+4.3)/12.);
            float dq = world.z-quayLip(lamp)+.8;
            float strength = hash2(vec2(lamp,12.5));
            float lantern = lobe(world.x-dq*ray.x+bend+4.3-12.*lamp,.51+.55*strength)*(.12+.7*strength*strength)
              * lobe(dq*ray.y-12.26,6.5)*quayBay(lamp)*step(0.,dq);
            // Paired windows of the painted sheds that stand on the wider bays.
            float bayW = round((world.x-(world.z-125.)*ray.x)/12.);
            float dw = world.z-quayLip(bayW)+1.79;
            float shed = quayBay(bayW)*step(1.5,abs(bayW))*step(120.,quayLip(bayW))*step(.5,abs(mod(bayW,3.)-1.));
            float windows = shed*lobe(abs(world.x-dw*ray.x+bend*.8-12.*bayW)-2.15,.8)*lobe(dw*ray.y-10.1,5.)*step(0.,dw);
            // Warm chapel windows: the tall belfry, then the four bays of the nave.
            const float wallZ = ${(bellPoint.z+5.2).toFixed(1)};
            float chapelX = world.x-${bellPoint.x.toFixed(1)}-(world.z-wallZ)*ray.x+bend*.62;
            float chapelY = (world.z-wallZ)*ray.y+(wave-.5)*5.;
            float bay = chapelX+1.4-3.4*clamp(round((chapelX+1.4)/3.4),0.,3.);
            float cliff = lobe(chapelX+7.,1.25)*lobe(chapelY-chapel-12.9,4.2)
              + .7*lobe(bay,.72)*lobe(chapelY-chapel-4.2,3.2);
            cliff *= smoothstep(wallZ,wallZ+8.,world.z)*(.2+1.25*smoothstep(.4,.66,.6*ripple+.4*tiny));
            float treeX = world.x-world.z*ray.x+bend*1.84;
            float treeY = world.z*ray.y + (wave-.5)*13.;
            // The tree is the tallest light in town. Its column runs unbroken in
            // depth but wanders sideways, splitting into strands on the chop.
            float phase = time*.01745329252;
            vec2 drift = vec2(sin(phase*12.),cos(phase*12.));
            float wander = 5.2*(grain(vec2(world.z*.21,3.)+.5*drift)-.5)+2.6*(ripple-.5);
            float column = lobe(treeX+wander,1.15)+.3*lobe(treeX+wander*1.6-3.4,.7)+.24*lobe(treeX-wander+3.6,.6);
            column *= smoothstep(6.,30.,treeY)*(1.-smoothstep(92.,125.,treeY));
            float rung = grain(vec2(world.x*.24+wind*2.,world.z*1.15)+vec2(.7,1.6)*drift);
            float fleck = grain(vec2(world.x*.9,world.z*2.7)+vec2(1.3,2.2)*drift.yx);
            float broken = .06+1.45*smoothstep(.45,.68,.68*rung+.32*fleck);
            column *= broken*(1.-.8*cove.y);
            float glint = .13+.56*smoothstep(.42,.65,chop)+1.26*smoothstep(.61,.82,chop);
            float sparkle = smoothstep(.57,.87,.64*tiny+.36*ripple);
            float lights = (.51*lantern+.36*windows)*(1.-.62*cove.y)+near*(1.-.3*cove.y);
            float amber = lights*(glint+.6*sparkle)+1.62*column+2.4*cliff;
            // Hold colour in overlapping reflections rather than clipping
            // the whole run of glints to the same bright orange.
            amber /= 1.+.95*amber;
            col = mix(col,col*(1.-.35*cove.y),.8);
            col += vec3(.98,.6,.245)*amber*.86;
          }
          col *= 1.-cove.z;
        }
        float raft = sheltered*max(step(112.,world.z),lee);
        if (raft>0.) col = mix(col,vec3(.31,.385,.49),raft*raftIce(world.xz,shore));
        // Wind lanes and thin fog carry the far fjord into its shoreline.
        float lane = grain(world.xz*vec2(.006,.021)+3.)*.65+grain(world.xz*vec2(.019,.07))*.35;
        vec3 arm = mix(vec3(.13,.19,.285),vec3(.235,.315,.435),smoothstep(.3,.72,lane));
        arm = mix(arm,vec3(.205,.28,.395),smoothstep(1130.,1420.,dist));
        col = mix(col,mix(vec3(.24,.33,.455),arm,smoothstep(620.,1050.,dist)),smoothstep(220.,1030.,dist)*.92);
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
  const objects = [sky(time,ctx.seed), ranges(ctx.seed,quality), islands(ctx.seed), fjord(time,ctx.seed),
    ...forest(ctx.seed,quality), snowfall(time,ctx.seed,quality), valleyMist(), harbourLight(ctx.seed)]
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
        else if (obj.material instanceof THREE.ShaderMaterial) obj.material.uniforms.inlet?.value.dispose()
        obj.geometry.dispose()
        obj.material.dispose()
      }
    },
  }
}
