import { randomStream } from '../town/layout.ts'
import { bridgeDistance, channel, riverbank } from './land.ts'
import { deckLimit } from './walk.ts'

type Rock = [number,number,number,number,number,number,number]

export function scatterOutcrops(seed:number) {
  const random = randomStream(seed + 1308)
  const rocks:Rock[] = []
  for(const side of [-1,1]) {
    for(let z=169;z<285;z+=1.8+random()*3.2) {
      const center=channel(z)
      let x=center
      while(Math.abs(x-center)<70 && riverbank(x,z)<-7.98) x+=side*.42
      if(Math.abs(x-center)>=70 || bridgeDistance(x,z)<9) continue
      if (side>0 && z>219 && z<230) continue
      const size=2.3+random()**2*5.2
      rocks.push([x-side*random()*1.2,-8.75,z,random()*6.28,size,1.2+size*.65,size*.83])
      if(side<0 && random()>.28) continue
      // Each higher row starts inside the actual rock shelf, so the stacks
      // follow the cliff and leave slivers of dark stone between snow caps.
      for(const y of [-4,1,6,10]) {
        let dx=0
        while(dx<12 && riverbank(x+side*dx,z)<y) dx+=.37
        if(dx>=12 || y>0 && random()<.19) continue
        const scale=2.1+random()*4.8
        rocks.push([x+side*dx,y-1.74,z,random()*6.28,scale,scale*(.72+random()*.56),scale*1.08])
      }
    }
  }
  // The source rocks are centred at the feet. All three crowns lie below
  // 0.71 of local height. Sink high pieces without moving the lower ledges.
  for (const rock of rocks) {
    const [x,y,z,,w,h,d] = rock
    if (x < 90) continue
    rock[1] = Math.min(y, deckLimit(x,z,Math.hypot(.85*w,.73*d))-.22-.71*h)
  }
  // Broken faces on the spur below the curved deck. Follow the exposed
  // edge of each bed instead of covering the crowns of the spruce stands.
  for(let z=319;z<336;z+=2.8) for(let x=84;x<110;x+=3.2) {
    const y=riverbank(x,z)
    if(y< -6 || y>5 || Math.abs(y-riverbank(x+1.7,z+.81))<1.12)continue
    const w=2.32+random()*1.91
    if(bridgeDistance(x,z)<5+w)continue
    rocks.push([x,y-1.32,z,random()*6.28,w,2.81+random()*1.61,w*.91])
  }
  return rocks
}
