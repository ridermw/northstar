import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three'
import { createEmbankment, slope } from '../embankment.ts'
import { canal, inletDistance, portDistance } from '../coast.ts'
import { buildCanal } from './canal.ts'
import { createEnvironment, heightAt } from '../environment/index.ts'
import { followTrain, tour } from '../director/tour.ts'
import { BRIDGE_HALF, routeLength, sampleTrack, trainPose } from '../railway/route.ts'
import { inspectionLamps, piers } from '../railway/viaduct.ts'
import { bellPoint, bridgeDistance, channel, riverbank, serviceLights, shoreMesh, westHill } from './land.ts'
import { docks, elevation, landing, waterside } from './harbor.ts'
import { grove, huts, ravineGrove, townPines } from './index.ts'
import { lookout, terraceDistance, terraceHeight } from './lodge.ts'
import { cornice, windwardFirs } from './cornice.ts'
import { bellSteps, fishRow, path, stepsToPier, shelteredTrees } from './walk.ts'
import { streetLamps, townLots } from '../town/layout.ts'

const seed = 1225

test('the east ridge is wooded, below the sightline to the train and clear of the moving cameras', () => {
  const camera=new PerspectiveCamera(42,1920/1088,.5,3200)
  tour(camera,0)
  camera.updateMatrixWorld()
  const tip=new Vector3()
  let framing=0
  for(const [x,z,top] of windwardFirs) {
    const foot=heightAt(x,z)
    assert.ok(foot>0 && foot<top-2 && top-foot<28,`fir at ${x},${z} stands ${top-foot} m tall`)
    assert.ok(bridgeDistance(x,z)>30)
    tip.set(x,top,z).project(camera)
    if(tip.x>.57 && tip.x<1 && tip.y<-.47 && tip.y>-.84)framing++
  }
  assert.ok(framing>=6)
  for(let x=64;x<=122;x+=2)for(let z=342;z<=398;z+=2) {
    if(x===64 || x===122 || z===342 || z===398)assert.equal(cornice(x,z),-12)
  }
  for(let k=0;k<=160;k++) {
    const t=k*.1
    for(const train of [false,true]) {
      if(train)followTrain(camera,trainPose(t),t)
      else tour(camera,t)
      for(const [x,z,top] of windwardFirs) {
        const y=Math.min(top,Math.max(camera.position.y,cornice(x,z)))
        assert.ok(tip.set(x,y,z).distanceTo(camera.position)>12)
      }
    }
  }
})

test('young spruce clusters leave room for the train, lamps and cabin eaves', () => {
  for(const worldSeed of [seed,1,42,150]) {
    const older=grove(worldSeed), saplings=ravineGrove(worldSeed,older)
    assert.deepEqual(saplings,ravineGrove(worldSeed,older))
    assert.ok(saplings.length>=75)
    for(const {x,y,z,h} of saplings) {
      assert.equal(y,riverbank(x,z))
      assert.ok(y+h<=24.21 && bridgeDistance(x,z)>.31*h+4.1)
      assert.ok(serviceLights.every(l=>Math.hypot(x-l.x,z-l.z)>2.15+.14*h))
      assert.ok(huts.every(([u,v,s])=>Math.hypot(x-u,z-v)>7.2*s+.15*h))
      assert.ok(older.every(t=>Math.hypot(t.x-x,t.z-z)>.108*(t.h+h)+.39))
    }
  }
})

test('the lookout rests on its terrace with the surrounding cottages and trees below the eaves', () => {
  const boxes=[], lights=[], trees=[], plots=[]
  lookout({box:(...args)=>boxes.push(args)},lights)
  const [,cx,cy,cz,w,h,d,yaw]=boxes[0]
  const hill=westHill(seed,trees,null,(_,x,y,z,size)=>plots.push({x,z,size}))
  assert.ok(plots.every(p=>terraceDistance(p.x,p.z)>7.3*p.size))
  assert.ok(trees.every(t=>terraceDistance(t.x,t.z)>8))
  const pos=hill.geometry.getAttribute('position')
  let samples=0
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i)-cx,z=pos.getZ(i)-cz
    if(Math.abs(x*Math.cos(yaw)-z*Math.sin(yaw))>w/2 || Math.abs(x*Math.sin(yaw)+z*Math.cos(yaw))>d/2)continue
    assert.ok(pos.getY(i)>cy-h/2 && pos.getY(i)<terraceHeight+.56)
    samples++
  }
  assert.ok(samples>140 && lights.length>=18)
  hill.geometry.dispose();hill.material.dispose()
})

