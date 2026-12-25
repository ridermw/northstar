import * as T from 'three'
import {randomStream} from '../town/layout.ts'
import type { Batch } from '../railway/batch.ts'
import type { Pine } from './pines.ts'

const smooth = T.MathUtils.smoothstep

// Retain every triangle that intersects the tide line, including the narrow
// slivers through the fishing piers. The fjord surface is opaque at Y=-8.
export function trimSubmerged(mesh:T.PlaneGeometry) {
  const positions=mesh.getAttribute('position')
  const indices=mesh.index!
  const visible:number[]=[]
  for(let i=0;i<indices.count;i+=3) {
    const a=indices.getX(i), b=indices.getX(i+1), c=indices.getX(i+2)
    if(Math.max(positions.getY(a),positions.getY(b),positions.getY(c))>=-8) visible.push(a,b,c)
  }
  mesh.setIndex(visible)
}

// The channel runs along the chapel cliffs, then turns across the eastern
// spans. Leave a wooded spur between the engine and the open water.
export function channel(z: number) {
  return 54 + 67 * smooth(z, 182, 290) + 3.6 * Math.sin((z - 156) / 11)
    - 43 * smooth(z, 304, 380)
}

export function riverbank(x: number, z: number) {
  const u = x - channel(z)
  const left = u < 0
  const width = 12 + 29 * (1 - smooth(z, 217, 297)) + 2.8 * Math.cos(.14 * z)
    + (left ? 7 * smooth(z,185,225) * (1-smooth(z,248,291)) : 0)
  const inlet = Math.abs(u) - width - (left ? 4 * Math.cos(z / 9) : 2 * Math.sin(z / 4))
  const harbour = left ? 212 + 12 * Math.cos(x / 16) + 7 * Math.sin(x / 8) + 13*smooth(x,0,31) : 159 + 8 * Math.sin(x / 11)
  const headland = Math.min(z - harbour, 356 - z + 5*Math.sin(x/12), x + 130, 203 - x, inlet)
  const rocks = Math.sin(.32 * x + .21 * z) + .54 * Math.cos(.31 * z - .71 * x) + .22 * Math.sin(.7 * z + .82 * x)
  const edge = headland + rocks * 1.5
  const side = left ? 12-2.9*smooth(x,0,40) : 18
  const valley = Math.cos(.055 * x) * Math.sin(.041 * z) + .54 * Math.cos(.18 * x - .07 * z)
  const variation = Math.min(1, Math.abs(z - 280 - .24 * x) / 19)
  const ledge = left ? 0 : 5.8 * smooth(z, 196, 222) * (1 - smooth(z, 258, 282))
  const top = 1 + (side - 8) * variation + (valley * 3.4 + rocks * .46) * (.3 + variation * .7) - ledge
  const falloff = left ? 11 : 9 + 3.6 * Math.sin(x / 17 + z / 19)
  const h = T.MathUtils.lerp(-12, top, smooth(edge, 0, falloff))
  // Keep a solid rock shelf beneath all four corners of the promontory chapel.
  const apron = Math.hypot(Math.max(0,Math.abs(x-114)-11), Math.max(0,Math.abs(z-185)-7.5))
  const shelf = 15.5 - 28*smooth(apron,1,14+rocks*2)
  const bank = Math.min(16.5, Math.max(h,shelf))
  if (left || z>275 || x>160 || bank < -9 || bank>14) return bank
  // Scour follows bedding planes on the eastern point. The remaining ledges
  // are wide enough to hold snow, with steeper risers between the beds.
  const joint = .7*Math.sin(z*.4+x*.12) + .55*Math.cos(z*.11-x*.6)
  const phase = (bank+8.5+joint)/5.55
  const floor = Math.floor(phase)
  const cut = 5.55*(floor+smooth(phase-floor,.32,.72))-8.5-joint
  const weight = smooth(bank,-9,-4)*(1-smooth(bank,9,14))*(1-smooth(edge,6,13))
  return T.MathUtils.lerp(bank,cut,.84*weight)
}

export function bridgeDistance(x: number, z: number) {
  return Math.abs(z - 280 - .24 * x) / Math.hypot(1, .24)
}

