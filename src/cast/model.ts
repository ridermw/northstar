import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Point = [number, number, number];

// Each rigid part is one draw. All shapes and colours are original procedural artwork.
export class Model {
  private pieces: T.BufferGeometry[] = [];

  add(g: T.BufferGeometry, color: number, light?: number[]) {
    const c = new T.Color(color);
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

  ball(c: number, [x, y, z]: Point, w: number, h = w, d = w, segments = 10, tilt = 0) {
    this.add(new T.SphereGeometry(1, segments, Math.max(3, Math.ceil(segments * .6)))
      .scale(w, h, d).rotateZ(tilt).translate(x, y, z), c);
  }

  box(c: number, [x, y, z]: Point, w: number, h: number, d: number, tilt = 0) {
    this.add(new T.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z), c);
  }

  rod(c: number, start: Point, end: Point, base: number, top = base, segments = 8, open = false) {
    const a = new T.Vector3(...start), b = new T.Vector3(...end);
    const dir = b.clone().sub(a);
    const center = a.lerp(b, .5);
    this.add(new T.CylinderGeometry(top, base, dir.length(), segments, 1, open)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()))
      .translate(center.x, center.y, center.z), c);
  }

  curve(c: number, radius: number, ...points: Point[]) {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    this.add(new T.TubeGeometry(path, points.length * 3, radius, 6), c);
  }

  geometry() {
    const merged = mergeGeometries(this.pieces);
    for (const piece of this.pieces) piece.dispose();
    this.pieces = [];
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
