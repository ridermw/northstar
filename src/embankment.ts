import * as T from 'three'
import type {Context,Part} from './core/types'
import {BRIDGE_HALF,routeLength,sampleTrack} from './railway/route.ts'
import {Batch} from './railway/batch.ts'
import {randomStream} from './town/layout.ts'
import {surface} from './materials.ts'
import {railDistance} from './environment/index.ts'
import type {Pine} from './valley/pines.ts'

// Offset is negative on the town-facing side of the return line. Set the
// first few metres to the surveyed rail bed before blending into the coast.
export function slope(s:number, offset:number, station:boolean) {
  const d=Math.abs(offset)
  const end=Math.min(s,routeLength-2*BRIDGE_HALF-s)
  const taper=1-T.MathUtils.smoothstep(end,0,18+d*.5)
  const rock=Math.sin(s/13+d/9)*3.6+Math.cos(s/6+d/19)*1.8+Math.sin(s*.76+d)*.75
  let y=29.22
  if (d>4) {
    const inner=offset<0
    const width=inner ? 90+9*Math.sin(s/38)+7*Math.cos(s/12) : 77+13*Math.cos(s/26)+10*Math.sin(s/31)
    const ridge=inner ? 2+7*Math.sin(s/62)+6*Math.cos(s/17) : -8
    const shoulder=station?22:4
    const u=T.MathUtils.smoothstep(d,shoulder,width)
    const spurs=(ridge+rock)*Math.sin(u*Math.PI)
    y-=44*u-spurs
    if(!inner) y=Math.min(27.8, y - 3.2*Math.sin(Math.min(d/45,1)*Math.PI))
  }
  return y-45*taper
}

