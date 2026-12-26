import { Color } from 'three'
import type { Batch } from '../railway/batch.ts'
import { randomStream } from '../town/layout.ts'
import { bellPoint, riverbank, serviceLights } from './land.ts'
import type { Pine } from './pines.ts'

// The bell path follows the lip of the promontory, crossing two narrow
// gullies on wooden trestles. Each survey point sets the finished deck level.
export const path = [
  [107,192.3,16.6], [104.4,197,15.4], [106,202,14.8], [109,207,13.2],
  [112.6,212,11.7], [118,217,10.31], [124.2,221,8.45], [129,224,6.7],
  [134.1,228,5.5], [138.7,233,5.2], [139.6,239,5.2], [141.2,245,5.7],
  [142.6,251,5.1], [144.5,257,5.7], [148.3,263,6.95],
]

const powder=0xbccde2, beam=0x4c3431, boards=0x835539, iron=0x302d35, brass=0xb87738
export const bellSteps = [
  [bellPoint.x-7,bellPoint.z+7.2,bellPoint.height+.9], [120,183,19.86], [115,185.8,18.37],
  [110.8,188,17.46], path[0],
]
export const stepsToPier = [path[7],[123.5,225.7,3.27],[119.5,226.2,.53],[116.3,230,-2.18],[111,231.7,-4.58],[110,235,-6.36]]

// The lower storehouses stand on their own cribs below the cliff path.
export const fishRow = [
  [94.2,205.2,-3.25,.54,-.38], [99.5,215.1,-4.61,.65,-.72],
  [110.2,223.7,-3.87,.51,-.29], [126.3,235.8,-4.16,.73,-.55],
]

// Lowest deck elevation intersecting the horizontal footprint of a boulder.
export function deckLimit(x:number,z:number,radius:number) {
  let limit=Infinity
  for (const [u,v,y,s,a] of fishRow) {
    const localX=(x-u)*Math.cos(a)-(z-v)*Math.sin(a)
    const localZ=(x-u)*Math.sin(a)+(z-v)*Math.cos(a)
    const dx=Math.max(0,Math.abs(localX)-5.58*s-.82)
    const dz=Math.max(0,-5.57*s-1-localZ,localZ-5.88*s-3.28)
    if (dx*dx+dz*dz<radius*radius)limit=Math.min(limit,y)
  }
  for(const steps of [path,stepsToPier,bellSteps]) for(let i=1;i<steps.length;i++) {
    const [a,b,h]=steps[i-1], [u,v,q]=steps[i]
    const dx=u-a, dz=v-b, l2=dx*dx+dz*dz
    const t=((x-a)*dx+(z-b)*dz)/l2
    const lateral2=(dx*(z-b)-dz*(x-a))**2/l2
    const reach2=(radius+1.2)**2-lateral2
    if(reach2<0)continue
    const span=Math.sqrt(reach2/l2)
    if(t+span<0 || t-span>1)continue
    const lowest=q>h?Math.max(0,t-span):Math.min(1,t+span)
    limit=Math.min(limit,h+(q-h)*lowest)
  }
  return limit
}

export function shelteredTrees(seed:number, huts:number[][]) {
  const r=randomStream(seed+53), trees:Pine[]=[]
  for (let i=0;i<950;i++) {
    const x=90+r()*74,z=163+r()*97,y=riverbank(x,z)
    if(y<-.1 || x>101 && x<127 && z>175 && z<195) continue
    if(Math.abs(x-bellPoint.x)<13 && Math.abs(z-bellPoint.z)<10)continue
    if (Math.abs(riverbank(x+.7,z+.8)-y)>2.3) continue
    if(huts.some(([hx,hz,size])=>Math.hypot(hx-x,hz-z)<7.5*size)) continue
    if(path.some(([px,pz])=>Math.hypot(px-x,pz-z)<4.1)) continue
    if(bellSteps.some(([px,pz])=>Math.hypot(px-x,pz-z)<4.1))continue
    if(trees.some(p=>Math.hypot(p.x-x,p.z-z)<3.3)) continue
    if(x>115 && z<194 && r()<.48) continue
    const h=Math.min(28.2-y,4.3+14*r()**1.82,x<129&&z>187&&z<220?8.8:21)
    if(h>4)trees.push({x,y,z,h})
  }
  return trees
}

function lantern(b: Batch, lights:number[], x:number, y:number, z:number, scale:number) {
  b.cyl(iron,x,y+1.33*scale,z,.102*scale,2.86*scale)
  b.cyl(beam,x,y+.51*scale,z,.183*scale,1.1*scale)
  for (const level of [1.01,2.56,2.78,3.45]) b.cyl(brass,x,y+level*scale,z,.24*scale,.084*scale)
  b.box(0xffda8b,x,y+3.12*scale,z,.52*scale,.72*scale,.52*scale,0,0,true)
  b.box(iron,x,y+3.49*scale,z,.68*scale,.13*scale,.68*scale)
  b.oval(powder,x,y+3.62*scale,z,.42*scale,.17*scale,.4*scale)
  lights.push(x,y+3.12*scale,z)
}

