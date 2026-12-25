import * as T from 'three'
import { randomStream } from '../town/layout.ts'
import type { Pine } from './pines.ts'
import { trimSubmerged } from './land.ts'
import { portDistance } from '../coast.ts'

export const docks = [
  {x:-140, length:23}, {x:-98, length:30}, {x:-50, length:17},
  {x:58.5, length:22}, {x:113, length:19}, {x:155, length:29},
]

export function quayEdge(i:number) {
  return 115+8*(.5+.5*Math.cos(i*.82))**2+9*(.5+.5*Math.sin(i*.47))**2
}

export function landing(x:number) {
  return Math.max(...[-2,2].map(dx=>quayEdge(Math.round((x+dx)/12))))
}

// Fishers' houses sit below the old seawall. Leave the middle of the inlet
// open for the reflection of the tree and the lamps on the main quay.
export const waterside = [
  [-175,135,.98,-.31], [-162,143,.79,.23],[-124,134,1.04,.41], [-113,139,.71,.34],
  [-85,135,.99,.31],[-73,142,.89,.7],[-65,132,.72,.43], [-34,126,.83,.58],
  [-23,137,1.13,.07],[-8,135,.74,.17],[-2,148,.78,-.24],
  [70,132,.83,-.37],[79,142,1.13,-.24],[96,137,.85,-.37],
  [132,133,.95,.21],[143,142,.82,-.06],[175,142,1.09,-.28],
]

export function elevation(x:number,z:number) {
  const lip=quayEdge(Math.round(x/12))
  if(z < lip-1 || Math.abs(x)>195) return -12
  const distance=z-lip
  const dockGap=Math.min(...docks.map(d=>Math.abs(x-d.x)))
  const roll=Math.cos(x/9)+.54*Math.sin(x/4)+.24*Math.cos(z*.81+x/2)
  const point=9+6*roll+4*Math.cos(x*.74+z*.32)
  let y=-13+12*T.MathUtils.smoothstep(point-distance,-12,1)
  y+=.6*roll+.45*Math.cos(distance*.44)
  for(const [hx,hz,size] of waterside) {
    const edge=Math.hypot((x-hx)/1.15,Math.max(0,z-hz))
    const level=-3+.65*Math.sin(.4*hx)
    const rise=T.MathUtils.smoothstep(edge/size,5,14+roll)
    y=Math.max(y,level-(level+13)*rise)
  }
  y=Math.min(y,-.65)
  const cutting=T.MathUtils.smoothstep(portDistance(x,z),-1,4)
  return T.MathUtils.lerp(-12,y,T.MathUtils.smoothstep(dockGap,4.5,9)*(1-cutting))
}

export function harbor(seed:number, trees:Pine[]) {
  const rng=randomStream(seed+12)
  const shore=new T.PlaneGeometry(400,64,320,54).rotateX(-Math.PI/2).translate(0,0,143)
  const pos=shore.getAttribute('position')
  const colors=new Float32Array(pos.count*3)
  const tint=new T.Color(),stone=new T.Color(0x55515d)
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i),y=elevation(x,z)
    pos.setY(i,y)
    const slope=Math.abs(y-elevation(x+.78,z+.37))
    tint.setHex(0xbacde5).lerp(stone,T.MathUtils.smoothstep(slope+rng()*.58,.78,1.81))
    tint.multiplyScalar(.55+rng()*.26).toArray(colors,3*i)
    if (y<-5||rng()>.061||z<quayEdge(Math.round(x/12))+1) continue
    if (waterside.some(([hx,hz,size])=>Math.hypot(x-hx,z-hz)<7.5*size)) continue
    if (docks.some(d=>Math.abs(x-d.x)<10)) continue
    trees.push({x,y,z,h:4+rng()*10})
  }
  shore.setAttribute('color',new T.BufferAttribute(colors,3))
  shore.computeVertexNormals()
  trimSubmerged(shore)
  const mesh=new T.Mesh(shore,new T.MeshLambertMaterial({vertexColors:true}))
  mesh.name='Fishing terraces'
  return mesh
}
