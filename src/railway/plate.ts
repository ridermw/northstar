import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Surface } from '../materials.ts'

const sheet = 2

// Black enamel leaves only a little exposed iron. A broad highlight keeps the
// boiler readable in motion without mirror-bright flecks on the scuffed areas.
export function plateMaterial(scans: Surface, tender: boolean) {
  const gain = tender ? 0.34 : 0.49
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(gain * 0.84, gain, gain * 1.68),
    map: scans.color, normalMap: scans.normal, normalScale: new THREE.Vector2(0.16, 0.16),
    roughness: 1, roughnessMap: scans.arm, aoMap: scans.arm,
    metalness: 0.14, metalnessMap: scans.arm,
    emissive: 0x04050a, vertexColors: true, userData: { sharedMaps: true },
  })
}

// Only the large sheet-metal surfaces need metric UVs. Bake them together in
// vehicle space; trim, rivets, piping and wheels keep their instanced batches.
export class Platework {
  private readonly parts: THREE.BufferGeometry[] = []

  private add(part: THREE.BufferGeometry, x: number, y: number, z: number, shade: number) {
    part.translate(x, y, z)
    const points = part.getAttribute('position'), normals = part.getAttribute('normal'), colors = []
    for (let i = 0; i < points.count; i++) {
      const h = points.getY(i), along = points.getX(i)
      // Cool sky on the rolled shoulder, warm spill along the cab sill.
      const fire = Math.exp(-(((along + 4.6) / 1.35) ** 2 + ((h - 2.3) / 0.75) ** 2))
      const sky = Math.exp(-(((normals.getY(i) - 0.77) / 0.21) ** 2))
      const value = shade * (0.68 + 0.11 * h + 1.2 * sky)
      colors.push(value + 2.8 * fire, value + 0.57 * fire, value)
    }
    part.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    this.parts.push(part)
  }

  box(x: number, y: number, length: number, height: number, width: number, shade: number) {
    const part = new THREE.BoxGeometry(length, height, width)
    const uv = part.getAttribute('uv'), normals = part.getAttribute('normal')
    for (let i = 0; i < uv.count; i++) {
      const w = normals.getX(i) ? width : length, h = normals.getY(i) ? width : height
      uv.setXY(i, uv.getX(i) * w / sheet, uv.getY(i) * h / sheet)
    }
    this.add(part, x, y, 0, shade)
  }

  drum(x: number, y: number, radius: number, length: number, shade: number, upright = false) {
    const part = new THREE.CylinderGeometry(radius, radius, length, 48)
    const uv = part.getAttribute('uv'), normals = part.getAttribute('normal')
    // Close the pattern at the seam, with planar UVs on both end plates.
    const turns = Math.max(1, Math.round(2 * Math.PI * radius / sheet))
    for (let i = 0; i < uv.count; i++) {
      if (normals.getY(i)) uv.setXY(i, uv.getX(i) * radius * 2 / sheet, uv.getY(i) * radius * 2 / sheet)
      else uv.setXY(i, uv.getX(i) * turns, uv.getY(i) * length / sheet)
    }
    if (!upright) part.rotateZ(-Math.PI / 2)
    this.add(part, x, y, 0, shade)
  }

  finish(group: THREE.Group, material: THREE.Material) {
    const mesh = new THREE.Mesh(mergeGeometries(this.parts), material)
    mesh.name = `${group.name} platework`
    group.add(mesh)
  }
}
