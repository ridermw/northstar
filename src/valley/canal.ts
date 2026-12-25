import { canal } from '../coast.ts'

type Place = (x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw?:number,pitch?:number,roll?:number)=>void
type Lantern = (x:number,y:number,z:number,s?:number)=>void

// The post road crosses the old harbour on three segmental arches. The sides
// of the quay and the footings share the fishing pier's geometry batches.
export function buildCanal(box:Place, post:Place, glass:Place, lamp:Lantern, lights:number[]) {
  const stone=0x665e5c, timber=0x56382b, powder=0xe1ebfa, iron=0x262932
  for(const side of [-1,1]) {
    const edge=(z:number)=>side<0?canal(z).west:canal(z).east
    for(let i=0;i<22;i++) {
      const z=58.5+i*3, a=edge(z), b=edge(z+3), yaw=Math.atan2(b-a,3)
      const x=(a+b)/2, span=Math.hypot(b-a,3)+.18
      box(x-side*2,-4.72,z+1.5,5.24,9.4,span,i%4?stone:0x494756,yaw)
      box(x-side*2,.135,z+1.5,5.49,.32,span,powder,yaw)
      if(z<82 || z>88) {
        post(a-side*3.93,.63,z,.16,1.31,.16,iron)
        box(x-side*3.93,1.16,z+1.5,.115,.11,span,iron,yaw)
        box(x-side*3.93,1.25,z+1.5,.15,.09,span,powder,yaw)
        if(i%4===1)lamp(x-side*3.41,.27,z+1.5,.96)
      }
      post(a-side*4.75,-4.5,z,.48,9.12,.48,timber)
      for (const h of [-5.7,-3.7,-1.8])box(x-side*4.63,h,z+1.5,.21,.16,span,0x403b3d,yaw)
    }
  }
  box(23,-4.7,58,36,9.52,4.75,stone)
  box(23,.16,58,36.2,.23,4.83,powder)
  for(let i=0;i<4;i++)lamp(9+i*9,.27,58.6,.84)

  const z=85, {x,west,east}=canal(z), width=east-west, span=(width-6)/3
  const half=span*.5-.69, spring=-6.56, rise=5.16
  box(x,-.61,z,width+.65,1.24,5.24,stone)
  box(x,.05,z,width+.94,.26,5.59,powder)
  for(let j=0;j<4;j++) {
    const px=x+(j-1.5)*span
    box(px,-5.02,z,1.43,8.34,5.11,stone)
    box(px,-7.73,z,2.33,2.47,6.25,0x484249)
    box(px,-6.52,z,2.5,.24,6.4,powder)
    for(const side of [-1,1]) {
      box(px,.19,z+side*2.68,1.26,.93,.85,0x4e4242)
      box(px,.68,z+side*2.68,1.45,.15,.96,powder)
      lamp(px,.75,z+side*2.68,.79)
      if(j===3)continue
      for(let i=0;i<7;i++) {
        const u=(i+.5)/7, x=px+u*span
        post(x,.73,z+side*2.49,.096,1.14,.096,iron)
        const h=.9-.33*Math.sin(u*Math.PI)
        glass(x,h,z+side*2.6,.22,.25,.22,0xffb058)
        if(i%2)lights.push(x,h,z+side*2.71)
      }
    }
  }
  for(const side of [-1,1]) {
    box(x,1.3,z+side*2.49,width,.14,.14,iron)
    box(x,1.42,z+side*2.49,width,.11,.21,powder)
  }
  for(let i=-1;i<=1;i++) {
    const cx=x+i*span
    for(let j=0;j<23;j++) {
      const left=Math.PI*j/23, right=Math.PI*(j+1)/23, a=(left+right)/2
      const dx=half*Math.cos(a), y=spring+rise*Math.sin(a)
      const w=half*(Math.cos(left)-Math.cos(right))
      const h=rise*(Math.sin(right)-Math.sin(left))
      const tint=j%5===0?0xb59a7b:0x96846e
      box(cx+dx,(y-.98)/2,z,w+.075,-y-.98,5.06,stone)
      box(cx+dx,y,z,Math.hypot(w,h)+.04,.51,5.42,tint,0,0,-Math.atan2(h,w))
    }
    for(const side of [-1,1]) {
      glass(cx+side*(half-.68),-5.65,z+2.44,.3,.62,.33,0xffc373)
      lights.push(cx+side*(half-.68),-5.65,z+2.69)
    }
  }
}
