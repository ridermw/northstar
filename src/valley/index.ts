import * as T from 'three'
import type { Context, Part } from '../core/types'
import { Batch } from '../railway/batch.ts'
import { annexLots, chapel, hall, marketLots, randomStream, streetLamps, townLots } from '../town/layout.ts'
import { heightAt, railDistance } from '../environment/index.ts'
import { bellPoint, bridgeDistance, channel, riverbank, serviceLights, shoreMesh, westHill } from './land.ts'
import { bridgeCross, sampleTrack } from '../railway/route.ts'
import { makePines, type Pine } from './pines.ts'
import { elevation, harbor, waterside } from './harbor.ts'
import { inletDistance } from '../coast.ts'
import { bellSteps, fishRow, path, shelteredTrees, winterWalk } from './walk.ts'
import { lookout } from './lodge.ts'

const snow = 0xe0ebfa, slate=0x253044, timber=0x482324
export const huts = [
  [-55,223,.88,.25],[-34,232,.67,-.12],[2,243,.73,.23],[14,252,.61,-.16],
  [153,255,.74,-.42],[123,205,.72,-.15],[134,219,.62,.35],
  [77,317,.68,-.46],[-27,301,.61,.22],[3,302,.7,.5],
  [147,236,.69,-.45],[34,265,.56,-.19],
  [112.7,199.2,.59,-.48],[132,198,.65,-.22],[142.4,204,.8,-1.11],
  [143.5,217,.8,-.23],[147.6,246,.56,-.22],[144,189,.61,-.33],
  [-49,239,.6,.64],[-16,226,.73,-.2],[-61,282,.62,-.5],[-39,288,.66,.16],
  [-69,183,.67,.28],[-55,182.5,.68,-.2],[-45,186.5,.57,.23],[-36,180.5,.67,.64],
  [-20,183.5,.6,-.21],[-8,186,.59,.8],[-2,195,.62,.05],[-5,205.5,.5,.21],
  [81,179.5,.65,-.4],[96,173.5,.54,-.62],[135,187.5,.65,-.3],
]

