import * as T from 'three'
import type {Context,Part} from './core/types'
import {BRIDGE_HALF,routeLength,sampleTrack} from './railway/route'
import {Batch} from './railway/batch'

// The north shore follows the actual rail alignment so the train has a
// continuous snow bed even as the track rounds the far bends.
export function createEmbankment({scene,seed}:Context):Part {
  const bank = new T.Group()
  bank.name='Northern shore'
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const positions:number[]=[],colors:number[]=[],indices:number[]=[]
  const trees:T.Matrix4[]=[], pine=new T.Object3D()
  const color=new T.Color()
  const length=routeLength-2*BRIDGE_HALF
  const rows=Math.ceil(length/3.25)
  const offsets=[-87,-69,-54,-41,-30,-21,-14,-8,-4,0,4,8,14,22,33,44,58,77,92]
  const stride=offsets.length
  for(let i=0;i<=rows;i++) {
    const s=i*length/rows
    const {position:p,forward:f}=sampleTrack(BRIDGE_HALF+s)
    const end=Math.min(s,length-s)
    for(let j=0;j<stride;j++) {
      const offset=offsets[j],d=Math.abs(offset)
      const station=p.z<=-259&&Math.abs(p.x)<62&&offset<=0
      const width=65+11*Math.sin(s/31)+9*Math.cos(s/19)+7*Math.sin(s/9)
      const relief=Math.sin(s/16+d/9)*3+Math.cos(s/8+d/21)*1.5+random()*1.1
      let y=d<=4?29.22:29.2+(relief+(offset<0?4:-6))*Math.min(1,(d-4)/14)
      if(offset>4) y=Math.min(27.8,y)
      if(station&&d>4&&d<=22) y=29
      y-=45*T.MathUtils.smoothstep(d,width*.38,width)
      y-=45*(1-T.MathUtils.smoothstep(end,0,24+d*.4))
      const x=p.x-offset*f.z, z=p.z+offset*f.x
      positions.push(x,y,z)
      const rock=y<18 && d>21
      color.setHex(rock?0x576477:0xcbdaed).multiplyScalar(.52+.48*random())
      colors.push(color.r,color.g,color.b)
      const k=i*stride+j
      if (i&&j) indices.push(k-stride-1,k-1,k,k,k-stride,k-stride-1)
      if(y>1 && !station && (offset<-7 || offset>42) && random()>.39) {
        const h=6+random()*13
        pine.position.set(x+random()*2-1,y-2,z+random()*2-1)
        pine.scale.set(h*.42,h,h*.42)
        pine.rotation.y=random()*6.28;pine.updateMatrix();trees.push(pine.matrix.clone())
      }
    }
  }
  const land=new T.BufferGeometry()
  land.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  land.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  land.setIndex(indices);land.computeVertexNormals()
  bank.add(new T.Mesh(land,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})))
  const outline=[new T.Vector2(.006,0)]
  for(let i=0;i<4;i++) {
    const w=.51-i*.102,h=.12+.19*i
    outline.push(new T.Vector2(w,h),new T.Vector2(w*.37,h+.218))
  }
  outline.push(new T.Vector2(0,1))
  const foliage=new T.LatheGeometry(outline,5)
  const verts=foliage.getAttribute('position'), tints=[]
  for(let i=0;i<verts.count;i++) {
    const h=verts.getY(i)
    color.setHex(i%outline.length%2===0?0x8296a9:0x142933)
    if(h>.89) color.setHex(0x9db0c5)
    tints.push(color.r,color.g,color.b)
  }
  foliage.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  const woods=new T.InstancedMesh(foliage,new T.MeshLambertMaterial({vertexColors:true,flatShading:true}),trees.length)
  trees.forEach((m,i)=>{woods.setMatrixAt(i,m);woods.setColorAt(i,color.setScalar(.45+.55*random()))})
  bank.add(woods)
  const station=new Batch()
  const timber=0x6e3325, paint=0xddbc84, snow=0xf2fbff
  station.box(0x625856,0,29.76,-252,110,2.1,10)
  station.box(snow,0,30.89,-252,110,.21,10)
  station.box(timber,0,34.5,-244,46,11,9)
  for(const dir of [-1,1]) {
    station.box(snow,dir*11.8,40.5,-244,24,.7,11,0,-dir*.18)
    for(let i=-8;i<=8;i++) {
      const z=-244+dir*4.52
      for(const y of [33.2,37.4]) {
        station.box(paint,i*2.6,y,z,1.73,2.6,.15)
        station.box(0xffbc60,i*2.6,y,z+dir*.1,1.51,2.3,.1,0,0,true)
        station.box(timber,i*2.6,y,z+dir*.18,.1,2.36,.1)
        station.box(timber,i*2.6,y+.2,z+dir*.18,1.56,.1,.1)
      }
    }
  }
  for(let i=-7;i<=7;i++) {
    const x=i*6
    station.box(timber,x,33.5,-254,.27,5,.27)
    station.box(paint,x,35.9,-254,.54,.32,.54)
    station.box(0xffc05c,x,35.8,-256,.46,.45,.46,0,0,true)
    for (const s of [-1,1]) station.box(timber,x+s*.68,35.1,-254,2.1,.17,.2,0,s*.85)
  }
  station.box(timber,0,36.3,-252,90,.48,10)
  station.box(snow,0,36.63,-252,90,.27,10.1)
  station.finish(bank,new T.MeshLambertMaterial())
  scene.add(bank)
  return {dispose(){
    scene.remove(bank)
    bank.traverse(obj=>{
      if (obj instanceof T.InstancedMesh) obj.dispose()
      if (obj instanceof T.Mesh) {obj.geometry.dispose();obj.material.dispose()}
    })
  }}
}
