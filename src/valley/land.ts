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

// From the viaduct, the inlet bends towards the eastern harbour. Both the
// snow mesh and the fishing village use this shoreline in metres.
export function channel(z: number) {
  return 57 + 13 * Math.sin((z - 192) / 26) - .12 * (z - 245) + 2.5 * Math.sin(z / 9)
}

export function riverbank(x: number, z: number) {
  const u = x - channel(z)
  const left = u < 0
  const inlet = Math.abs(u) - (9 + 23 * (1 - smooth(z, 190, 276)) + 3 * Math.cos(.14 * z))
  const harbour = left ? 205 + 10 * Math.cos(x / 16) + 9 * Math.sin(x / 8) : 158 + 8 * Math.sin(x / 11)
  const headland = Math.min(z - harbour, 356 - z + 5*Math.sin(x/12), x + 130, 203 - x, inlet)
  const rocks = Math.sin(.32 * x + .21 * z) + .54 * Math.cos(.31 * z - .71 * x) + .22 * Math.sin(.7 * z + .82 * x)
  const edge = headland + rocks * 1.5
  const side = left ? 12 : 20
  const valley = Math.cos(.055 * x) * Math.sin(.041 * z) + .54 * Math.cos(.18 * x - .07 * z)
  const variation = Math.min(1, Math.abs(z - 280 - .24 * x) / 19)
  const top = 1 + (side - 8) * variation + (valley * 3.4 + rocks * .46) * (.3 + variation * .7)
  const falloff = left ? 15 : 20+6*Math.sin(x/17+z/19)
  const h = T.MathUtils.lerp(-12, top, smooth(edge, 0, falloff))
  // Keep a solid rock shelf beneath all four corners of the promontory chapel.
  const apron = Math.hypot(Math.max(0,Math.abs(x-114)-11), Math.max(0,Math.abs(z-185)-7.5))
  const shelf = 15.5 - 28*smooth(apron,1,19+rocks*2)
  return Math.min(16.5, Math.max(h,shelf))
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
    const light = .32 + smooth(bridgeDistance(x,z), 2, 15) * .45
    const cleft = Math.sin(x*.93+z*.27)+Math.sin(z*.42-x*.52)+.5*Math.cos(x*1.6)
    c.setHex(0xe5edff).lerp(rock, smooth(wall+random()*.6,.77,1.75))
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