// Cabin foundations extend into the drifts on the downhill side of each site.
function cabin(b: Batch, x:number, y:number, z:number, scale:number, yaw:number) {
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const style=Math.floor(Math.abs(1.3*x-z*.47))%5
  const lean=style===3?.72:style===0?-.48:0
  const pitch=[.77,.91,.68,.76,.83][style]
  const frost=[0xb9c9e0,0x9fb5d0,0xacbdd1,0xc8d5e1,0x99aeca][style]
  const rise=4.1*Math.tan(pitch)
  function box(hex:number,dx:number,dy:number,dz:number,w:number,h:number,d:number,roll=0,lit=false) {
    b.box(hex,x+scale*(dx*c+dz*s),y+scale*dy,z+scale*(dz*c-dx*s),w*scale,h*scale,d*scale,yaw,roll,lit)
  }
  const onPiles=fishRow.some(([px,pz])=>x===px && z===pz)
  if(!onPiles) box(0x494352,0,-4.6,0,8.3,10,10.3)
  else {
    box(timber,0,.12,0,8.4,.49,10.45)
    for(const dx of [-3.92,0,3.92])for(const dz of [-4.91,4.91]) {
      box(0x3a2927,dx,-4.5,dz,.42,9.25,.42)
    }
  }
  const tint=[0x983f2d,0x714537,0x315560,0x842e26,0xc19565][style]
  box(tint,0,3.34,0,8,6,10)
  box(timber,0,3.1,0,8.3,.21,10.25)
  const ridge=6.14+rise
  for(const dir of [-1,1]) {
    const run=4.1-dir*lean, angle=Math.atan2(rise,run), length=Math.hypot(run,rise)
    const roofX=lean+dir*(run/2+.28), roofY=ridge-rise/2-.28*Math.tan(angle)
    box(slate,roofX,roofY,0,length+.88,.37,11.6,-dir*angle)
    box(frost,roofX,roofY+.43,0,length+.94,.5,11.68,-dir*angle)
    // The post projects 6 cm past the siding. Flush faces flicker on descent.
    box(timber,dir*3.88,3,0,.36,6,10.3)
    box(timber,dir*4.14,5.91,0,.49,.27,11.22)
    for (const side of [-1,1]) {
      box(timber,roofX,roofY,5.68*side,length+.87,.24,.19,-dir*angle)
      for (const level of [1.64,4.46]) {
        box(timber,2.02*dir,level,5.02*side,1.79,1.92,.19)
        const lit=Math.cos(x*level+dir*side) > (onPiles?-.24:-.72)
        box(lit?level>3?0xf5a654:0xffd393:0x252d3a,2.02*dir,level,5.15*side,1.47,1.56,.12,0,lit)
        box(timber,2.02*dir,level,5.26*side,.09,1.62,.08)
        box(timber,2.02*dir,level+.18,5.26*side,1.52,.08,.08)
        box(snow,2.02*dir,level-.87,5.26*side,1.75,.16,.29)
        const luminous=onPiles ? dir*side>0 || level<3 : dir*side>0 || style!==2 || level>3
        box(luminous?0xffcb77:0x302d34,4.03*dir,level,2.52*side,.08,1.43,1.22,0,luminous)
        box(timber,4.1*dir,level+.03,2.52*side,.06,.1,1.31)
      }
    }
  }
  // Successively shorter courses fill the gable all the way up to the ridge.
  for(let i=0;i<10;i++) {
    const t=(i+.5)/10
    box(i%3===1?0x562c25:tint,t*lean,6.14+rise*t,0,8.13*(1-t),rise*.1,9.96)
  }
  for(const dx of style%2?[-.7,.7]:[0]) {
    box(timber,lean*.48+dx,7.34,0,1.26,1.61,10.09)
    box(style===2?0xffdb93:0xffb259,lean*.48+dx,7.34,0,.98,1.31,10.17,0,true)
  }
  box(timber,0,1.68,5.12,1.59,2.79,.24)
  box(0xffbf70,0,2.24,5.27,.93,.87,.1,0,true)
  box(0xd5e3f5,0,3.04,5.48,2.55,.17,.99)
  const flue=style%2?-2.55:2.27
  box(0x6d4031,flue,ridge-1.35,2.7,1.17,5,1.24)
  box(snow,flue,ridge+1.2,2.7,1.38,.35,1.42)
  if(style===1 || style===4) {
    box(timber,0,3.08,5.74,7.86,.22,1.75)
    box(0xe7bb87,0,4.05,6.5,7.86,.14,.14)
    for(let i=-5;i<=5;i++)box(timber,i*.755,3.58,6.5,.11,1.04,.11)
  }
  if (Math.abs(x)%3!==0) {
    for(let i=-6;i<=6;i++) {
      const t=i/6
      box(i%4?0xffb354:0xffedb1,4.43*t+(1-Math.abs(t))*lean,ridge-.26-rise*1.074*Math.abs(t),5.8,.16,.17,.15,0,true)
    }
  }
}

