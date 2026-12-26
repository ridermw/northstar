import * as T from 'three'
import { bridgeCross, bridgeStation, sampleTrack } from '../railway/route.ts'
import { inspectionLamps, piers } from '../railway/viaduct.ts'
import {randomStream} from '../town/layout.ts'
import type { Batch } from '../railway/batch.ts'
import type { Pine } from './pines.ts'
import { terraceDistance, terraceHeight } from './lodge.ts'
import { surface } from '../materials.ts'

const smooth = T.MathUtils.smoothstep

function pierDistance(along:number) {
  let distance=Infinity
  for(const s of piers)distance=Math.min(distance,Math.abs(s-along))
  return distance
}

// The glass sits 3.12 m up each scaled post. Sink the foot in the snow.
export const serviceLights = [
  [-70,5.2,.61],[-47,-8.4,.78],[-19,-7.3,.58],[-15,6.2,.8],
  [6,-9,.72],[14,5.6,1],[32,-5.7,.68],[44,7.1,.93],
  [58,-7.5,.77],[68,5.3,1.15],[84,-10,.65],[92,6,.7],
].map(([s,d,power])=>{
  const {position:p,forward:f}=sampleTrack(s)
  const x=p.x-d*f.z,z=p.z+d*f.x,scale=1.01+.12*power
  const y=riverbank(x,z)-.08
  return {x,y,z,scale,power}
})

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

export const bellPoint={x:130,z:172,height:19.2}

// The two sides of the inlet overlap in the ridge view. The western spur
// reaches the fishing quay, leaving a narrow sound behind the houses.
function headlands(x:number,z:number,rocks:number) {
  if(z<153 || z>222 || x< -104 || x>165)return -12
  const fold=.7*Math.cos(.19*x-.32*z)+.63*rocks+.57*Math.sin(.25*x+.1*z)
  let edge,level
  if(x<26) {
    const point=(x+33)/51
    const spine=189+4.7*Math.cos(x*.09)+1.4*Math.sin(x*.27)
    const ridge=1-Math.hypot(point,(z-spine)/18)
    const knoll=1-Math.hypot((x+65)/25,(z-184)/12.4)
    const tongue=1-Math.hypot((x+6)/25,(z-198)/21)
    edge=Math.max(ridge*21,knoll*13,tongue*15)
    level=7.7+7.2*smooth(-x,6,60)+2.4*Math.sin(x*.161)+1.7*Math.cos(z*.31)
  } else if(x>64) {
    const spit=1-Math.hypot((x-96)/29,(z-181-.19*(x-96))/15)
    const cape=1-Math.hypot((x-105)/25,(z-174)/15)
    edge=Math.max(spit*15,cape*17)
    level=6.1+8.9*smooth(x,66,108)+1.34*Math.cos(x*.41+z*.21)
  } else return -12
  const relief=level+fold*1.85
  const raw=-12+smooth(edge+fold,-.95,6.8)*(12+relief)
  const phase=(raw+.44*fold)/4.9, course=Math.floor(phase)
  return T.MathUtils.lerp(raw,4.9*(course+smooth(phase-course,.23,.76))-.44*fold,.73*smooth(raw,-11,2))
}

