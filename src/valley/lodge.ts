import type { Batch } from '../railway/batch.ts'

// The lookout and the three gables face the ridge across the water.
const x=-226, z=15, yaw=.65, c=Math.cos(yaw), s=Math.sin(yaw)
export const terraceHeight=43.1

export function terraceDistance(px:number,pz:number) {
  const u=(px-x)*c-(pz-z)*s, v=(px-x)*s+(pz-z)*c
  return Math.hypot(Math.max(0,Math.abs(u)-20),Math.max(0,Math.abs(v)-8.5))
}

export function lookout(b:Batch,lights:number[]) {
  const wall=0x82574b, stone=0x60565a, plaster=0xb39271, frame=0x402b2c
  const slate=0x202838, frost=0xa3b6d1, dark=0x172335, brass=0xb68c51
  const px=(u:number,v:number)=>x+c*u+s*v
  const pz=(u:number,v:number)=>z+c*v-s*u
  function box(color:number,u:number,h:number,v:number,w:number,height:number,d:number,roll=0,lit=false,turn=0) {
    b.box(color,px(u,v),terraceHeight+h,pz(u,v),w,height,d,yaw+turn,roll,lit)
  }
  function window(u:number,h:number,v:number,sign:number,light:number) {
    box(frame,u,h,v,1.5,2.26,.28)
    box(light||dark,u,h,v+.16*sign,1.12,1.92,.09,0,!!light)
    box(frame,u,h+.34,v+.24*sign,1.19,.098,.08)
    box(frost,u,h-1.11,v+.18*sign,1.65,.12,.45)
    if(light && h<4)lights.push(px(u,v+sign*.42),terraceHeight+h,pz(u,v+sign*.42))
  }
  function wing(u:number,v:number,w:number,h:number,d:number,rise:number,paint:number) {
    box(stone,u,-1.6,v,w+.45,5.1,d+.48)
    box(paint,u,.44+h/2,v,w,h,d)
    for(const level of [1,h+.4]) box(frame,u,level,v,w+.24,.28,d+.24)
    for(let i=0;i<10;i++)box(paint,u,h+.43+(i+.5)*rise/10,v,w*(1-i*.1),rise*.11,d-.06)
    const pitch=Math.atan(2*rise/w),roof=Math.hypot(w/2,rise)
    for(const sign of [-1,1]) {
      const rx=u+sign*(w/4+.21)
      box(slate,rx,h+rise*.5+.34,v,roof+1.22,.41,d+1.6,-pitch*sign)
      box(frost,rx,h+rise*.5+.72,v,roof+1.24,.33,d+1.66,-pitch*sign)
      box(frame,u+sign*(w*.5-.09),h/2+.5,v,.37,h,d+.18)
      for(const side of [-1,1])for(const level of [2.53,h-1.26]) {
        const lit=level<4?sign*side===1||u>7:sign*side===-1 && u<12
        window(u+w*.237*side, level, v+sign*d*.5, sign,lit ? (level<4?0xffcb87:0xe09656):0)
      }
      box(frame,u,h+1.34,v+sign*d*.5,1.12,1.51,.17)
      box(u>0?0xffbc72:dark,u,h+1.34,v+sign*(d*.5+.12),.78,1.22,.12,0,u>0)
      // Only the outer walls have windows; the hall joins the inner walls.
      if ((sign<0 && u<0) || (sign>0 && u>7)) for(const off of [-.27,0,.27]) {
        box(frame,u+sign*w/2,3.2,v+d*off,.24,3.12,1.69)
        box(off?dark:0xe09055,u+sign*(w/2+.14),3.2,v+d*off,.12,2.71,1.32,0,!off)
      }
    }
    box(stone,u+w*.28,h+rise*.77,v-2,1.46,4.54,1.27)
    box(frost,u+w*.28,h+rise*.77+2.3,v-2,1.67,.34,1.49)
  }
  // The low connecting hall runs at right angles to the gables.
  box(stone,0,-1.52,0,40.4,3.75,16.4)
  box(frost,0,.43,0,40.56,.26,16.52)
  box(wall,-1,3.2,-2,30,5.58,6)
  for(const side of [-1,1]) {
    box(slate,-1,7.04,-2+1.71*side,4.18,.36,30.6,side*.57,false,Math.PI/2)
    box(frost,-1,7.31,-2+1.71*side,4.24,.19,30.72,side*.57,false,Math.PI/2)
  }
  wing(-14,-.4,8.7,6.3,10.8,4.15,wall)
  wing(4.6,.13,9.11,7.21,12.77,4.4,plaster)
  wing(14.45,-1.62,7.69,8.52,10.16,3.65,wall)
  for(const u of [-8.29,-.97]) window(u,2.78,1.06,1,0xffbf6f)
  const tower=-4.72
  box(stone,tower,7,1.9,5.54,14,5.68)
  box(plaster,tower,12.25,1.9,5.66,4.32,5.81)
  for(const h of [.82,10.3,14.2]) {
    box(frame,tower,h,1.9,6.13,.45,6.24)
    box(frost,tower,h+.29,1.9,6.18,.18,6.31)
  }
  for(const sign of [-1,1]) {
    for(const side of [-1,1]) {
      window(tower+.91*side,12.26,1.9+sign*2.92,sign,side<0?0xffc678:0xe5a969)
      box(frame,tower+sign*2.89,12.25,1.9+.92*side,.19,2.74,1.22)
      box(0xf7ba73,tower+sign*3.02,12.25,1.9+.92*side,.14,2.22,.81,0,true)
    }
    for(const level of [4.3,7.8]) window(tower,level,1.9+sign*2.85,sign,level<5?0xe89b5e:0)
  }
  // Four steep faces and a brass weather vane, seen in profile from the train.
  for(let i=0;i<18;i++) {
    const w=6.97*(1-i/18)
    box(slate,tower,14.55+i*.43,1.9,w,.45,w)
    box(frost,tower-w*.22,14.77+i*.43,1.9-w*.46,w*.54,.1,w*.17)
  }
  box(brass,tower,22.62,1.9,.14,2.47,.14)
  box(brass,tower+.52,23.23,1.9,1.11,.39,.12)
}
