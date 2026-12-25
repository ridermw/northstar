import * as T from 'three'
import type { Context, Part } from './core/types'

// Each batch uses one geometry and material, including the light cast onto the snow.
export function createWaterfront({ scene }: Context): Part {
  const root = new T.Group()
  root.name = 'Lamp walk and fishing piers'
  const transform = new T.Object3D()
  function batch(shape: T.BufferGeometry, material: T.Material) {
    const matrices: T.Matrix4[] = [], colors: T.Color[] = []
    function place(x:number,y:number,z:number,w:number,h:number,d:number,color:number, yaw=0, pitch=0, roll=0) {
      transform.position.set(x,y,z)
      transform.rotation.set(pitch,yaw,roll,'YXZ')
      transform.scale.set(w,h,d)
      transform.updateMatrix()
      matrices.push(transform.matrix.clone()); colors.push(new T.Color(color))
    }
    function finish() {
      const mesh = new T.InstancedMesh(shape,material,matrices.length)
      matrices.forEach((m,i) => {mesh.setMatrixAt(i,m);mesh.setColorAt(i,colors[i])})
      root.add(mesh)
    }
    return {place,finish,dispose:()=>{shape.dispose();material.dispose()}}
  }
  const solid=batch(new T.BoxGeometry(),new T.MeshLambertMaterial())
  const poles=batch(new T.CylinderGeometry(0.44,0.56,1,8),new T.MeshLambertMaterial())
  const caps=batch(new T.ConeGeometry(.5,1,6),new T.MeshLambertMaterial())
  const bulb=batch(new T.CylinderGeometry(.5,.36,1,6),new T.MeshBasicMaterial({fog:false}))
  const glowCanvas=document.createElement('canvas')
  glowCanvas.width=glowCanvas.height=128
  const g=glowCanvas.getContext('2d')!
  const grad=g.createRadialGradient(64,64,0,64,64,64)
  for(const [r,a] of [[0,1],[.12,.86],[.32,.5],[.6,.16],[1,0]]) grad.addColorStop(r,`rgba(255,255,255,${a})`)
  g.fillStyle=grad;g.fillRect(0,0,128,128)
  const lightMap=new T.CanvasTexture(glowCanvas)
  const pools=batch(new T.PlaneGeometry().rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    map:lightMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.36,fog:false,
  }))
  const plank=0x795747,iron=0x283143,snow=0xd4e2f6
  const lights:number[]=[]
  function lamp(x:number,y:number,z:number,s=1) {
    poles.place(x,y+1.8*s,z,.13*s,3.6*s,.13*s,iron)
    poles.place(x,y+.4*s,z,.28*s,.8*s,.28*s,iron)
    poles.place(x,y+3.43*s,z,.45*s,.14*s,.45*s,iron)
    bulb.place(x,y+3.8*s,z,.46*s,.65*s,.46*s,0xffe7a7)
    caps.place(x,y+4.3*s,z,.83*s,.44*s,.83*s,iron)
    caps.place(x,y+4.37*s,z,.75*s,.39*s,.75*s,snow)
    lights.push(x,y+3.8*s,z)
    if(y===0) pools.place(x,.075,z,14,.1,14,0xffb441)
  }
  for(let i=0;i<28;i++) {
    const angle=2*Math.PI*(i+.5)/28
    lamp(Math.cos(angle)*52,0,Math.sin(angle)*52)
  }
  for(const sign of [-1,1]) for(let i=62;i<110;i+=14) {
    lamp(sign*i,0,sign*3.8,.84); lamp(-sign*3.8,0,sign*i,.84)
  }
  // The branches overhang the snow. There is deliberately no platform at the trunk.
  for(let i=0;i<22;i++) {
    const angle=2*Math.PI*i/22
    pools.place(Math.cos(angle)*16,.05,Math.sin(angle)*16,18,.1,18,0xffad3b)
  }
  pools.place(0,.064,28,14,.1,11,0xffcc78)
  const docks = [-140,-98,-50,46,113,155]
  for(let i=-15;i<=15;i++) {
    const x=12*i
    const depth=2+8*(.5+.5*Math.cos(i*.82))**2+9*(.5+.5*Math.sin(i*.47))**2
    const lip=113+depth
    solid.place(x,-4.7,113+depth/2,12,9.2,depth,0x5b5b68)
    solid.place(x,-.05,113+depth/2,12,.2,depth+.1,snow)
    const access=docks.some(d=>Math.abs(d-x)<8)
    lamp(x-4.3,0,lip-.8,1.12)
    for(let j=0;j<4;j++) {
      const px=x-4.5+j*3
      if(!access) poles.place(px,.46,lip,.14,.9,.14,iron)
      poles.place(px,-3.9,lip+.1,.25,8,.25,plank)
      solid.place(px,-1.6,lip+.16,2.92,1.1,.38,0x454254)
    }
    if(!access) solid.place(x,.9,lip,12,.09,.09,iron)
    if(depth>7 && !access && Math.abs(i)>1) {
      // Painted fish sheds break up the seawall between the working piers.
      const z=lip-4.5
      solid.place(x,1.9,z,6.8,3.8,4.5,i%2?0x8d3231:0x1f504f)
      for(const s of [-1,1]) {
        solid.place(x,4.52,z+s*1.3,7.6,.37,3.12,snow,0,s*.52)
        solid.place(x+s*2.15,2.1,z+2.26,1.45,1.6,.2,plank)
        bulb.place(x+s*2.15,2.14,z+2.41,1.26,1.36,.36,0xffae52)
        solid.place(x+s*2.15,2.1,z+2.62,.11,1.51,.12,plank)
        lights.push(x+s*2.15,2.12,z+2.71)
      }
      solid.place(x,1.32,z+2.32,1.44,2.64,.18,0x442e25)
      solid.place(x-2.36,5.1,z-.7,.59,2.51,.69,plank)
    }
  }
  for(const [index,x] of docks.entries()) {
    const lip = Math.max(...[-2,2].map(dx=>{
      const i=Math.round((x+dx)/12)
      return 115+8*(.5+.5*Math.cos(i*.82))**2+9*(.5+.5*Math.sin(i*.47))**2
    }))
    const length = [23,30,17,25,19,29][index]
    // Long timbers and stairs join the upper snowy street to the waterline.
    for(let j=0;j<24;j++) {
      solid.place(x,-.28*j-.28,lip+.25+j*.58,4.5,.38,.61,plank)
      solid.place(x,-.28*j-.07,lip+.25+j*.58,4.5,.06,.6,snow)
    }
    for(const s of [-1,1]) solid.place(x+2*s,-3.5,lip+7,.36,.55,15.5,plank,0,.45)
    const dock=lip+13.8
    solid.place(x,-7,dock+length/2,5,.62,length,plank)
    solid.place(x,-6.64,dock+length/2,4.94,.16,length,snow)
    for(let j=0;j<=5;j++) for(const s of [-1,1]) {
      poles.place(x+2.43*s,-7.48,dock+j*length/5,.39,3.4,.39,plank)
      poles.place(x+2.43*s,-5.76,dock+j*length/5,.44,.12,.44,snow)
    }
    lamp(x,-6.56,dock+length-.7,.82)
    if(index===0||index===4) continue
    const side=x<0?-1:1
    const bx=x+side*7
    solid.place(bx,-7.67,144,4.4,1.3,13,0x803c2b)
    solid.place(bx,-7,144,4.46,.18,13,0xdbcfa3)
    for(const s of [-1,1]) solid.place(bx+s*1.12,-7.43,151.9,.16,1.05,3.6,plank,-s*.65)
    solid.place(bx,-5.95,142,3.1,2,4,0xa05d37)
    solid.place(bx,-5.41,142,3.14,.61,4.05,0xffc06a)
    solid.place(bx,-4.9,142,3.55,.24,4.3,snow)
    poles.place(bx,-1.55,146,.17,11,.17,plank)
    solid.place(bx,.92,146,5,.16,.17,plank)
    bulb.place(bx,3.98,146,.22,.26,.22,0xffa454)
  }
  const haloShape=new T.BufferGeometry()
  haloShape.setAttribute('position',new T.Float32BufferAttribute(lights,3))
  const haloMaterial=new T.PointsMaterial({color:0xff992f,map:lightMap,transparent:true,blending:T.AdditiveBlending,
    size:7.5,opacity:.58,depthWrite:false,fog:false})
  const halos=new T.Points(haloShape,haloMaterial)
  halos.renderOrder=3
  const batches=[solid,poles,bulb,caps,pools]
  batches.forEach(b=>b.finish())
  root.add(halos);scene.add(root)
  return {dispose(){
    scene.remove(root); root.children.forEach(child=>{if(child instanceof T.InstancedMesh)child.dispose()})
    batches.forEach(b=>b.dispose());haloShape.dispose();haloMaterial.dispose();lightMap.dispose()
  }}
}