// Gravel catches against the wide pier bases. A wave-cut spur reaches up to
// the eastern shoulder before the channel turns underneath the railway.
function footing(x:number,z:number,bank:number,rocks:number) {
  if (z<224 || z>354 || x< -130 || x>196) return bank
  const cross=bridgeCross(x,z), d=Math.abs(cross)
  if(d>37)return bank
  const along=bridgeStation(x,z)
  let y=bank
  if (bank>-8 && d<13) {
    const pier=pierDistance(along)
    const rim=Math.hypot(Math.max(0,pier-1.8),Math.max(0,d-2.9))
    const apron=1-smooth(rim+.63*rocks,.3,6.45)
    const load=.82+.21*Math.cos(1.82*x-.63*z)+.16*rocks
    y+=apron*(2.52+1.3*load)*smooth(bank,-8,-.6)
  }
  if(along<76 || along>213)return y
  const snow = .87*Math.sin(.37*x+z*.41)+.52*Math.sin(.78*x-z*.54)+rocks*.73
  // Below the last dry pier a low shelf sweeps out to the channel. Its
  // exposed edge stays below the springing of the arch and the lamp bracket.
  if(along<129) {
    const inland=smooth(channel(z)-x+.46*snow,5,19)
    const shelf=smooth(along+.58*snow,90,103)*smooth(cross,-8,6)*(1-smooth(cross,12,32))
    const drift=(.66*rocks+.58*snow)*smooth(cross,1,7)
    return Math.max(y,-12+inland*(12*smooth(shelf,0,.42)+shelf*(8.25+drift)))
  }
  const shoulder = (1-smooth(d+.46*snow,4,29))*smooth(along,129,163)*(1-smooth(along,171,201))
  const top = 25.1 + smooth(d,2.9,8.7)*(3.1+snow) + .71*rocks
  return Math.max(y,Math.min(28.9,-12+shoulder*(top+12)))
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
  const variation = z<232 || z>355 ? 1 : Math.min(1,bridgeDistance(x,z)/19)
  const ledge = left ? 0 : 5.8 * smooth(z, 196, 222) * (1 - smooth(z, 258, 282))
  const top = 1 + (side - 8) * variation + (valley * 3.4 + rocks * .46) * (.3 + variation * .7) - ledge
  const falloff = left ? 11 : 9 + 3.6 * Math.sin(x / 17 + z / 19)
  const h = T.MathUtils.lerp(-12, top, smooth(edge, 0, falloff))
  // Keep a solid rock shelf beneath all four corners of the promontory chapel.
  const apron = Math.hypot(Math.max(0,Math.abs(x-114)-11), Math.max(0,Math.abs(z-185)-7.5))
  const shelf = 15.5 - 28*smooth(apron,1,14+rocks*2)
  const bank=footing(x,z,Math.min(16.5,Math.max(h,shelf)),rocks)
  if(z>152 && z<222) {
    const dist=Math.hypot(Math.max(0,Math.abs(x-bellPoint.x)-11),Math.max(0,Math.abs(z-bellPoint.z)-7.5))
    const plinth=bellPoint.height-32*smooth(dist,1,11+.86*rocks)
    const bluff=Math.max(plinth,headlands(x,z,rocks))
    if(bluff>bank)return bluff
  }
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
  return Math.abs(bridgeCross(x,z))
}

export function shoreMesh(seed: number) {
  const random = randomStream(seed + 33)
  const mesh = new T.PlaneGeometry(344, 220, 232, 154).rotateX(-Math.PI / 2).translate(36, 0, 250)
  const pos = mesh.getAttribute('position'), uv = mesh.getAttribute('uv')
  const powder=surface('powder')
  const colors = new Float32Array(pos.count * 3)
  const c = new T.Color(), rock = new T.Color(0x4d4c59)
  const lamps=serviceLights.map(l=>({...l,y:l.y+3.12*l.scale}))
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    const y = riverbank(x, z)
    pos.setY(i, y)
    if(powder)uv.setXY(i,(x+.27*z+.4*y)/7.8,(z-.27*x-.52*y)/7.8)
    const wall = Math.hypot(y - riverbank(x+.9,z),y - riverbank(x,z+.9))
    const shadow = smooth(x,70,104)*(1-smooth(z,250,285))
    const cross=bridgeCross(x,z), distance = Math.abs(cross)
    const light = .29 + smooth(distance, 2, 15) * (.48-.19*shadow)
    const cleft = Math.sin(x*.93+z*.27)+Math.sin(z*.42-x*.52)+.5*Math.cos(x*1.6)
    c.setHex(0xe5edff).lerp(rock, smooth(wall+random()*.6,.61,1.46))
    c.multiplyScalar(light*(.74 + random()*.19 + .1*Math.cos(.37*x+.23*z)+cleft*.084))
    if(distance<24 && y>-8) {
      const along=bridgeStation(x,z)
      const dark=pierDistance(along)
      const joint=Math.hypot(Math.max(0,dark-2.3),Math.max(0,distance-3.5))
      const canopy=.5+.5*Math.sin(.43*along+1.16*Math.sin(.18*cross)+.26*cleft)
      c.multiplyScalar((.42+.58*smooth(joint,0,4.8))*(1-(.09+.29*canopy)*(1-smooth(distance,11,24))))
      let warm=0
      for(const lamp of lamps) {
        const dx=x-lamp.x, dz=z-lamp.z, r2=dx*dx+dz*dz
        if(r2>144)continue
        const dy=lamp.y-y
        const facing=smooth(dy,-.5,2)
        warm+=facing*lamp.power*(1-smooth(r2,18,115))/(1+.118*r2+.046*(dy-3)**2)
      }
      for(const source of inspectionLamps) {
        const dx=along-source.station
        if(Math.abs(dx)<19 && y<source.y) {
          warm+=.006*source.power*Math.exp(-(dx*dx)/48-((cross-source.cross)**2)/31)
        }
      }
      warm*=smooth(y,-7,-1)*(.87+.1*cleft)*(1-.73*smooth(wall,.42,1.8))
      c.multiplyScalar(1-.25*smooth(warm,0,.43))
      c.r+=warm*1.59
      c.g+=warm*.505
      c.b+=warm*.084
    }
    c.toArray(colors,i*3)
  }
  mesh.setAttribute('color',new T.BufferAttribute(colors,3))
  mesh.computeVertexNormals()
  trimSubmerged(mesh)
  const material=new T.MeshLambertMaterial({vertexColors:true})
  if(powder) {
    material.map=powder.color
    material.color.setScalar(1.97)
    material.normalMap=powder.normal
    material.normalScale.setScalar(.62)
    material.aoMap=powder.arm
    material.aoMapIntensity=.22
  }
  const ground = new T.Mesh(mesh,material)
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
  const slope=-12+smooth(ridge+.023*folds,-.03,.91)*(apron+folds)
  const r=terraceDistance(x,z)
  const bluff=T.MathUtils.lerp(terraceHeight+.18*folds,slope,smooth(r,1.2,32+2.1*folds))
  // Broken shelves carry snow and small groups of firs above the water.
  const joint=.73*folds+1.18*Math.sin(.31*z-.27*x)+.58*Math.cos(.63*x+.47*z)
  const stratum=(bluff+joint)/6.1, bed=Math.floor(stratum)
  const shelf=6.1*(bed+smooth(stratum-bed,.28,.72))-joint
  const edge=smooth(r,2,8)*(1-smooth(r,28,41))*smooth(bluff,-8,4)
  return T.MathUtils.lerp(bluff,shelf,.9*edge)
}