test('the curved crossing stays clear of the slope, tree crowns and service lamps', () => {
  const bankTrees=[]
  const bank=createEmbankment({scene:new Scene(),seed},bankTrees)
  const trees=[...grove(seed),...bankTrees]
  const crowns=trees.filter(tree=>tree.y+tree.h>=27)
  for (let s=-BRIDGE_HALF;s<routeLength-BRIDGE_HALF;s+=.2) {
    const {position:p,forward:f}=sampleTrack(s)
    if(s<BRIDGE_HALF)for(const d of [-3.5,-2,0,2,3.5]) {
      const x=p.x-d*f.z,z=p.z+d*f.x
      assert.ok(riverbank(x,z)<28.45,`snow crosses the deck at ${s}m`)
      assert.ok(Math.abs(bridgeDistance(x,z)-Math.abs(d))<.0001)
    }
    for(const tree of crowns) {
      if(Math.abs(tree.x-p.x)>20 || Math.abs(tree.z-p.z)>20)continue
      const clearance=Math.hypot(tree.x-p.x,tree.z-p.z)-.37*tree.h
      assert.ok(clearance>3.5,`crown too close at ${tree.x},${tree.z}`)
    }
  }
  for(const {x,y,z} of serviceLights){
    assert.ok(bridgeDistance(x,z)>4.9 && riverbank(x,z)>-1)
    assert.ok(y<riverbank(x,z) && y+.18>riverbank(x,z))
    assert.ok(trees.every(t=>Math.hypot(x-t.x,z-t.z)>=2.4))
  }
  bank.dispose()
})

test('the abutment supports the fir and the dry pier bases without burying the inspection lights', () => {
  for(const s of piers) {
    if(s< -124 || s>102)continue
    const {x,z}=sampleTrack(s).position
    assert.ok(riverbank(x,z)>3, `missing footing at ${s} m`)
  }
  const height=30-riverbank(99,321)
  assert.ok(height>19 && height<27,`exposed fir height: ${height}`)
  for(let x=81;x<116;x+=.5)for(let z=303;z<337;z+=.5) {
    assert.ok(riverbank(x,z)<11,`snow blocks an eastern vault at ${x},${z}`)
  }
  for(const {x,y,z} of inspectionLamps)assert.ok(y>riverbank(x,z)+3)
  for(let z=300;z<=343;z+=.25) for(const dx of [-4,0,4]) {
    assert.ok(riverbank(channel(z)+dx,z)<-8,`dry channel at ${z}`)
  }
})

test('reflected light on the ravine snow falls off away from the lamp posts', () => {
  const ground=shoreMesh(seed), {position:p,color:c}=ground.geometry.attributes
  const pools=[],gaps=[]
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i)
    if(x<0||x>80||z<260||z>325||p.getY(i)<-.5)continue
    const nearest=Math.min(...serviceLights.map(l=>Math.hypot(x-l.x,z-l.z)))
    if(nearest<1.5)pools.push(c.getX(i)-c.getZ(i))
    if(nearest>12)gaps.push(c.getX(i)-c.getZ(i))
  }
  const mean=v=>v.reduce((s,n)=>s+n,0)/v.length
  assert.ok(pools.length>10 && mean(pools)>.45)
  assert.ok(gaps.length>80 && mean(gaps)<0)
  ground.geometry.dispose();ground.material.dispose()
})

test('the old harbour has a navigable centre arch and open water through the quay', () => {
  const lamps=[],posts=[],blocks=[]
  buildCanal((...b)=>blocks.push(b),(...p)=>posts.push(p),()=>{},(...p)=>lamps.push(p),[])
  const {x,west,east}=canal(85)
  const bridgeLamps=lamps.filter(([,,z])=>Math.abs(z-85)<3)
  assert.equal(bridgeLamps.length,8)
  for(const [x,,z] of bridgeLamps)assert.ok(x>west && x<east && Math.abs(z-85)>2.4)
  for(const [a,b,c,w,h] of blocks) if(c===85 && Math.abs(a-x)<w/2+1.8)assert.ok(b-h/2>-3.2)
  for(const [a,,z] of posts)assert.ok(Math.abs(z-85)>2 || Math.abs(a-x)>1.8)
  for(let z=64;z<=160;z+=.5){
    for(const offset of [-9,0,9]) {
      const px=canal(z).x+offset
      assert.ok(portDistance(px,z)>6)
      assert.equal(heightAt(px,z),-8)
      assert.ok(Math.max(elevation(px,z),riverbank(px,z))<=-8)
      assert.ok(docks.every(d=>Math.abs(d.x-px)>6))
    }
  }
  assert.equal(canal(116).west,6)
  assert.equal(canal(116).east,54)
})

