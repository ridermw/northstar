import * as T from 'three';
import { Model, type Dye, type Point } from './model.ts';

export const knit = (color: number): Dye => ({ color, yarn: 'wool' });
export const fleece = (color: number): Dye => ({ color, yarn: 'fleece' });

// Original procedural patterns. Each cross-section specifies centre, half-width,
// depth and dyed-in shade (at a seam, under a fold or at the root of a curl).
type Section = [...Point, number, number, number?];

export function sweep(m: Model, color: Dye, sections: Section[], sides = 10, steps = 3) {
  const spine = new T.CatmullRomCurve3(sections.map(([x, y, z]) => new T.Vector3(x, y, z)));
  const positions: number[] = [], indices: number[] = [], light: number[] = [];
  const rows = (sections.length - 1) * steps;
  for (let row = 0; row <= rows; row++) {
    const i = Math.min(sections.length - 2, Math.floor(row / steps));
    const a = sections[i], b = sections[i + 1], u = row / steps - i;
    const w = T.MathUtils.lerp(a[3], b[3], u), d = T.MathUtils.lerp(a[4], b[4], u);
    const shade = T.MathUtils.lerp(a[5] ?? 1, b[5] ?? 1, u);
    const center = spine.getPoint(row / rows), tangent = spine.getTangent(row / rows);
    const across = new T.Vector3(tangent.y, -tangent.x, 0).normalize();
    const front = new T.Vector3().crossVectors(across, tangent);
    for (let k = 0; k < sides; k++) {
      const angle = k * Math.PI * 2 / sides;
      const p = center.clone().addScaledVector(across, w * Math.sin(angle)).addScaledVector(front, d * Math.cos(angle));
      positions.push(p.x, p.y, p.z);
      light.push(shade);
      if (row < rows) {
        const j = row * sides + k, next = row * sides + (k + 1) % sides;
        indices.push(j, next, j + sides, next, next + sides, j + sides);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  m.add(geometry, color, light);
}

export function piping(m: Model, color: Dye, center: Point, r: number, tube: number, depth = 1) {
  m.add(new T.TorusGeometry(r, tube, 6, 36).rotateX(Math.PI / 2).scale(1, 1, depth).translate(...center), color);
}

// Broken clusters of snow caught on a raised seam.
export function dust(m: Model, count: number, path: (t: number) => Point, size = .01) {
  for (let i = 0; i < count; i++) {
    const t = (i + .5 + .27 * Math.sin(7.67 * i)) / count;
    const [x, y, z] = path(t);
    const r = size * (.82 + .32 * Math.sin(1.87 * i));
    m.ball(i % 3 ? 0xfff4df : 0xe1eaff, [x, y + r * .2, z], 1.43 * r, .81 * r, r, 6, .31 * Math.cos(i));
  }
}