export function grove(seed:number) {
  const rng=randomStream(seed+8)
  const trees:Pine[]=[]
  for(let i=0;i<2440;i++) {
    const x=-87+271*rng(),z=172+182*rng()
    if (x>125 && (x-125)/59 > rng()-.23*Math.sin(z/15)) continue
    const y=riverbank(x,z), bridge=bridgeDistance(x,z)
    if(y<-.45 || y<heightAt(x,z,seed)-.6 || bridge<6) continue
    if(x>99 && x<144 && z>160 && z<200) continue
    if(z>253 && x>40 && x<143 && bridge<15) continue
    if(z<280&&x<0&&z>246&&Math.abs(z-257-.21*x)<3) continue
    if(huts.some(([hx,hz,size])=>Math.hypot(x-hx,z-hz)<7*size)) continue
    const density=Math.sin(.125*x+.44*Math.cos(z/5))+Math.cos(z/14+x/10)
    if(density<-.48&&rng()<.78) continue
    const headland=T.MathUtils.smoothstep(x,2,46)*(1-T.MathUtils.smoothstep(x,101,154))
      * (1-T.MathUtils.smoothstep(z,259,310))
    const h=Math.min(4+Math.pow(rng(),1.35)*17, (bridge<25?21:29)-y,
      28-headland*(21-2*Math.cos(.32*x+.17*z))-y)
    if (h>4 && railDistance(x,z)>.37*h+3.6) trees.push({x,y,z,h})
  }
  const point=shelteredTrees(seed,huts)
  // Salt and wind keep these shallows open. Twisted trees sit in the lee
  // of the two high points and fall away towards the berths at the tips.
  const coastal=randomStream(seed+251)
  for(let i=0;i<1450;i++) {
    const east=i<500, x=east?66+56*coastal():-81+98*coastal(),z=164+51*coastal()
    const y=riverbank(x,z)
    if(y<-.1 || y>17.7 || Math.abs(y-riverbank(x+.6,z-.81))>2.5)continue
    if(east && (x>100 || z>196) || !east && z>209)continue
    if(huts.some(([hx,hz,s])=>Math.hypot(x-hx,z-hz)<7.5*s))continue
    if(trees.some(t=>Math.hypot(x-t.x,z-t.z)<2.63) || point.some(t=>Math.hypot(x-t.x,z-t.z)<2.83))continue
    const h=Math.min(3.4+coastal()**1.68*14,(east?25:24)-y)
    trees.push({x,y,z,h})
  }
  // Low stands follow the stepped bank. Cap the exposed crowns below the
  // rail head and leave a gap around the tall fir on the brow of the spur.
  const young:Pine[]=[]
  for(let i=0;i<440;i++) {
    const x=10+rng()*99,z=292+rng()*44,y=riverbank(x,z)
    const distance=bridgeCross(x,z)
    if(y<-.5 || distance<8 || distance>29 || Math.hypot(x-99,z-321)<3)continue
    if(Math.abs(riverbank(x-.6,z+.45)-y)>1.72)continue
    if(serviceLights.some(l=>Math.hypot(x-l.x,z-l.z)<4.2))continue
    if(huts.some(([hx,hz,s])=>Math.hypot(x-hx,z-hz)<7.1*s))continue
    if(trees.some(t=>Math.hypot(x-t.x,z-t.z)<3.3) || young.some(t=>Math.hypot(x-t.x,z-t.z)<3))continue
    const h=Math.min(27.4-y,4+10*rng()**1.55)
    if(h>3.4 && distance>.37*h+4.65)young.push({x,y,z,h})
  }
  return [...trees.filter(p=>!serviceLights.some(({x,z})=>Math.hypot(x-p.x,z-p.z)<2.4) &&
    !path.some(([x,z])=>Math.hypot(x-p.x,z-p.z)<4) &&
    !bellSteps.some(([x,z])=>Math.hypot(x-p.x,z-p.z)<4) &&
    !(p.x>90 && p.x<129 && p.z>187 && p.z<220 && p.h>9) &&
    !point.some(t=>Math.hypot(p.x-t.x,p.z-t.z)<3.2)),...point,...young]
}

// Clumps of young spruce take root on either side of the bridge, where
// the snow thins in the lee of the piers. Keep the service lamps visible.
export function ravineGrove(seed:number, established:Pine[]) {
  const trees:Pine[]=[], random=randomStream(seed+318)
  for(const [offset,side,height] of [
    [-55,7,12],[-30,10,16],[-9,8,10],[3,13,13],[29,7,11],[54,9,16],[75,8,12],[104,11,15],
    [-50,-9,10],[-22,-8,13],[18,-7,11],[37,-13,17],[50,-8,12],[70,-9,16],[94,-12,18],
  ]) {
    for(let i=0;i<27;i++) {
      const s=offset+(random()-.5)*15,d=side+(random()-.5)*9
      const {position:p,forward:f}=sampleTrack(s)
      const x=p.x-f.z*d,z=p.z+f.x*d,y=riverbank(x,z)
      const h=Math.min(24.2-y,height*(.3+.81*random()**1.8))
      if(y<-.4 || h<3 || Math.abs(d)<4.1+h*.31 || Math.hypot(x-99,z-321)<4)continue
      if(Math.abs(riverbank(x+.53,z-.38)-y)>1.22)continue
      if(serviceLights.some(l=>Math.hypot(l.x-x,l.z-z)<2.15+h*.14))continue
      if(huts.some(([a,b,w])=>Math.hypot(x-a,z-b)<7.2*w+h*.15))continue
      if(established.some(t=>Math.hypot(x-t.x,z-t.z)<.108*(t.h+h)+.39))continue
      if(trees.some(t=>Math.hypot(x-t.x,z-t.z)<.117*(t.h+h)+.52))continue
      trees.push({x,y,z,h})
    }
  }
  return trees
}