function boardwalk(b:Batch, lights:number[], steps:number[][], width:number, interval:number) {
  const color=new Color()
  const amber=new Color(0xffad51)
  for (let k=1;k<steps.length;k++) {
    const [a,c,h]=steps[k-1], [u,v,q]=steps[k]
    const length=Math.hypot(u-a,v-c), yaw=Math.atan2(c-v,u-a)
    const nx=(c-v)/length, nz=(u-a)/length
    const rise=q-h, n=Math.max(2,Math.ceil(Math.abs(rise)/.24))
    for(let j=0;j<n;j++) {
      const f=(j+.5)/n, x=a+(u-a)*f,z=c+(v-c)*f,y=h+rise*f
      b.box(boards,x,y-.24,z,length/n+.09,.41,width+.15,yaw)
      const distance=length*(k%interval===0 ? f : 1-f)
      color.setHex(powder).lerp(amber,.94/(1+(distance/3.3)**2)).multiplyScalar(1+.32/(1+distance**2))
      b.box(color.getHex(),x,y-.014,z,length/n+.065,.108,width,yaw)
    }
    for(const side of [-1,1]) {
      const dx=side*nx*width*.48,dz=side*nz*width*.48
      const x=(a+u)/2+dx,z=(c+v)/2+dz, y=(h+q)/2
      const tilt=Math.atan2(rise,length)
      b.box(beam,x,y-.58,z,Math.hypot(length,rise)+.17,.49,.24,yaw,tilt)
      const lower=Math.max(-9,Math.min(h-1.2,riverbank(a+dx,c+dz)-.93))
      b.cyl(beam,a+dx,(h+1.14+lower)/2,c+dz,.129,h+1.14-lower)
      if(k===steps.length-1) {
        const foot=Math.max(-9,Math.min(q-1.2,riverbank(u+dx,v+dz)-.93))
        b.cyl(beam,u+dx,(q+1.14+foot)/2,v+dz,.129,q+1.14-foot)
      }
      if(steps===path && side>0 && k===8)continue
      for(const level of [.5,1.07]) b.box(beam,x,y+level,z,Math.hypot(length,rise)+.15,.105,.12,yaw,tilt)
      b.box(powder,x,y+1.143,z,Math.hypot(length,rise)+.12,.059,.132,yaw,tilt)
      if(side>0&&k%interval===0)lantern(b,lights,a+dx,h,c+dz,1.09)
    }
  }
}

function fishLanding(b:Batch,lights:number[],plot:number[],index:number) {
  const [x,z,y,scale,theta]=plot
  const c=Math.cos(theta),s=Math.sin(theta)
  const u=(a:number,d:number)=>x+a*c+d*s, v=(a:number,d:number)=>z-a*s+d*c
  const w=5.58*scale+.82, front=5.88*scale+3.28, back=-5.57*scale-1
  const mid=(front+back)*.5, span=front-back
  b.box(0x443937,u(0,mid),y-.7,v(0,mid),2*w,.89,span,theta)
  b.box(powder,u(0,mid),y-.2,v(0,mid),2*w+.08,.28,span+.14,theta)
  for(let j=0;j<5;j++) {
    const a=(j-2)*.47*w, px=u(a,front),pz=v(a,front)
    b.cyl(beam,px,(y-8.9)*.5,pz,.21,10.5+y)
    b.cyl(powder,px,y+.84,pz,.25,.18)
    b.box(0x72503c,u(a,front+.19),y-.5,v(a,front+.19),w*.45,.43,.18,theta)
    if(j===1 || j===3) {
      b.box(0xffad58,px,y-.31,pz,.28,.19,.44,theta,0,true)
      lights.push(u(a,front+.26),y-.27,v(a,front+.26))
    }
  }
  for(const sign of [-1,1]) {
    const side=sign*(w-.19), depth=front-(index%2?2.98:1)
    for(let j=0;j<4;j++) {
      const d=back+.15+j*span/4
      b.cyl(beam,u(side,d),(y-9.1)*.5,v(side,d),.185,9.3+y)
    }
    if(sign===(index%2?-1:1))lantern(b,lights,u(side,depth),y,v(side,depth),.85)
    const px=u(side*.57,front-1.35), pz=v(side*.57,front-1.35)
    b.box(boards,px,y+.43,pz,.99,.88,.96,theta+.08*sign)
    b.box(powder,px,y+.94,pz,1.04,.14,1,theta+.08*sign)
  }
}

export function winterWalk(b: Batch,lights:number[]) {
  for(const {x,y,z,scale} of serviceLights) {
    lantern(b,lights,x,y,z,scale)
    b.oval(0xd39962,x,y+.04,z,.82,.28,.74)
    b.oval(0x60473c,x,y+.2,z,.41,.31,.39)
  }
  for (const [i,lot] of fishRow.entries())fishLanding(b,lights,lot,i)
  boardwalk(b,lights,path,2.36,2)
  boardwalk(b,lights,bellSteps,2.36,2)
  boardwalk(b,lights,stepsToPier,2.06,2)
  b.box(beam,109,-6.72,239,5.3,.54,12)
  b.box(powder,109,-6.405,239,5.34,.13,12.17)
  for (const side of [-1,1]) for(let j=0;j<=4;j++) {
    const x=109+side*2.58, z=233.14+j*2.94
    b.cyl(beam,x,-7.4,z,.19,3.84)
    b.cyl(powder,x,-5.45,z,.23,.14)
  }
  lantern(b,lights,109,-6.36,244.5,1.16)
  // A low net shed at the foot of the steps leaves the head of the jetty open.
  b.box(0x783428,109,-5.19,239.7,3.31,2.56,4.08)
  for(const side of [-1,1]) {
    b.box(powder,109+side*.97,-3.35,239.7,2.46,.32,4.84,0,-side*.63)
    b.box(beam,109+side*1.59,-5.13,241.78,.17,2.42,.19)
    b.box(0xffbd6c,109+side*1.68,-4.93,239.6,.095,1.13,1.75,0,0,true)
    lights.push(109+side*1.8,-4.93,239.6)
  }
  b.box(beam,109,-5.12,241.86,1.25,2.47,.26)
  b.box(0xffca76,109,-4.67,242.02,.74,.74,.1,0,0,true)
}
