import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface } from '../materials.ts';

export type Point = [number, number, number];
export type Dye = number | { color: number; yarn: 'fleece' | 'wool' };

// Paint soft occlusion into the vertex colours once, in the part's rest pose.
// The brush is ellipsoidal, with a full-strength core falling off to its rim.
export function shadow(g: T.BufferGeometry, [x, y, z]: Point, [w, h, d]: Point, strength: number) {
  const { position, color } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const r2 = ((position.getX(i) - x) / w) ** 2 + ((position.getY(i) - y) / h) ** 2 + ((position.getZ(i) - z) / d) ** 2;
    if (r2 >= 1) continue;
    const shade = 1 - strength * (1 - r2) ** 2;
    color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade);
  }
}

// Each rigid part is one draw. All shapes and colours are original procedural artwork.
export class Model {
  private pieces: T.BufferGeometry[] = [];
  private yarn: number[] = [];

  add(g: T.BufferGeometry, color: Dye, light?: number[]) {
    const c = new T.Color(typeof color === 'number' ? color : color.color);
    this.yarn.push(typeof color === 'number' ? 0 : color.yarn === 'wool' ? 1 : -1);
    const rgb = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < rgb.length; i += 3) {
      c.toArray(rgb, i);
      if (light) {
        const shade = light[i / 3];
        rgb[i] *= shade;
        rgb[i + 1] *= shade;
        rgb[i + 2] *= shade;
      }
    }
    g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    g.deleteAttribute('uv');
    this.pieces.push(g);
  }

  ball(c: Dye, [x, y, z]: Point, w: number, h = w, d = w, segments = 10, tilt = 0) {
    this.add(new T.SphereGeometry(1, segments, Math.max(3, Math.ceil(segments * .6)))
      .scale(w, h, d).rotateZ(tilt).translate(x, y, z), c);
  }

  box(c: Dye, [x, y, z]: Point, w: number, h: number, d: number, tilt = 0) {
    this.add(new T.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z), c);
  }

  rod(c: Dye, start: Point, end: Point, base: number, top = base, segments = 8, open = false) {
    const a = new T.Vector3(...start), b = new T.Vector3(...end);
    const dir = b.clone().sub(a);
    const center = a.lerp(b, .5);
    this.add(new T.CylinderGeometry(top, base, dir.length(), segments, 1, open)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()))
      .translate(center.x, center.y, center.z), c);
  }

  curve(c: Dye, radius: number, ...points: Point[]) {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    this.add(new T.TubeGeometry(path, points.length * 3, radius, 6), c);
  }

  geometry() {
    const merged = mergeGeometries(this.pieces);
    if (this.yarn.some(Boolean) && surface('wool') && surface('fleece')) {
      // Keep mixed surfaces in a single draw. Wrap the pattern around each
      // local panel in metres, with its seam at the back, before articulation.
      const count = merged.attributes.position.count;
      const mask = new Int8Array(count), uv = new Float32Array(2 * count);
      let start = 0;
      this.pieces.forEach((piece, i) => {
        const p = piece.attributes.position, yarn = this.yarn[i];
        if (yarn) {
          piece.computeBoundingBox();
          const bounds = piece.boundingBox!;
          const centre = bounds.getCenter(new T.Vector3());
          const radius = (bounds.max.x - bounds.min.x + bounds.max.z - bounds.min.z) / 4;
          const repeat = yarn > 0 ? .65 : 1.56;
          mask.fill(yarn, start, start + p.count);
          for (let j = 0; j < p.count; j++) {
            const x = p.getX(j) - centre.x, z = p.getZ(j) - centre.z;
            uv[2 * (start + j)] = Math.atan2(x, z) * radius / repeat;
            uv[2 * (start + j) + 1] = p.getY(j) / repeat;
          }
        }
        start += p.count;
      });
      merged.setAttribute('yarn', new T.BufferAttribute(mask, 1));
      merged.setAttribute('uv', new T.BufferAttribute(uv, 2));
    }
    for (const piece of this.pieces) piece.dispose();
    this.pieces = [];
    this.yarn = [];
    return merged;
  }

  mesh(name: string, material: T.Material, parent: T.Object3D, position: Point = [0, 0, 0]) {
    const mesh = new T.Mesh(this.geometry(), material);
    mesh.name = name;
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  }
}