test('the inlet runs under the viaduct, the rock shelf supports the chapel and the piers reach water', () => {
  for (let z=177; z<=336; z+=.5) {
    const x=channel(z)
    assert.ok(riverbank(x,z) < -8)
  }
  for (const x of [103,125]) for (const z of [177.5,192.5]) {
    assert.ok(riverbank(x,z)>=15, `missing lower terrace at ${x}, ${z}`)
  }
  for(const dx of [-11,11])for(const dz of [-7.5,7.5]) {
    assert.ok(riverbank(bellPoint.x+dx,bellPoint.z+dz)>=bellPoint.height)
  }
  for (const {x,length} of docks) {
    const end=landing(x)+13.8+length
    assert.ok(elevation(x,end) < -8 && riverbank(x,end) < -8, `pier at ${x} is on land`)
  }
  for (let s=0; s<=routeLength-2*BRIDGE_HALF; s+=.5) {
    for (const side of [-2,0,2]) assert.ok(slope(s,side,false)<29.5)
  }
})

test('all four corners of every cabin reach its snow bank', () => {
  for (const [plots,surface] of [[huts,riverbank],[waterside,elevation]]) {
    for (const [x,z,size,yaw] of plots) {
      const y=surface(x,z)
      assert.ok(y>-6)
      for (const u of [-4.1,4.1]) for (const v of [-5,5]) {
        const px=x+size*(u*Math.cos(yaw)+v*Math.sin(yaw))
        const pz=z+size*(v*Math.cos(yaw)-u*Math.sin(yaw))
        const h=Math.max(heightAt(px,pz),surface(px,pz))
        assert.ok(h>y-9*size && h<y+3*size,`foundation at ${x}, ${z}: height ${h}`)
      }
    }
  }
  const plots=[], trees=[]
  const hill=westHill(seed,trees,null,(_,x,y,z,scale)=>plots.push({x,y,z,scale}))
  assert.ok(plots.length>20 && trees.length>50)
  const pos=hill.geometry.getAttribute('position')
  for(const plot of plots) {
    const nearest=Math.round((plot.z+153)/2)*69+Math.round((plot.x+295)/2)
    assert.ok(Math.abs(pos.getY(nearest)+.9-plot.y)<.01)
  }
  hill.geometry.dispose();hill.material.dispose()
})

test('the channel leaves open water below the star and curves under the eastern spans', () => {
  const camera = new PerspectiveCamera(40, 16/9, .12, 3200)
  tour(camera, 0)
  camera.updateMatrixWorld()
  for (let z=171; z<=213; z++) {
    const x = z * camera.position.x / camera.position.z
    for (const dx of [-8,0,8]) {
      assert.ok(Math.max(riverbank(x+dx,z),elevation(x+dx,z)) < -8, `blocked reflection ${x+dx},${z}`)
    }
  }
  for (const [z,span] of [[225,80],[245,54],[270,37],[305,18]]) {
    for (let x=channel(z)-span/2; x<=channel(z)+span/2; x++) {
      assert.ok(riverbank(x,z) < -8, `narrow channel at ${x},${z}`)
    }
  }
  assert.ok(channel(305)>105 && channel(305)<135)
  assert.ok(!grove(seed).some(p=>p.x>35 && p.x<56 && p.z<225))
})

