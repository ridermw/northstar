import * as T from 'three'
import type { Context, Part } from './core/types'
import { scatterOutcrops } from './valley/outcrops.ts'
import { docks, landing } from './valley/harbor.ts'

const files = {
  rocks: new URL('./assets/props/rocks.glb', import.meta.url).href,
  crate: new URL('./assets/props/crate.glb', import.meta.url).href,
  lantern: new URL('./assets/props/lantern.glb', import.meta.url).href,
}
type Prop = keyof typeof files
type Model = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
type Models = Partial<Record<Prop, Model[]>>
type Placement = [number, number, number, number, number, number?, number?]

function release(meshes: Model[]) {
  const materials = new Set(meshes.map(m => m.material))
  const textures = new Set<T.Texture>()
  for (const material of materials) {
    if (material.map) textures.add(material.map)
    if (material.normalMap) textures.add(material.normalMap)
    material.dispose()
  }
  for (const texture of textures) {
    texture.dispose()
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close()
  }
  for (const mesh of meshes) mesh.geometry.dispose()
}

// Finish loading before creating the world so seeking a paused frame never
// depends on the order in which the optional models arrived.
export function loadProps(low: boolean) {
  const models: Models = {}
  if (low || typeof document === 'undefined') return { models, ready: Promise.resolve(), dispose() {} }
  let closed = false
  let finish: () => void
  const ready = new Promise<void>(resolve => { finish = resolve })
  function seal() {
    if (closed) return
    closed = true
    clearTimeout(timeout)
    finish()
  }
  const timeout = setTimeout(seal, 5500)
  async function load() {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
    if (closed) return
    const loader = new GLTFLoader()
    await Promise.allSettled((Object.keys(files) as Prop[]).map(async key => {
      const { scene } = await loader.loadAsync(files[key])
      const meshes: Model[] = []
      scene.traverse(obj => {
        if (obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial) meshes.push(obj as Model)
      })
      if (closed) release(meshes)
      else models[key] = meshes
    }))
  }
  load().then(seal, seal)
  return {
    models, ready,
    dispose() {
      seal()
      for (const key of Object.keys(models) as Prop[]) {
        release(models[key]!)
        delete models[key]
      }
    },
  }
}

function blanket(material:T.MeshStandardMaterial) {
  material.customProgramCacheKey = () => 'coastal-rock-snow'
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 ledge;`).replace('#include <project_vertex>', `#include <project_vertex>
      vec3 world = (instanceMatrix * vec4(position,1.)).xyz;
      ledge = vec3(world.x + .31*world.z, world.y, normal.y);`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 ledge;`).replace('#include <map_fragment>', `#include <map_fragment>
      float seam = sin(1.8*ledge.x+ledge.y)*.09 + sin(7.1*ledge.x+1.4*ledge.y)*.039;
      float snow = smoothstep(.48,.78,ledge.z+seam)*smoothstep(-8.,-6.65,ledge.y);
      vec3 stone = diffuseColor.rgb*vec3(.78,.87,1.09)*(.42+.58*smoothstep(-8.,-5.2,ledge.y));
      diffuseColor.rgb = mix(stone,vec3(.33,.44,.57)*(.93+seam),snow);`)
      .replace('#include <normal_fragment_maps>', `vec3 softNormal = normal;
        #include <normal_fragment_maps>
        normal = normalize(mix(normal,softNormal,.87*snow));`)
  }
}

export function createProps({seed,scene}:Context, models:Models): Part {
  const root = new T.Group()
  root.name = 'Coastal fittings'
  // Isolate opaque scenery from the rest of the world and fix primitive order.
  // Loader completion order otherwise changes the depth tie at each lamp base.
  root.renderOrder = 1
  const transform = new T.Object3D()
  function place(model:Model, positions:Placement[], name:string) {
    const group = new T.InstancedMesh(model.geometry,model.material,positions.length)
    group.name = name
    group.renderOrder = root.children.length
    positions.forEach(([x,y,z,angle,w,h=w,d=w],i) => {
      transform.position.set(x,y,z)
      transform.rotation.y=angle
      transform.scale.set(w,h,d)
      transform.updateMatrix()
      group.setMatrixAt(i,transform.matrix)
    })
    root.add(group)
  }
  if (models.rocks?.length) {
    const outcrops=scatterOutcrops(seed)
    for (const [i,model] of models.rocks.entries()) {
      blanket(model.material)
      place(model,outcrops.filter((_,n)=>n%models.rocks!.length===i),'Snow-covered ledges')
    }
  }
  const boxes:Placement[]=[], lamps:Placement[]=[]
  for(const [i,{x,length}] of docks.entries()) {
    const z=landing(x)+13.8+length
    boxes.push([x-1.45,-6.56,z-4.27,.32,1.5],[x-1.12,-6.56,z-6.38,-.18,1.34])
    if(i!==3) lamps.push([x-1.45,-5.89,z-4.27,.39,1.38])
  }
  for(const x of [-43,-19,6,24,42]) {
    boxes.push([x,30.998,-250.36,1.48,1.33],[x+.95,30.998,-251.44,-.12,1.05])
    lamps.push([x,31.593,-250.36,.44,1.1])
  }
  if(models.crate?.length) {
    for(const model of models.crate) place(model,boxes,'Shipping crates')
    for(const model of models.lantern ?? []) place(model,lamps,'Freight lanterns')
  }
  scene.add(root)
  return {dispose(){
    scene.remove(root)
    for(const item of root.children) if(item instanceof T.InstancedMesh) item.dispose()
  }}
}