export function shoreMesh(seed: number) {
  const random = randomStream(seed + 33)
  const mesh = new T.PlaneGeometry(344, 220, 232, 154).rotateX(-Math.PI / 2).translate(36, 0, 250)
  const pos = mesh.getAttribute('position')
  const colors = new Float32Array(pos.count * 3)
  const c = new T.Color(), rock = new T.Color(0x4d4c59)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    const y = riverbank(x, z)
    pos.setY(i, y)
    const wall = Math.hypot(y - riverbank(x+.9,z),y - riverbank(x,z+.9))
    const shadow = smooth(x,70,104)*(1-smooth(z,250,285))
    const light = .32 + smooth(bridgeDistance(x,z), 2, 15) * (.45-.19*shadow)
    const cleft = Math.sin(x*.93+z*.27)+Math.sin(z*.42-x*.52)+.5*Math.cos(x*1.6)
    c.setHex(0xe5edff).lerp(rock, smooth(wall+random()*.6,.61,1.46))
    c.multiplyScalar(light*(.74 + random()*.19 + .1*Math.cos(.37*x+.23*z)+cleft*.084))
    c.toArray(colors,i*3)
  }
  mesh.setAttribute('color',new T.BufferAttribute(colors,3))
  mesh.computeVertexNormals()
  trimSubmerged(mesh)
  const ground = new T.Mesh(mesh,new T.MeshLambertMaterial({vertexColors:true}))
  ground.name='Ravine snow'
  return ground
}

// A second neighbourhood climbs the west slope. Keep an inlet between the
// rail cut and the first row of cabins rather than bridging it with roofs.
export function hillside(x:number,z:number) {
  const xx=(x+226+6*Math.sin(z*.05))/56
  const zz=(z-15)/154
  const ridge=1-xx*xx-zz*zz
  const folds=1.52*Math.sin(.21*x+.16*z)+.83*Math.cos(.41*z-.06*x)
  const apron=27+12*Math.cos(z*.027)+2.8*Math.sin(x*.131)
  return -12+smooth(ridge+.023*folds,-.03,.91)*(apron+folds)
}

type Cottage = (batch:Batch,x:number,y:number,z:number,scale:number,yaw:number)=>void

export function westHill(seed:number, trees:Pine[], houses:Batch, cabin:Cottage) {
  const rand=randomStream(seed+784)
  const ground=new T.PlaneGeometry(136,336,68,168).rotateX(-Math.PI/2).translate(-227,0,15)
  const pos=ground.getAttribute('position')
  const colors:number[]=[],shade=new T.Color()
  const plots:number[][]=[]
  for (let i=0;i<280;i++) {
    const x=-267+60*rand(),z=-115+260*rand(),y=hillside(x,z)
    const size=.72+rand()*.51
    if(y<.2 || plots.some(([px,pz])=>Math.hypot(px-x,pz-z)<15)) continue
    plots.push([x,z,y,size,.18+rand()*.85])
  }
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i)
    let y=hillside(x,z),range=Infinity
    const wall = Math.abs(y-hillside(x+1,z))
    for(const [px,pz,level,size] of plots) {
      const r2=(x-px)**2+(z-pz)**2
      range=Math.min(range,r2)
      // Terrace the slope instead of cutting through the downhill windows.
      if (r2<120) y=T.MathUtils.lerp(level,y,smooth(Math.sqrt(r2),5.8*size,10.9))
    }
    pos.setY(i,y)
    shade.setHex(wall>1.11 ? 0x65728a : 0xcbd7e5).multiplyScalar((.56+.32*rand())*(.43+.57*smooth(range,9,48)))
    colors.push(shade.r,shade.g,shade.b)
    if(y>-.2 && range>70 && x< -192 && rand()<.2)trees.push({x,y,z,h:4+rand()*13})
  }
  ground.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  ground.computeVertexNormals()
  trimSubmerged(ground)
  for(const [x,z,y,size,yaw] of plots) cabin(houses,x,y+.9,z,size,yaw)
  const mesh=new T.Mesh(ground,new T.MeshLambertMaterial({vertexColors:true}))
  mesh.name='Hillside cottages'
  return mesh
}