test('village spruce placement is stable and keeps the square and railway clear', () => {
  const forest=grove(seed), town=townPines(seed)
  assert.deepEqual(grove(seed),forest)
  assert.deepEqual(townPines(seed),town)
  assert.ok(forest.length>450 && town.length>150)
  for(const p of forest) {
    assert.ok(bridgeDistance(p.x,p.z)>=6 && p.y+p.h<30)
    assert.ok(!huts.some(([x,z,size])=>Math.hypot(x-p.x,z-p.z)<7*size))
  }
  const lights=streetLamps(townLots(seed),seed)
  for(const p of town) {
    assert.ok(Math.hypot(p.x,p.z)>56)
    assert.ok(inletDistance(p.x,p.z)<-p.h*.13-1)
    assert.ok(!lights.some(l=>Math.hypot(p.x-l.x,p.z-l.z)<p.h*.13+.84))
  }
  const scene=new Scene(), bankTrees=[]
  const bank=createEmbankment({scene,seed},bankTrees)
  assert.ok(bankTrees.length>1000)
  const windward=bankTrees.filter(p=>p.x>72 && p.x<171 && p.z < -208)
  assert.ok(windward.length>70)
  for (const tree of windward) assert.ok(tree.y+tree.h<33)
  bank.dispose()
  assert.equal(scene.children.length,0)
})

test('the bell path reaches the pier above the rocks and clears the houses and trees', () => {
  const trees=grove(seed)
  assert.ok(shelteredTrees(seed,huts).length>35)
  assert.deepEqual(stepsToPier[0],path[7])
  assert.deepEqual(bellSteps.at(-1),path[0])
  assert.equal(bellSteps[0][0],bellPoint.x-7)
  for (const steps of [path,stepsToPier,bellSteps]) for(let i=1;i<steps.length;i++) {
    const [x,z,y]=steps[i-1], [u,v,h]=steps[i]
    assert.ok(Math.abs(h-y)/Math.hypot(x-u,z-v)<.75)
    for(let j=0;j<=50;j++) {
      const t=j/50,dx=x+(u-x)*t,dz=z+(v-z)*t
      const length=Math.hypot(x-u,z-v)
      for(const s of [-1.12,-.56,0,.56,1.12]) {
        assert.ok(riverbank(dx+s*(z-v)/length,dz+s*(u-x)/length)<y+t*(h-y))
      }
      assert.ok(!huts.some(([a,b,s])=>Math.hypot(dx-a,dz-b)<s*6+1.16))
      assert.ok(!trees.some(p=>Math.hypot(dx-p.x,dz-p.z)<1.4))
    }
  }
  for (let z=233;z<=245;z++) for(const x of [106,109,112]) assert.ok(riverbank(x,z)<-8)
})

test('the lower row stands on piles in the fjord with clear walls and separate roofs', () => {
  for(const [i,[x,z,y,s,a]] of fishRow.entries()) {
    assert.ok(y>-6 && y<0)
    for(const [px,pz,,scale] of fishRow.slice(i+1))assert.ok(Math.hypot(px-x,pz-z)>6.7*(scale+s))
    for (let u=-4.4;u<=4.41;u+=.4) for(let v=-5.6;v<=5.61;v+=.4) {
      const dx=x+s*(u*Math.cos(a)+v*Math.sin(a)),dz=z+s*(v*Math.cos(a)-u*Math.sin(a))
      assert.ok(riverbank(dx,dz)<y-.2)
    }
  }
})

test('neither camera flies through a framing fir anywhere on its circuit', () => {
  const camera=new PerspectiveCamera(47,16/9,.12,3200)
  const scene=new Scene(), env=createEnvironment({scene,seed,camera,clock:{time:0}})
  const firs=scene.getObjectByName('Framing firs')
  const m=new Matrix4(), base=new Vector3(), tip=new Vector3(), axis=new Vector3()
  let minimum=Infinity
  for(let i=0;i<firs.count;i++) {
    firs.getMatrixAt(i,m)
    base.setFromMatrixPosition(m)
    tip.set(0,1,0).applyMatrix4(m)
    const w=Math.hypot(m.elements[0],m.elements[1],m.elements[2])
    for(let frame=0;frame<3600;frame++) {
      const t=frame/10
      for (const track of [true,false]) {
        if(track) followTrain(camera,trainPose(t),t)
        else if (t<90) tour(camera,t)
        else continue
        const u=Math.max(0,Math.min(1,(camera.position.y-base.y)/(tip.y-base.y)))
        axis.lerpVectors(base,tip,u)
        minimum=Math.min(minimum,camera.position.distanceTo(axis)-w*(.26-.21*u))
      }
    }
  }
  env.dispose()
  assert.ok(minimum>1,`camera clearance: ${minimum.toFixed(2)} m`)
})
