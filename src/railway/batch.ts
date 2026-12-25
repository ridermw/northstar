import * as THREE from 'three'

type Instance = { matrix: THREE.Matrix4; color: number; pivot?: THREE.Matrix4 }

// Dimensions are metres. The vehicle's +X axis points along the rails.
export class Batch {
  private readonly boxes: Instance[] = []
  private readonly lights: Instance[] = []
  private readonly cylinders: Instance[] = []
  private readonly rivets: Instance[] = []
  private readonly spheres: Instance[] = []
  private readonly hoops: Instance[] = []
  private readonly transform = new THREE.Object3D()
  private pivot?: THREE.Matrix4

  // Keep a moving subassembly in the same draw as the stationary hardware.
  mount(pivot: THREE.Matrix4, build: () => void) {
    this.pivot = pivot
    build()
    this.pivot = undefined
  }

  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, roll = 0, lit = false) {
    this.add(lit ? this.lights : this.boxes, color, x, y, z, w, h, d, 0, yaw, roll)
  }

  cyl(color: number, x: number, y: number, z: number, r: number, length: number, axis: 'x' | 'y' | 'z' = 'y') {
    // Rivets and narrow pipes need far fewer sides than the curved boiler.
    this.add(r < .12 ? this.rivets : this.cylinders, color, x, y, z, r, length, r, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0)
  }

  barrel(color: number, x: number, y: number, length: number, rise: number, halfWidth: number) {
    this.add(this.cylinders, color, x, y, 0, rise, length, halfWidth, 0, 0, Math.PI / 2)
  }

  oval(color: number, x: number, y: number, z: number, rx: number, ry: number, rz: number) {
    this.add(this.spheres, color, x, y, z, rx, ry, rz, 0, 0, 0)
  }

  hoop(color: number, x: number, y: number, z: number, radius: number, front = false) {
    this.add(this.hoops, color, x, y, z, radius, radius, radius, 0, front ? Math.PI / 2 : 0, 0)
  }

  private add(list: Instance[], color: number, x: number, y: number, z: number, w: number, h: number, d: number, rx: number, ry: number, rz: number) {
    const transform = this.transform
    transform.position.set(x, y, z)
    transform.scale.set(w, h, d)
    transform.rotation.set(rx, ry, rz)
    transform.updateMatrix()
    list.push({ matrix: transform.matrix.clone(), color, pivot: this.pivot })
  }

  finish(parent: THREE.Group, material: THREE.Material, radialSegments = 12) {
    const updates: Array<() => void> = []
    function build(items: Instance[], makeGeometry: () => THREE.BufferGeometry, mat = material) {
      if (!items.length) return
      const mesh = new THREE.InstancedMesh(makeGeometry(), mat, items.length)
      const color = new THREE.Color()
      const moving: { index: number; rest: THREE.Matrix4; pivot: THREE.Matrix4 }[] = []
      items.forEach(({ matrix, color: hex, pivot }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color.setHex(hex))
        if (pivot) moving.push({ index: i, rest: matrix, pivot })
      })
      if (moving.length) {
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        mesh.computeBoundingSphere()
        // Bogies move less than 0.3 m relative to the straight-track pose.
        mesh.boundingSphere!.radius += 0.35
        const local = new THREE.Matrix4()
        updates.push(() => {
          for (const part of moving) mesh.setMatrixAt(part.index, local.multiplyMatrices(part.pivot, part.rest))
          mesh.instanceMatrix.needsUpdate = true
        })
      }
      parent.add(mesh)
    }
    build(this.boxes, () => new THREE.BoxGeometry())
    // Splitting out a few tiny pins on a dial would cost an extra draw call.
    if (this.rivets.length < 20) this.cylinders.push(...this.rivets)
    else build(this.rivets, () => new THREE.CylinderGeometry(1, 1, 1, 6))
    build(this.cylinders, () => new THREE.CylinderGeometry(1, 1, 1, radialSegments))
    build(this.spheres, () => new THREE.SphereGeometry(1, 7, 4))
    build(this.hoops, () => new THREE.TorusGeometry(1, 0.057, 4, 28))
    if (this.lights.length) build(this.lights, () => new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
    return () => { for (const update of updates) update() }
  }
}
