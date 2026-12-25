import * as T from 'three';

// Original soft vapour billows, drawn together rather than attaching a
// transparent material and sprites to every muzzle. Age is sampled directly
// from the clock so a seek doesn't leave a cloud at the previous head pose.
export function winterBreath(parent: T.Group, camera: T.PerspectiveCamera, heads: T.Mesh[]) {
  const wisps = 4;
  const geometry = new T.PlaneGeometry(1, 1);
  const density = new T.InstancedBufferAttribute(new Float32Array(heads.length * wisps), 1);
  geometry.setAttribute('density', density);
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute float density;
      varying float alpha;
      varying vec2 coord;
      void main() {
        coord = position.xy * 2.;
        alpha = density;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying float alpha;
      varying vec2 coord;
      void main() {
        float noise = sin(coord.x * 11. + sin(coord.y * 8.)) * cos(coord.y * 13. - coord.x * 7.);
        float edge = max(0., 1. - dot(coord, coord) + noise * .156);
        gl_FragColor = vec4(.84, .91, 1., alpha * edge * edge);
        #include <colorspace_fragment>
      }
    `,
  });
  const batch = new T.InstancedMesh(geometry, material, heads.length * wisps);
  batch.name = 'Winter breath';
  batch.boundingSphere = new T.Sphere(new T.Vector3(10, 1.6, 0), 6);
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  density.setUsage(T.DynamicDrawUsage);
  parent.add(batch);
  const transform = new T.Matrix4(), position = new T.Vector3(), size = new T.Vector3();
  const cycles = heads.map((_, i) => ({
    period: 2.18 + .12 * (i % 4) + .14 * Math.sin(i * 1.35),
    offset: 1.33 * i + .32 * Math.sin(i * 2.4) + .233 * Math.sin(3.47 * i),
  }));
  const view = new T.Quaternion(), spin = new T.Quaternion(), axis = new T.Vector3(0, 0, 1);
  function update(t: number) {
    const distance = Math.hypot(camera.position.x - 10, camera.position.y - 1.6, camera.position.z - parent.position.z);
    const visibility = 1 - T.MathUtils.smoothstep(distance, 19, 38);
    batch.count = 0;
    if (visibility) heads.forEach((head, i) => {
      const { period, offset } = cycles[i];
      for (let j = 0; j < wisps; j++) {
        const age = ((t + offset - j * .115 + period) % period) / 1.16;
        if (age < 0 || age >= 1) continue;
        const side = j % 2 ? 1 : -1;
        position.set(.415 + .58 * age, -.046 - .156 * age, side * (.078 + .051 * age));
        position.applyQuaternion(head.quaternion).add(head.position);
        position.y += .321 * age * age + .036 * Math.sin(i + 4 * age + j);
        position.z += .143 * age * Math.sin(1.7 * i + age);
        spin.setFromAxisAngle(axis, i + 2.3 * j + side * age * .76);
        view.copy(camera.quaternion).multiply(spin);
        size.set(.194 + .683 * age, .148 + .451 * age, 1);
        const alpha = .348 * visibility * T.MathUtils.smoothstep(age, 0, .16) * (1 - T.MathUtils.smoothstep(age, .17, 1));
        density.setX(batch.count, alpha);
        batch.setMatrixAt(batch.count++, transform.compose(position, view, size));
      }
    });
    batch.visible = batch.count > 0;
    if (batch.visible) {
      density.needsUpdate = true;
      batch.instanceMatrix.needsUpdate = true;
    }
  }
  return { update, dispose() { material.dispose(); } };
}