export function townPines(seed:number) {
  const houses=townLots(seed)
  const lamps=streetLamps(houses,seed).map(p=>({...p,halfX:.85,halfZ:.85}))
  const occupied=[...houses,...annexLots(houses,seed),...marketLots(houses),...lamps,hall,chapel]
  const rng=randomStream(seed+9), trees:Pine[]=[]
  for(let i=0;i<1700;i++) {
    const x=(rng()-.5)*376,z=rng()*230-122,h=5+10*rng()
    const width=h*.13
    if(inletDistance(x,z)>-width-1.4) continue
    if (Math.abs(x)<5+width||Math.abs(z)<5+width || Math.hypot(x,z)<56+width) continue
    if(occupied.some(lot=>Math.abs(x-lot.x)<lot.halfX+width && Math.abs(z-lot.z)<lot.halfZ+width)) continue
    if(trees.some(tree=>Math.hypot(tree.x-x,tree.z-z)<3.2)) continue
    trees.push({x,y:0,z,h})
  }
  return trees
}

export function createValley({scene,seed}: Context, low:boolean, bankTrees:Pine[]):Part {
  const group = new T.Group()
  group.name = 'Viaduct hamlet'
  const land=shoreMesh(seed)
  const trees=[...grove(seed),...townPines(seed),...bankTrees]
  group.add(harbor(seed,trees))
  // The southern ridge crosses the lower edge of the frame in the first
  // few seconds. Keep these treetops below the coaches on both approaches.
  for (const [x,z,top] of [[38,349,38],[44,352,45],[46,351,41],[51,352,40],[57,351,40],[61,349,38]]) {
    const y=Math.max(riverbank(x,z),heightAt(x,z,seed))
    if(top-y>2)trees.push({x,y,z,h:top-y})
  }
  const houses=new Batch()
  const windows:number[]=[]
  function litCabin(batch:Batch, x:number,y:number,z:number,s:number,angle:number) {
    cabin(batch,x,y,z,s,angle)
    for(const dir of [-1,1]) {
      const dx=s*dir*2.02, dz=s*5.46
      windows.push(x+dx*Math.cos(angle)+dz*Math.sin(angle),y+1.64*s,z+dz*Math.cos(angle)-dx*Math.sin(angle))
    }
  }
  for (const [x,z,scale,angle] of huts) litCabin(houses,x,riverbank(x,z)+.54,z,scale,angle)
  for (const [x,z,scale,angle] of waterside) litCabin(houses,x,elevation(x,z)+.37,z,scale,angle)
  for (const [x,z,y,scale,angle] of fishRow) litCabin(houses,x,y,z,scale,angle)
  chapelOnPoint(houses,windows)
  lookout(houses,windows)
  winterWalk(houses,windows)
  group.add(westHill(seed,trees,houses,litCabin), snowRocks(seed), lanterns(windows,seed))
  trees.push(...ravineGrove(seed,trees))
  const pines=makePines(low?trees.filter((_,idx)=>idx%2===0):trees,seed)
  houses.finish(group,new T.MeshLambertMaterial())
  group.add(land,pines)
  scene.add(group)
  return {dispose(){
    scene.remove(group)
    pines.material.map?.dispose()
    group.traverse(obj=>{
      if (obj instanceof T.InstancedMesh) obj.dispose()
      if (obj instanceof T.Mesh || obj instanceof T.Points) {obj.geometry.dispose();obj.material.dispose()}
    })
  }}
}

