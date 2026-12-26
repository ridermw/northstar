import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { BoxGeometry, Matrix4, Mesh, MeshStandardMaterial, Scene, Vector3 } from 'three'
import { createProps, loadProps } from '../props.ts'
import { scatterOutcrops } from '../valley/outcrops.ts'
import { bridgeDistance, riverbank } from '../valley/land.ts'
import { docks, landing } from '../valley/harbor.ts'
import { bellSteps, path, stepsToPier } from '../valley/walk.ts'

test('the scenery bundle is self-contained, has UVs and preserves the glass panes', () => {
  let bytes=0, triangles=0
  for (const name of ['lantern','rocks','crate']) {
    const data=readFileSync(new URL(`./props/${name}.glb`,import.meta.url))
    bytes+=data.byteLength
    assert.equal(data.toString('ascii',0,4),'glTF')
    assert.equal(data.readUInt32LE(4),2)
    assert.equal(data.readUInt32LE(8),data.byteLength)
    const size=data.readUInt32LE(12)
    const gltf=JSON.parse(data.toString('utf8',20,20+size))
    assert.equal(gltf.buffers.length,1)
    assert.equal(gltf.buffers[0].uri,undefined)
    assert.equal(gltf.buffers[0].byteLength,data.byteLength-28-size)
    for (const image of gltf.images) {
      assert.equal(image.mimeType,'image/webp')
      assert.equal(image.uri,undefined)
      const v=gltf.bufferViews[image.bufferView]
      const start=28+size+v.byteOffset
      assert.equal(data.toString('ascii',start+8,start+12),'WEBP')
      assert.ok(start+v.byteLength<=data.length)
    }
    for (const m of gltf.meshes) for (const p of m.primitives) {
      triangles+=gltf.accessors[p.indices].count/3
      assert.ok(gltf.materials[p.material])
      assert.equal(gltf.accessors[p.attributes.POSITION].count,gltf.accessors[p.attributes.TEXCOORD_0].count)
      if (name==='rocks') {
        const {min,max}=gltf.accessors[p.attributes.POSITION]
        assert.ok(min[0]>-.85 && min[2]>-.73 && max[0]<.85 && max[1]<.71 && max[2]<.73)
      }
    }
    if (name==='lantern') assert.ok(gltf.meshes[0].primitives.some(p=>gltf.materials[p.material].emissiveFactor?.[0]===1))
  }
  assert.ok(bytes<280000 && triangles<3400)
})

test('ledges follow the shore, clear the railway, and leave the steps to the pier open', () => {
  const rocks=scatterOutcrops(1225)
  assert.deepEqual(rocks,scatterOutcrops(1225))
  assert.ok(rocks.length>80 && rocks.length<210)
  for(const [x,y,z,,w,h,d] of rocks) {
    assert.ok(bridgeDistance(x,z)-Math.max(w,d) > 4)
    assert.ok(y< -8 || riverbank(x,z)>y)
    assert.ok(w>0 && h>0 && d>0)
    if(x>95)assert.ok(z<=219 || z>=230)
    for(const steps of [path,stepsToPier,bellSteps]) for(let i=1;i<steps.length;i++) {
      const [a,b,level]=steps[i-1],[u,v,q]=steps[i]
      for(let j=0;j<=12;j++) {
        const t=j/12, r=Math.hypot(x-a-t*(u-a),z-b-t*(v-b))
        if(r<1.2+Math.hypot(.85*w,.73*d)) assert.ok(y+.71*h<level+t*(q-level)-.2)
      }
    }
  }
})

test('freight stands on the piers or platform without blocking posts, carts or the passenger lane', () => {
  const scene=new Scene(), fixture=new Mesh(new BoxGeometry(),new MeshStandardMaterial())
  const props=createProps({scene,seed:1225},{crate:[fixture],lantern:[fixture]})
  const matrix=new Matrix4(),point=new Vector3()
  function instances(name) {
    const mesh=scene.getObjectByName(name)
    return Array.from({length:mesh.count},(_,i)=>{
      mesh.getMatrixAt(i,matrix)
      return matrix.clone()
    })
  }
  const boxes=instances('Shipping crates'),lights=instances('Freight lanterns')
  assert.equal(boxes.length,2*docks.length+10)
  for(const m of boxes) for(const u of [-.264,.264]) for(const v of [-.584,.584]) {
    const {x,y,z}=point.set(u,0,v).applyMatrix4(m)
    if(z>0) {
      const dock=docks.find(p=>Math.abs(p.x-x)<2.2)
      assert.ok(dock && Math.abs(y+6.56)<.01)
      const start=landing(dock.x)+13.8
      assert.ok(z>start && z<start+dock.length-1)
    } else {
      assert.ok(Math.abs(y-30.996)<.01 && Math.abs(x)<55 && z>-253 && z<-249)
      assert.ok(z<-249.84 || Math.abs(x-6*Math.round(x/6))>.24)
      for(const cx of [9,27,39])assert.ok(Math.abs(Math.abs(x)-cx)>1.36 || z>-252)
    }
  }
  for(const m of lights){
    const p=new Vector3().setFromMatrixPosition(m)
    assert.ok(boxes.some(b=>point.set(0,.454,0).applyMatrix4(b).distanceTo(p)<.02))
  }
  props.dispose();fixture.geometry.dispose();fixture.material.dispose()
})

test('optional scenery tolerates missing models and never suspends a lantern without its crate', async () => {
  const low=loadProps(true)
  await low.ready
  const scene=new Scene(),ctx={scene,seed:1225}
  const fixture=new Mesh(new BoxGeometry(),new MeshStandardMaterial())
  const empty=createProps(ctx,{...low.models,lantern:[fixture]})
  assert.equal(scene.children[0].children.length,0)
  empty.dispose(); low.dispose()
  const populated=createProps(ctx,{rocks:[fixture],lantern:[fixture],crate:[fixture]})
  assert.deepEqual(scene.children[0].children.map(m=>m.renderOrder),[0,1,2])
  assert.ok(scene.getObjectByName('Shipping crates').count>scene.getObjectByName('Freight lanterns').count)
  assert.equal(scene.getObjectByName('Snow-covered ledges').count,scatterOutcrops(ctx.seed).length)
  populated.dispose()
  fixture.material.dispose();fixture.geometry.dispose()
  assert.equal(scene.children.length,0)
})