// The north shore follows the actual rail alignment so the train has a
// continuous snow bed even as the track rounds the far bends.
export function createEmbankment({scene,seed}:Context, groves:Pine[]):Part {
  const bank = new T.Group()
  bank.name='Northern shore'
  const random=randomStream(seed+9)
  const positions:number[]=[],colors:number[]=[],indices:number[]=[],uv:number[]=[]
  const color=new T.Color()
  const length=routeLength-2*BRIDGE_HALF
  const rows=Math.ceil(length/3.25)
  const offsets=[-110,-100,-90,-80,-73,-65,-57,-49,-41,-34,-27,-21,-14,-8,-4,0,4,8,14,22,33,44,58,77,92,106]
  const stride=offsets.length
  for(let i=0;i<=rows;i++) {
    const s=i*length/rows
    const {position:p,forward:f}=sampleTrack(BRIDGE_HALF+s)
    for(let j=0;j<stride;j++) {
      const offset=offsets[j],d=Math.abs(offset)
      const station=p.z<=-259&&Math.abs(p.x)<62&&offset<=0
      const y=slope(s,offset,station)
      const x=p.x-offset*f.z, z=p.z+offset*f.x
      positions.push(x,y,z)
      uv.push((x+.23*z)/8,(-z+.23*x)/8)
      const forest=.45+.34*Math.sin(s/23+d/18)+.14*Math.sin(s/7-d/13)
      const shade=offset<-5 ? .63-.45*forest : .69+.14*forest
      color.setHex(y<0 && d>33 ? 0x566174 : 0xc9d6ec).multiplyScalar(shade*(.75+.25*random()))
      colors.push(color.r,color.g,color.b)
      const k=i*stride+j
      if (i&&j) indices.push(k-stride-1,k-1,k,k,k-stride,k-stride-1)
      if(y>-.5 && (!station || d>32) && (offset<-7 || offset>47) && random()<forest+.24) {
        const height=7+random()**1.5*17
        const px=x+random()*2-1,pz=z+random()*2-1
        // The channel funnels wind over this cut. Shorten the exposed tops but
        // keep dense pockets of full-height timber in the lee of each shoulder.
        const wind=T.MathUtils.smoothstep(-pz,165,208)*T.MathUtils.smoothstep(px,38,72)*
          (1-T.MathUtils.smoothstep(px,171,218))
        const limit=29.8+1.6*Math.sin(px/9+pz/17)+.85*Math.cos(px/4-pz/3)
        const h=T.MathUtils.lerp(height,Math.min(height,limit-y+1.3),wind)
        // The tallest cutouts project a third of their height to each side.
        // Include the lean of the three crossed planes on the inside bends.
        if(h>2.3 && railDistance(px,pz)>4.65+.37*h) groves.push({x:px,y:y-1.3,z:pz,h})
      }
    }
  }
  const land=new T.BufferGeometry()
  land.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  land.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  land.setIndex(indices);land.computeVertexNormals()
  const snowfield=surface('powder')
  if(snowfield) land.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const bankMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  if(snowfield) {
    bankMaterial.map=snowfield.color
    bankMaterial.color.setScalar(2.28)
    bankMaterial.normalMap=snowfield.normal
    bankMaterial.normalScale.setScalar(.47)
    bankMaterial.aoMap=snowfield.arm
    bankMaterial.aoMapIntensity=.19
  }
  bank.add(new T.Mesh(land,bankMaterial))
  const station=new Batch()
  const platform = new T.Group()
  platform.name = 'Northstar station'
  bank.add(platform)
  const timber=0x8e4933, paint=0xefd399, snow=0xf2fbff
  const iron=0x252935, copper=0xc3804e, patina=0x396264, fir=0x175242
  const sides=[-1,1], tau=Math.PI*2
  const enamel = new T.MeshPhongMaterial({color:new T.Color(1.67,1.36,1.12),specular:0x493829,shininess:24})
  station.box(0x625856,0,29.76,-252,110,2.1,10)
  station.box(0xc7c2bc,0,30.89,-252,110,.21,10)
  // The waiting area sees most of the foot traffic. Keep the raised white
  // safety strip visible and the passenger contacts just above this surface.
  const tracks=surface('tracks')
  if(tracks) {
    const deck=new T.PlaneGeometry(109.74,9.39,80,6).rotateX(-Math.PI/2)
    const points=deck.getAttribute('position'),uvs=deck.getAttribute('uv')
    const shades=[]
    for(let i=0;i<points.count;i++) {
      const x=points.getX(i),z=points.getZ(i)
      uvs.setXY(i,(x+.34*z+.23*Math.cos(z*.87+x*.31))/6.6,(-z+.25*x+.13*Math.cos(x*.9))/6.6)
      const wall=1-.39*T.MathUtils.smoothstep(z,1,4.7)
      const arcade=1-.27*Math.exp(-((Math.sin(x*Math.PI/6)/.3)**2)-((z+1.6)**2)/2)
      const warm=.46*Math.exp(-((z+2.9)**2)/4)*(.5-.5*Math.cos(x*Math.PI/3))
      shades.push(wall*arcade+warm,wall*arcade+.41*warm,wall*arcade+.12*warm)
    }
    deck.setAttribute('color',new T.Float32BufferAttribute(shades,3))
    const packed=new T.Mesh(deck,new T.MeshStandardMaterial({map:tracks.color,normalMap:tracks.normal,
      normalScale:new T.Vector2(.89,.89),aoMap:tracks.arm,roughnessMap:tracks.arm,
      vertexColors:true,roughness:.92,color:new T.Color(.94,.88,.87),polygonOffset:true,
      polygonOffsetFactor:-.3,polygonOffsetUnits:-.6}))
    packed.name='Packed platform snow'
    packed.position.set(0,30.996,-251.76)
    bank.add(packed)
  }
  station.box(snow,0,31,-256.75,110,.12,.51)
  for (let x=-54.5;x<55;x++) {
    station.box(Math.floor(x)%2?0xb7aca1:0xa79b93,x,30.69,-257.01,.96,.35,.11)
    if(random()<.38) station.oval(snow,x,31.04,-256.68,.36+random()*.69,.04+random()*.1,.27+random()*.26)
  }

  // The ticket hall sits behind the lower, open-sided platform roof.
  station.box(timber,0,34.5,-244,46,11,9)
  for(const dir of sides) {
    const wall=-244+dir*4.52
    for(let i=-8;i<=8;i++) {
      const x=i*2.6
      for(const y of [33.2,37.6]) {
        const door=y<35&&i%4===0
        if(door) station.box(patina,x,32.8,wall,2.18,3.64,.25)
        station.box(paint,x,y,wall+dir*.12,1.79,2.61,.16)
        station.box([0xffc16c,0xe8853d,0xffda93][(i+9)%3],x,y,wall+dir*.23,1.51,2.31,.1,0,0,true)
        station.box(timber,x,y,wall+dir*.31,.09,2.36,.1)
        station.box(timber,x,y+.4,wall+dir*.31,1.56,.09,.1)
        station.box(copper,x,y-1.32,wall+dir*.21,1.99,.13,.54)
      }
      station.box(0x51271d,x+1.25,35.5,wall,.19,8.89,.35)
    }
    station.box(paint,0,39.4,wall,46.4,.27,.37)
    for (let k=0;k<4;k++) {
      const x=dir*22.99
      station.box(0x60281e,x,34.82,-247.8+k*2,.24,9.71,.14)
      for(const y of [33.2,37.55]) {
        station.box(paint,x,y,-246.8+k*2,.27,2.54,1.46)
        station.box(0xffb95d,x+dir*.16,y,-246.8+k*2,.08,2.29,1.23,0,0,true)
        station.box(timber,x+dir*.21,y,-246.8+k*2,.1,2.31,.1)
        station.box(timber,x+dir*.21,y+.33,-246.8+k*2,.1,.11,1.31)
      }
    }
    const chimney=dir*16
    station.box(0x823e2b,chimney,41.83,-244,1.36,3.3,1.28)
    station.box(copper,chimney,43.43,-244,1.67,.35,1.49)
    station.box(snow,chimney,43.68,-244,1.72,.19,1.58)
    for(const side of sides) station.cyl(iron,chimney+side*.35,43.95,-244,.24,.57)
  }
  for(let i=0;i<9;i++) station.box(timber,0,40.05+i*.21,-244,46,.24,9.05-i)
  for(const side of sides) {
    const z=-244+side*2.68
    station.box(patina,0,40.99,z,5.89,.34,47.8,Math.PI/2,side*.39)
    station.box(snow,0,41.25,z,5.94,.26,47.91,Math.PI/2,side*.39)
    station.box(copper,0,39.91,-244+side*5.38,47.94,.29,.22)
    const eave=-252+side*2.44
    station.box(patina,0,36.57,eave,4.99,.19,90,Math.PI/2,side*.137)
    station.box(snow,0,36.76,eave,4.99,.21,90.05,Math.PI/2,side*.137)
    station.box(timber,0,36.05,-252+side*4.88,90,.42,.29)
    station.box(copper,0,36.23,-252+side*4.94,90.16,.13,.29)
    station.box(paint,0,35.87,-252+side*4.95,89.99,.063,.21)
  }
  station.cyl(copper,0,37.13,-252,.12,90.25,'x')
  // Amber pools and halos share a single draw, without extra scene lights.
  const poolPoints:number[]=[],poolColors:number[]=[],poolFaces:number[]=[]
  function glow(x:number,y:number,z:number,halo:boolean) {
    const count=16
    const first=poolPoints.length/3
    poolPoints.push(x,y,z)
    poolColors.push(1,.49,.17,halo ? .45 : .34)
    for(let ring=1;ring<=4;ring++) {
      const r=ring/4
      for(let j=0;j<count;j++) {
        const a=tau*j/count, i=poolPoints.length/3
        const dx=Math.cos(a)*r, dy=Math.sin(a)*r
        if(halo) poolPoints.push(x+dx,y+dy,z)
        else poolPoints.push(x+dx*3.8,y,z+dy*(dy>0?4.2:1.44))
        poolColors.push(1,.49,.17,halo ? .45*(1-r)**3 : .34*(1-r*r)**3)
        const next=j===count-1?i-count+1:i+1
        if(ring===1) poolFaces.push(first,i,next)
        else poolFaces.push(i-count,i,next,next,next-count,i-count)
      }
    }
  }
  function lamp(x:number,z:number,y:number,standing=false) {
    if(standing) {
      station.cyl(iron,x,31.44,z,.19,.88)
      station.cyl(patina,x,32.66,z,.091,2.96)
      for(const h of [31.12,31.81,33.76]) station.cyl(copper,x,h,z,.217,.079)
      station.oval(snow,x,y+.405,z,.342,.113,.342)
    } else station.cyl(iron,x,y+.82,z,.044,1.13)
    station.cyl(patina,x,y+.32,z,.32,.12)
    station.cyl(copper,x,y+.22,z,.265,.07)
    station.box(0xffcd7a,x,y-.04,z,.37,.49,.37,0,0,true)
    station.box(0xfff1bc,x,y-.02,z-.19,.21,.36,.018,0,0,true)
    for(const u of sides) for(const v of sides) station.box(iron,x+u*.19,y-.03,z+v*.19,.036,.55,.036)
    station.cyl(copper,x,y-.32,z,.28,.09)
    station.oval(iron,x,y-.43,z,.08,.14,.08)
    glow(x,standing ? 31.058 : 31.014,z,false)
    glow(x,y,z-.255,true)
  }
  for(const side of sides) {
    lamp(side*50.5,-254.52,34.44,true)
    station.box(snow,side*50,31.018,-252,10,.057,9.84)
    for(let j=0;j<=8;j++) {
      const x=side*(44+j*1.35)
      station.box(patina,x,31.66,-248,.135,1.31,.135)
      station.oval(copper,x,32.39,-248,.113,.14,.113)
    }
    for(const h of [31.4,32.2]) station.box(iron,side*49.39,h,-248,10.9,.08,.08)
    station.box(snow,side*49.39,32.273,-248,10.93,.071,.11)
  }
  for(let i=-7;i<=7;i++) {
    const x=i*6
    for(const z of [-253.95,-249.56]) {
      station.box(timber,x,33.5,z,.3,5,.3)
      station.box(patina,x,31.52,z,.46,1.03,.46)
      for(const y of [31.15,32.06,34.51,35.72]) station.box(copper,x,y,z,.48,.13,.48)
      station.box(paint,x,35.86,z,.61,.26,.61)
      for(const side of sides) {
        station.box(timber,x+side*.69,35.17,z,2.07,.2,.24,0,side*.85)
        station.box(copper,x+side*.77,35.59,z,.082,.71,.09)
      }
    }
    station.box(timber,x,36,-252,.32,.33,9.67)
    station.box(copper,x,36.02,-256.99,.34,.57,.18)
    if(i%3===0) {
      station.cyl(copper,x-.23,33.52,-254.12,.068,4.96)
      for(const h of [32.44,34.06,35.45]) station.cyl(iron,x-.23,h,-254.12,.088,.091)
    }
    if(i<7) {
      lamp(x+3,-255.25,35.05)
      for(let j=0;j<15;j++) {
        const u=(j+.5)/15, dx=x+6*u, y=35.91-.47*Math.sin(Math.PI*u)
        station.oval(j%3?fir:0x2c6650,dx,y,-257.09,.346,.13+random()*.058,.16)
        if(j%3===1) station.box(j===7?0xf3311a:0xffc062,dx,y-.103,-257.22,.092,.1,.098,0,.5,true)
        if(random()<.31) station.oval(snow,dx,y+.109,-257.1,.21,.055,.13)
      }
    }
  }
  const pools=new T.BufferGeometry()
  pools.setAttribute('position',new T.Float32BufferAttribute(poolPoints,3))
  pools.setAttribute('color',new T.Float32BufferAttribute(poolColors,4))
  pools.setIndex(poolFaces)
  platform.add(new T.Mesh(pools,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})))
  function cart(x:number,z:number) {
    station.box(timber,x,31.67,z,2.64,.17,1.26)
    station.box(copper,x,31.75,z,2.69,.055,1.31)
    for(const side of sides) {
      for(const end of sides) {
        const wheel=x+end*.91
        station.hoop(iron,wheel,31.34,z+side*.59,.326)
        station.cyl(copper,wheel,31.34,z+side*.59,.085,.13,'z')
        for(let i=0;i<4;i++) station.box(timber,wheel,31.34,z+side*.59,.64,.037,.052,0,i*Math.PI/4)
        station.box(patina,x+end*1.27,32.11,z+side*.55,.071,.95,.071)
      }
      station.cyl(iron,x+side*1.27,32.57,z,.053,1.21,'z')
      for(let i=0;i<(side===1?2:1);i++) {
        const h=32.006+i*.476,cx=x+.58*side+i*.11
        station.box(i?0x9b4934:side>0?0x6a3928:0x43615b,cx,h,z,.99,.455,.86)
        for(const j of sides) station.box(0xd6a867,cx+j*.32,h,z,.065,.47,.877)
        station.box(copper,cx,h,z-.438,.17,.089,.021)
      }
    }
  }
  for(const side of sides) {
    for(const x of [9,27,39]) cart(side*x,-252.67)
    for(const x of [3,15,21,33]) {
      for(let j=0;j<3;j++) {
        station.box(timber,side*x,31.53,-253.8+j*.19,3.13,.107,.165)
        station.box(timber,side*x,31.84+j*.19,-253.3,3.13,.154,.11)
      }
      for(const end of sides) {
        station.box(iron,side*x+end*1.21,31.55,-253.29,.11,1.1,.14)
        station.box(iron,side*x+end*1.21,31.27,-253.76,.11,.55,.14)
      }
    }
  }

  // Original lettering built from straight strokes, viewed from the north.
  const letters:Record<string,number[][]>={
    N:[[0,0,0,1],[0,1,1,0],[1,0,1,1]], O:[[0,0,0,1],[0,1,1,1],[1,1,1,0],[1,0,0,0]],
    R:[[0,0,0,1],[0,1,1,1],[1,1,1,.5],[1,.5,0,.5],[.45,.5,1,0]], T:[[0,1,1,1],[.5,1,.5,0]],
    H:[[0,0,0,1],[0,.5,1,.5],[1,0,1,1]], S:[[1,1,0,1],[0,1,0,.5],[0,.5,1,.5],[1,.5,1,0],[1,0,0,0]],
    A:[[0,0,.5,1],[.5,1,1,0],[.2,.42,.8,.42]],
  }
  for(const side of sides) {
    const x=side*30
    station.box(copper,x,37.06,-256.66,8.54,1.62,.24)
    station.box(0x153936,x,37.06,-256.8,8.29,1.41,.11)
    station.box(snow,x,37.93,-256.68,8.61,.17,.37)
    Array.from('NORTHSTAR').forEach((letter,i)=>{
      for(const [u,v,s,t] of letters[letter]) {
        const dx=(u-s)*.52,dy=(t-v)*.84
        station.box(0xffdb92,x+(4-i)*.877+(.5-(u+s)/2)*.52,36.64+(v+t)*.42,-256.876,
          Math.hypot(dx,dy)+.066,.089,.043,0,Math.atan2(dy,dx),true)
      }
    })
  }
  station.finish(platform,enamel)

  // Turn the dial toward the outside of the westbound line. Its ivory face
  // is backlit, keeping the hour indices legible against the night sky.
  const clock=new T.Group(), dial=new Batch()
  clock.name='Platform clock'
  clock.position.set(0,38.18,-255.22)
  clock.rotation.y=-Math.PI*.79
  platform.add(clock)
  dial.box(patina,0,-1.32,-.12,2.11,.97,.61)
  dial.box(copper,0,-1.59,-.12,2.41,.18,.75)
  dial.cyl(iron,0,0,0,1.58,.48,'z')
  dial.hoop(copper,0,0,.233,1.49)
  dial.hoop(patina,0,0,.265,1.363)
  dial.oval(snow,0,1.51,0,.81,.13,.35)
  dial.cyl(copper,0,1.7,0,.064,.52)
  dial.oval(copper,0,1.95,0,.13,.17,.13)
  const face=new T.Mesh(new T.CylinderGeometry(1.32,1.32,.062,48),new T.MeshBasicMaterial({color:0xffdf9a}))
  face.rotation.x=Math.PI/2
  face.position.z=.267
  clock.add(face)
  for(let j=0;j<60;j++) {
    const hour=j%5===0,a=tau*j/60,r=hour?1.083:1.195
    dial.box(iron,r*Math.sin(a),r*Math.cos(a),.317,hour ? .097 : .034,hour ? .29 : .097,.034,0,-a)
  }
  for(const [angle,length,width] of [[-tau/12,.72,.132],[tau/6,1.01,.087]]) {
    dial.box(iron,Math.sin(angle)*length*.43,Math.cos(angle)*length*.43,.362,width,length*1.14,.05,0,-angle)
  }
  dial.cyl(copper,0,0,.418,.126,.095,'z')
  dial.finish(clock,enamel,36)
  scene.add(bank)
  return {dispose(){
    scene.remove(bank)
    bank.traverse(obj=>{
      if (obj instanceof T.InstancedMesh) obj.dispose()
      if (obj instanceof T.Mesh) {obj.geometry.dispose();obj.material.dispose()}
    })
  }}
}