type Cottage = (batch:Batch,x:number,y:number,z:number,scale:number,yaw:number)=>void

export function westHill(seed:number, trees:Pine[], houses:Batch, cabin:Cottage) {
  const rand=randomStream(seed+784)
  const ground=new T.PlaneGeometry(136,336,68,168).rotateX(-Math.PI/2).translate(-227,0,15)
  const pos=ground.getAttribute('position')
  const colors:number[]=[],shade=new T.Color(),slate=new T.Color(0x394860)
  const plots:number[][]=[]
  for (let i=0;i<280;i++) {
    const x=-267+60*rand(),z=-115+260*rand(),y=hillside(x,z)
    const size=.58+rand()*.37
    if(y<.2 || plots.some(([px,pz])=>Math.hypot(px-x,pz-z)<15)) continue
    plots.push([x,z,y,size,.18+rand()*.85])
  }
  const cottages=plots.filter(([x,z])=>terraceDistance(x,z)>9.5)
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i)
    let y=hillside(x,z),range=Infinity
    const wall = Math.hypot(y-hillside(x+1,z),y-hillside(x,z+1))
    for(const [px,pz,level,size] of cottages) {
      const r2=(x-px)**2+(z-pz)**2
      range=Math.min(range,r2)
      // Terrace the slope instead of cutting through the downhill windows.
      if (r2<120) y=T.MathUtils.lerp(level,y,smooth(Math.sqrt(r2),5.8*size,10.9))
    }
    pos.setY(i,y)
    const distance=terraceDistance(x,z)
    range=Math.min(range,distance*distance)
    const vein=Math.sin(x*.68+z*.37)+.55*Math.cos(z*.88-x*.39)
    shade.setHex(0xbac9e4).lerp(slate,smooth(wall+.24*vein,.65,1.78))
    shade.multiplyScalar((.45+.36*rand()+.11*vein)*(.43+.57*smooth(range,9,48)))
    colors.push(shade.r,shade.g,shade.b)
    if(y>-.2 && range>70 && x< -179 && wall<2.6) {
      const patch=.5+.5*Math.cos(x*.41+.74*Math.sin(z*.32)+.24*z)
      if(rand()<.07+.31*patch)trees.push({x,y,z,h:3+rand()*(wall>1?7:13)})
    }
  }
  ground.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  ground.computeVertexNormals()
  trimSubmerged(ground)
  for(const [x,z,y,size,yaw] of cottages) cabin(houses,x,y+.9,z,size,yaw)
  const mesh=new T.Mesh(ground,new T.MeshLambertMaterial({vertexColors:true}))
  mesh.name='Hillside cottages'
  return mesh
}