function lanterns(windows:number[],seed:number) {
  // Distant pinpricks follow the far mountain contours. Discontinuous lines
  // read as groups of villages rather than a single string of lights.
  const rng=randomStream(seed+617)
  for (const [cx,cz] of [[-488,-169],[-381,-392],[-293,-457],[-40,-506],[215,-459],[416,-299],[475,86]]) {
    for(let j=0;j<47;j++) {
      const x=cx+(rng()-.5)*121,z=cz+(rng()-.5)*61
      const y=heightAt(x,z,seed)
      if(y<1 || y>78) continue
      windows.push(x,y+2+rng()*4,z)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(windows,3))
  const material=new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
      varying float gain;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(2200./max(1.,-p.z),3.5,30.);
        gain=(.35+.55*fract(position.x*.71))*(1.-.45*smoothstep(420.,1000.,-p.z));
      }`,
    fragmentShader:`
      varying float gain;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float halo=.44*pow(max(0.,1.-r),2.6)+.89*exp(-r*r*46.);
        gl_FragColor=vec4(1.,.57,.21,gain*halo);
      }`,
  })
  const lights=new T.Points(geometry,material)
  lights.name='Cabin windows and mountain lights'
  return lights
}

function snowRocks(seed:number) {
  // Fractured basalt shows through the ice at the edge of the channel.
  const rng=randomStream(seed+501)
  const facets=new T.DodecahedronGeometry(1)
  const position=facets.getAttribute('position')
  const colors:number[]=[]
  for (let j=0;j<position.count;j++) {
    const x=position.getX(j),y=position.getY(j),z=position.getZ(j)
    const factor=1+.17*Math.sin(x*8+z*5+y*9)
    position.setXYZ(j,x*factor,y*(1+.17*Math.sin(z*19)),z*factor)
    const cover=T.MathUtils.smoothstep(y+.15*x,.09,.52)
    colors.push(.046+.77*cover,.065+.805*cover,.082+.838*cover)
  }
  facets.computeVertexNormals()
  facets.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const samples:T.Matrix4[]=[]
  const obj=new T.Object3D()
  for(let z=171;z<339;z+=1.25) for (const side of [-1,1]) {
    if (rng()<.2) continue
    const center = channel(z)
    let x=center
    while(Math.abs(x-center)<52 && riverbank(x,z)<-7.5) x+=side*1.15
    if(riverbank(x,z)<-8) continue
    const width=1.1+rng()**2*3.63
    obj.position.set(x+side*(rng()*2-1.2),-8.18,z+rng()*1.5)
    obj.scale.set(width,.42+width*rng()*.58,width*(.42+.6*rng()))
    obj.rotation.set((rng()-.5)*.4,rng()*Math.PI,(rng()-.5)*.4)
    obj.updateMatrix();samples.push(obj.matrix.clone())
  }
  const rocks=new T.InstancedMesh(facets,new T.MeshLambertMaterial({vertexColors:true}),samples.length)
  samples.forEach((m,i)=>rocks.setMatrixAt(i,m))
  return rocks
}

// The small steep-roofed chapel on the eastern point gives the harbour its
// right-hand silhouette as the shot sweeps from the carriages to the cab.
function chapelOnPoint(b: Batch, windows:number[]) {
  const wall=0xb59675, brass=0xce9953, window=0xffcd83
  const {x,z}=bellPoint,base=riverbank(x,z)
  const y=base+.7
  b.box(0x67636c,x,y-4,z,22,8,15)
  b.box(snow,x,y,z,22,.35,15)
  b.box(wall,x+2,y+4.1,z,15,8.2,10)
  b.box(0x6c5c56,x+2,y+.62,z,15.3,1.04,10.3)
  for(const s of [-1,1]) {
    b.box(slate,x+2,y+10.25,z+s*2.85,8.1,.59,16.4,Math.PI/2,s*.76)
    // The wind strips courses of snow off the slate as it crests the nave.
    for(let i=0;i<21;i++) {
      const ridge=.23*Math.sin(i*.67)+.15*Math.cos(i*1.58)
      const length=6.64+ridge+.68*Math.sin(i*.38+s)
      const lift=.5*(8.28-length)
      const tint=[0x8594ab,0x9aadc5,0xb2bdd0,0xa2b1c7][Math.floor(i*.41+1+s)%4]
      b.box(tint,x+2+(i-10)*.778,y+10.61+.69*lift+.035*ridge,z+s*(2.85-.725*lift),length,.26,.79,Math.PI/2,s*.76)
      b.box(0x5a6779,x+2+(i-10)*.778,y+10.55,z+s*2.86,8.2,.065,.05,Math.PI/2,s*.76)
    }
    b.box(timber,x+2,y+7.49,z+s*5.67,16.39,.25,.23)
    for(let i=-1;i<=2;i++) {
      const px=x+2+3.4*i
      b.box(timber,px,y+4.18,z+s*5,1.77,3.76,.33)
      b.box(i===1 ? 0xe59247 : window,px,y+4.18,z+s*5.2,1.34,3.39,.11,0,0,true)
      b.box(brass,px,y+4.18,z+s*5.29,.1,3.42,.08)
      for(const h of [3.59,4.82]) b.box(timber,px,y+h,z+s*5.29,1.34,.087,.08)
      b.box(snow,px,y+2.35,z+s*5.22,1.94,.18,.61)
      b.box(0xbca481,px-1.71,y+3.68,z+s*5.17,.47,7.32,.68)
      b.box(snow,px-1.71,y+7.37,z+s*5.17,.56,.19,.74)
      windows.push(px,y+4.2,z+s*5.38)
    }
  }
  b.box(wall,x+2,y+8.09,z,7.07,7.07,14.97,Math.PI/2,Math.PI/4)
  b.box(snow,x+2,y+13.46,z,16.4,.4,.64)
  const tx=x-7
  b.box(wall,tx,y+7.5,z,6.4,15,6.35)
  for(const side of [-1,1]) {
    for(const o of [-1,1]) {
      b.box(0xe2ceb2,tx+side*3.13,y+7.5,z+o*3.13,.53,15,.53)
      b.box(timber,tx+o*1.12,y+12.86,z+side*3.16,1.48,3.13,.46)
      b.box(window,tx+o*1.12,y+12.86,z+side*3.41,.94,2.66,.12,0,0,true)
      for(const h of [12.26,12.79,13.32]) b.box(timber,tx+o*1.12,y+h,z+side*3.49,1,.14,.11)
    }
    b.box(timber,tx+side*3.2,y+12.86,z,.14,3.13,2.42)
    b.box(window,tx+side*3.33,y+12.86,z,.19,2.66,1.41,0,0,true)
    windows.push(tx,y+12.86,z+side*3.55,tx+side*3.47,y+12.86,z)
  }
  for(const h of [1.04,10.69,14.94]) {
    b.box(0x765337,tx,y+h,z,6.96,.37,6.96)
    b.box(snow,tx,y+h+.26,z,7.1,.15,7.1)
  }
  b.box(slate,tx,y+15.41,z,7.5,.48,7.5)
  b.box(snow,tx,y+15.7,z,7.67,.22,7.67)
  // Narrow standing seams catch snow on the north-west side of the cupola.
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6, dx=Math.cos(a),dz=-Math.sin(a)
    b.box(i%3?0x243143:0x304453,tx+dx*1.66,y+22.1,z+dz*1.66,.42,13.77,1.94,a,.244)
    b.box(i>1&&i<8?0xbccbdd:0x6c6d6b,tx+dx*1.9,y+22.09,z+dz*1.9,.11,13.76,.12,a,.244)
    const frost=.22+.41*(1+Math.cos(2.1*i))
    b.box(snow,tx+dx*(3.4-.12*frost),y+15.98+frost*.45,z+dz*(3.4-.12*frost),.27,.6+frost,1.62,a,.298)
  }
  b.cyl(brass,tx,y+29.6,z,.117,3.01)
  b.oval(brass,tx,y+29.05,z,.37,.4,.37)
  b.box(brass,tx,y+30.3,z,1.44,.14,.16)
  b.box(timber,tx,y+1.88,z+3.3,2.76,3.71,.44)
  b.box(0x86442a,tx,y+1.67,z+3.54,2.17,3.07,.19)
  b.box(timber,tx,y+1.65,z+3.67,.08,3.01,.08)
  for(const sign of [-1,1]) {
    b.box(window,tx+sign*1.84,y+2.48,z+3.6,.25,.51,.23,0,0,true)
    b.box(timber,tx+sign*.84,y+4.04,z+3.97,2.19,.24,1.76,0,-sign*.64)
    b.box(snow,tx+sign*.84,y+4.26,z+3.97,2.24,.23,1.85,0,-sign*.64)
    b.box(brass,tx+sign*.3,y+1.59,z+3.68,.12,.42,.11)
    windows.push(tx+sign*1.84,y+2.48,z+3.77)
  }
}
