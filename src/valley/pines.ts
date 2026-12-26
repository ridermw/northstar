import * as T from 'three'
import {randomStream} from '../town/layout.ts'
import { bridgeCross } from '../railway/route.ts'

// Bake twig clusters into one cutout. Three crossed faces per spruce keep
// the silhouettes crisp in the flyover without modelling individual needles.
function evergreenMap(seed:number) {
  const random = randomStream(seed)
  const canvas = document.createElement('canvas')
  canvas.width = 320; canvas.height = 640
  const c = canvas.getContext('2d')!
  c.lineCap = 'round'
  function stroke(x:number,y:number,dx:number,dy:number,width:number,color:string) {
    c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy)
    c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  stroke(160,635,0,-622,10,'#19202a')
  for (let n=0;n<235;n++) {
    const y = 520-n*2.17, a=n*2.399+random()*.32
    const reach = (22+y*.25)*(.53+.47*random()), dx = Math.cos(a)*reach
    const shadow = Math.sin(a)>0 || random()<.25
    const dy = reach*(.27+random()*.38)+Math.sin(a)*10
    stroke(160,y,dx,dy,3.6,'#101a25')
    for(let k=0;k<24;k++) {
      const u=k/24,px=160+dx*u,py=y+dy*(u+Math.sin(Math.PI*u)*.23)
      const size = (6+reach*.15)*(.6+.8*random())*(1-.73*u)
      const tx = dx*.12 + size*(random()-.5)*1.5
      stroke(px,py,tx,size,4+random()*4,shadow?'#0d1925':'#233742')
      stroke(px,py+size*.32,tx*.7,size*1.3,1.6,'#142231')
      if(random() < (shadow ? .32 : .83)) {
        stroke(px,py-2,tx*.93,size*.35,2+size*.25,shadow?'#485970':'#a3b7d1')
        if (!shadow) stroke(px,py-4,tx*.62,size*.21,1.7,'#d5e3f5')
      }
    }
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

export type Pine = {x:number;y:number;z:number;h:number}

export function makePines(trees: Pine[], seed:number) {
  const random=randomStream(seed+73)
  const mat = new T.MeshBasicMaterial({
    map:evergreenMap(seed),alphaTest:.38,side:T.DoubleSide,
  })
  const pine = new T.InstancedMesh(new T.PlaneGeometry().translate(0,.5,0),mat,trees.length*3)
  const temp=new T.Object3D(), tint=new T.Color()
  for(const [i,{x,y,z,h}] of trees.entries()) {
    const width=h*(.4+random()*.25), angle=random()*Math.PI
    tint.setScalar(.16+.32*random())
    if(z>228 && z<352 && x> -105 && x<121) {
      const d=Math.abs(bridgeCross(x,z))
      // Patches of moonlight reach the exposed tips above the ravine.
      const patch=.5+.5*Math.sin(x*.31+.53*Math.cos(z*.7))
      tint.multiplyScalar(1+(.32+.47*patch)*(1-T.MathUtils.smoothstep(d,12,29)))
    }
    for(let j=0;j<3;j++) {
      temp.position.set(x,y-.82,z)
      temp.scale.set(width,h*(1-.06*j)+.82,1)
      temp.rotation.set(0,angle+j*Math.PI/3,(random()-.5)*.085,'YXZ')
      temp.updateMatrix()
      pine.setMatrixAt(3*i+j,temp.matrix);pine.setColorAt(3*i+j,tint)
    }
  }
  pine.name='Spruce cutouts'
  return pine
}
