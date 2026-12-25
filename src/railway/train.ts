import * as THREE from 'three'
import { Batch } from './batch.ts'
import { CAR_OFFSETS, locomotiveDistance, routeLength, sampleTrack } from './route.ts'

const iron = 0x151826, black = 0x0b0e16, graphite = 0x353949, steel = 0x92939a
const gold = 0xf8ad4e, scarlet = 0xf32d1c, wine = 0xa61c26
const bronze = 0xb27a42, gunmetal = 0x535965
const sides = [-1, 1]
const drivers = [-3.76, -1.88, 0, 1.88, 3.76]
const tau = 2 * Math.PI
// A whole number of rotations per circuit prevents a crank jump on replay.
const wheelRadius = routeLength / (tau * Math.round(routeLength / (tau * 0.895)))
export const STACK_X = 4.96, STACK_Y = 6.32

function underframe(b: Batch, length: number, wheelbase: number) {
  b.box(black, 0, 1.05, 0, length, 0.42, 3.12)
  b.box(graphite, 0, 0.9, 0, length + 1, 0.25, 0.42)
  for (const end of sides) {
    const axle = wheelbase * end
    b.box(black, axle, 0.64, 0, 2.72, 0.42, 2.24)
    for (const side of sides) {
      b.box(graphite, axle, 0.64, side * 1.22, 2.2, 0.19, 0.11)
      for (const offset of [-0.84, 0.84]) {
        b.cyl(iron, axle + offset, 0.49, side * 1.03, 0.49, 0.32, 'z')
        b.cyl(0x6c6570, axle + offset, 0.49, side * 1.24, 0.16, 0.13, 'z')
      }
    }
  }
}

function coach(b: Batch, index: number) {
  underframe(b, 12.28, 4.1)
  b.box(wine, 0, 2.58, 0, 12.02, 2.86, 3.38)
  b.box(iron, 0, 4.06, 0, 12.4, 0.28, 3.62)
  b.barrel(iron, 0, 4.03, 12.38, 0.56, 1.84)
  for (const x of [-5, -3, -1, 1, 3, 5]) b.barrel(graphite, x, 4.03, 0.055, 0.59, 1.86)
  for (const x of [-4, -2, 0, 2, 4]) {
    b.cyl(iron, x, 4.61, 0, 0.18, 0.24)
    b.cyl(graphite, x, 4.73, 0, 0.23, 0.068)
  }
  for (const side of sides) {
    b.box(black, 6.15 * side, 2.58, 0, 0.4, 2.58, 1.84)
    b.box(0x631325, 0, 1.8, side * 1.696, 11.72, 0.78, 0.03)
    for (const y of [1.34, 2.18, 3.83]) b.box(gold, 0, y, side * 1.724, 11.88, 0.045, 0.05)
    for (const end of sides) {
      b.box(0x651828, 5.29 * end, 2.57, 1.71 * side, 0.92, 2.49, 0.05)
      b.box(0xffa455, 5.29 * end, 3, 1.747 * side, 0.49, 0.82, 0.04, 0, 0, true)
      b.box(gold, 5.58 * end, 2.19, 1.77 * side, 0.06, 0.26, 0.06)
      b.box(iron, 5.29 * end, 0.92, 1.57 * side, 1.13, 0.13, 0.52)
    }
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 1.055
      const light = [0xffad50, 0xffc66b, 0xff923d, 0xffd181, 0xffb658][(i * 3 + index) % 5]
      b.box(0x421520, x, 3, side * 1.73, 0.92, 1.42, 0.08)
      b.box(light, x, 3, side * 1.78, 0.74, 1.16, 0.04, 0, 0, true)
      b.box(0xffe2a0, x, 3.42, side * 1.81, 0.68, 0.22, 0.035, 0, 0, true)
      b.box(0x733a24, x, 3.29, side * 1.83, 0.8, 0.066, 0.05)
      b.box(0x904328, x, 2.85, side * 1.83, 0.044, 0.84, 0.045)
      b.box(gold, x, 2.35, side * 1.8, 0.92, 0.065, 0.12)
    }
    if (index === CAR_OFFSETS.length - 1) {
      b.box(0xff260d, -6.09, 2.06, side * 1.37, 0.21, 0.32, 0.28, 0, 0, true)
    }
  }
}

function tender(b: Batch) {
  underframe(b, 7.84, 2.42)
  b.box(iron, 0, 2.57, 0, 7.66, 2.71, 3.32)
  b.box(black, 0, 3.91, 0, 7.84, 0.19, 3.43)
  b.oval(black, -0.1, 3.86, 0, 3.46, 0.64, 1.51)
  for (let i = 0; i < 45; i++) {
    const x = 3 * Math.cos(i * 7.4), z = Math.sin(i * 11.3)
    b.oval(i % 2 ? iron : black, x, 4.39 - 0.038 * x * x - 0.17 * z * z, z, 0.35, 0.21, 0.33)
  }
  for (const side of sides) {
    b.box(scarlet, 0, 1.24, side * 1.69, 7.8, 0.105, 0.1)
    b.hoop(gold, 0, 2.61, side * 1.69, 0.51)
    for (let i = 0; i < 4; i++) b.box(gold, 0, 2.61, side * 1.7, i % 2 ? 0.59 : 0.88, 0.068, 0.048, 0, i * Math.PI / 4)
    b.box(gold, 0, 3.06, side * 1.7, 0.09, 0.47, 0.046)
    b.cyl(gold, 0, 2.61, side * 1.71, 0.12, 0.08, 'z')
  }
}

export const lamps = [
  { x: 6.53, y: 3.49, z: 0, r: 0.44 },
  { x: 6.88, y: 1.7, z: 1.06, r: 0.23 },
  { x: 6.88, y: 1.7, z: -1.06, r: 0.23 },
]

function locomotive(b: Batch) {
  b.box(black, -0.14, 1.33, 0, 14.65, 1.04, 1.67)
  b.box(iron, -0.4, 1.96, 0, 14.04, 0.26, 3.59)
  b.box(iron, -5.58, 3.41, 0, 3.23, 2.99, 3.36)
  b.box(black, -5.58, 4.94, 0, 3.81, 0.27, 3.86)
  b.barrel(graphite, -5.58, 5, 3.82, 0.34, 1.93)
  b.cyl(0x222634, 0.83, 3.44, 0, 1.38, 10.42, 'x')
  b.cyl(black, 5.19, 3.44, 0, 1.408, 1.93, 'x')
  for (const x of [-3.81, -2.35, -0.92, 0.51, 1.94, 3.37, 4.25, 6.14]) {
    b.cyl(black, x, 3.44, 0, 1.433, 0.143, 'x')
    b.cyl(gunmetal, x - 0.062, 3.44, 0, 1.445, 0.023, 'x')
    b.cyl(x > 4 ? bronze : steel, x + 0.06, 3.44, 0, 1.445, 0.023, 'x')
    for (const side of sides) {
      b.box(graphite, x, 3.68, 1.454 * side, 0.077, 0.16, 0.225)
      b.box(bronze, x, 3.68, 1.558 * side, 0.053, 0.051, 0.046)
      for (const dy of [-0.68, -0.38, -0.08, 0.53, 0.83, 1.09]) {
        b.box(gunmetal, x, 3.44 + dy, side * Math.sqrt(1.445 ** 2 - dy ** 2), 0.049, 0.061, 0.064)
      }
    }
  }
  for (const x of [-2.59, -0.46, 2.1]) {
    b.cyl(black, x, 4.97, 0, 0.54, 0.71)
    b.oval(iron, x, 5.33, 0, 0.54, 0.21, 0.54)
    b.cyl(graphite, x, 5.34, 0, 0.57, 0.08)
    b.cyl(gunmetal, x, 4.84, 0, 0.59, 0.062)
  }
  b.cyl(bronze, 0.88, 5.03, 0, 0.11, 0.66)
  b.cyl(gold, 0.88, 5.3, 0, 0.145, 0.085)
  b.cyl(black, STACK_X, 5.44, 0, 0.46, 1.68)
  b.cyl(graphite, STACK_X, 4.84, 0, 0.62, 0.19)
  b.cyl(iron, STACK_X, 6.16, 0, 0.63, 0.28)
  b.cyl(gold, STACK_X, 6.27, 0, 0.647, 0.056)
  b.cyl(black, STACK_X, 6.32, 0, 0.52, 0.05)
  b.cyl(iron, 6.23, 3.44, 0, 1.32, 0.19, 'x')
  b.hoop(gunmetal, 6.32, 3.44, 0, 1.13, true)
  b.cyl(black, 6.335, 3.44, 0, 0.99, 0.12, 'x')
  b.hoop(graphite, 6.39, 3.44, 0, 0.92, true)
  b.cyl(graphite, 6.405, 3.49, 0, 0.705, 0.09, 'x')
  b.cyl(bronze, 6.485, 3.49, 0, 0.642, 0.08, 'x')
  b.box(iron, 6.45, 4.096, 0, 0.67, 0.084, 0.76)
  b.box(graphite, 6.29, 4.79, 0, 0.26, 0.44, 0.64)
  b.box(black, 6.423, 4.79, 0, 0.025, 0.37, 0.57)
  for (const side of sides) {
    for (const y of [3.11, 3.81]) {
      b.box(graphite, 6.418, y, side * 0.87, 0.11, 0.09, 0.46)
      b.cyl(gunmetal, 6.46, y, side * 1.04, 0.07, 0.23)
    }
  }
  for (let i = 0; i < 20; i++) {
    const a = i * tau / 20
    b.box(i % 5 ? steel : bronze, 6.397, 3.44 + Math.sin(a) * 1.13, Math.cos(a) * 1.13, 0.082, 0.067, 0.067)
  }
  b.box(black, 6.29, 1.57, 0, 0.76, 0.91, 3.28)
  b.box(scarlet, 6.7, 1.09, 0, 0.29, 0.27, 3.84)
  b.box(gunmetal, 6.74, 1.23, 0, 0.296, 0.052, 3.84)
  b.box(iron, 6.83, 1.36, 0, 0.82, 0.22, 0.4)
  b.box(graphite, 7.19, 1.41, 0, 0.18, 0.32, 0.5)
  b.box(scarlet, 7.855, 0.23, 0, 0.29, 0.18, 3.43)
  for (let i = -6; i <= 6; i++) {
    b.box(Math.abs(i) === 6 ? scarlet : iron, 7.25, 0.65, i * 0.27, 1.49, 0.123, 0.111, 0, -0.65)
    b.box(steel, 6.852, 1.097, i * 0.27, 0.035, 0.05, 0.05)
  }
  for (const { x, y, z, r } of lamps) {
    b.cyl(black, x - 0.15, y, z, r * 1.42, 0.45, 'x')
    b.cyl(steel, x + 0.04, y, z, r * 1.23, 0.061, 'x')
    b.hoop(gold, x + 0.08, y, z, r * 1.15, true)
  }
  for (const side of sides) {
    for (const x of [-6.06, -5.02]) {
      b.box(gold, x, 4.02, side * 1.69, 0.84, 1.17, 0.08)
      b.box(0xffb45f, x, 4.02, side * 1.74, 0.7, 1.01, 0.06, 0, 0, true)
      b.box(iron, x, 4.21, side * 1.793, 0.76, 0.07, 0.05)
    }
    b.box(gold, -5.55, 2.75, side * 1.7, 0.63, 0.31, 0.06)
    b.box(steel, -0.52, 2.017, side * 1.803, 13.73, 0.066, 0.042)
    b.cyl(gunmetal, 0.95, 3.68, side * 1.548, 0.045, 10.3, 'x')
    b.cyl(black, 0.67, 2.39, side * 1.27, 0.114, 9.78, 'x')
    b.cyl(graphite, 0.13, 2.65, side * 1.36, 0.053, 8.64, 'x')
    for (const x of [-2.74, -1.19, 1.82, 3.56]) {
      b.cyl(gunmetal, x, 2.39, side * 1.27, 0.144, 0.084, 'x')
    }
    b.box(graphite, 4.75, 2.59, side * 1.36, 0.75, 0.107, 0.11, 0, -0.46)
    b.cyl(graphite, 5.09, 2.27, side * 1.36, 0.063, 0.42)
    b.box(graphite, 6.25, 1.69, side * 1.72, 1.34, 0.125, 0.15, 0, -0.8)
    b.cyl(iron, 5.55, 1.07, side * 1.4, 0.36, 1.53, 'x')
    for (const x of [4.83, 6.28]) {
      b.cyl(gunmetal, x, 1.07, side * 1.4, 0.39, 0.11, 'x')
      b.cyl(graphite, x, 1.07, side * 1.4, 0.31, 0.16, 'x')
    }
    b.box(iron, 3.78, 1.36, side * 1.48, 2.16, 0.092, 0.13)
    b.box(gunmetal, 3.78, 1.32, side * 1.54, 2.12, 0.04, 0.053)
    for (const x of [-6.64, -5.49, 5.3, 6.42]) {
      b.cyl(iron, x, 0.51, side * 1.03, 0.51, 0.29, 'z')
      b.hoop(scarlet, x, 0.51, side * 1.18, 0.42)
    }
    for (const x of drivers) {
      b.cyl(black, x, wheelRadius, side * 1.01, wheelRadius, 0.23, 'z')
      b.hoop(scarlet, x, wheelRadius, side * 1.15, wheelRadius - 0.06)
      b.cyl(scarlet, x, wheelRadius, side * 1.2, 0.23, 0.22, 'z')
      b.cyl(steel, x, wheelRadius, side * 1.33, 0.098, 0.07, 'z')
    }
  }
}

function runningGear(engine: THREE.Group, material: THREE.Material) {
  const spokes = new THREE.InstancedMesh(new THREE.BoxGeometry(1.62, 0.064, 0.1), new THREE.MeshPhongMaterial({ color: scarlet, emissive: 0x360402 }), drivers.length * 2 * 7)
  engine.add(spokes)
  const gears = sides.map(side => {
    const group = new THREE.Group()
    const b = new Batch()
    b.box(scarlet, 0, 0, side * 1.425, 7.67, 0.15, 0.11)
    b.box(steel, 0, 0.047, side * 1.486, 7.67, 0.034, 0.022)
    for (const x of drivers) {
      b.cyl(scarlet, x, 0, side * 1.39, 0.159, 0.39, 'z')
      b.cyl(steel, x, 0, side * 1.59, 0.102, 0.069, 'z')
      b.box(graphite, x, 0, side * 1.63, 0.083, 0.083, 0.072)
    }
    b.finish(group, material)
    const piston = new THREE.Group()
    const rod = new Batch()
    rod.box(wine, 0, 0, 0, 3.51, 0.17, 0.103)
    rod.box(steel, 0, 0.052, side * 0.054, 3.44, 0.04, 0.012)
    for (const x of [-1.755, 1.755]) rod.box(gunmetal, x, 0, 0, 0.25, 0.28, 0.119)
    rod.finish(piston, material)
    const slide = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.084, 0.092), material)
    engine.add(group, piston, slide)
    return { group, piston, slide, side }
  })
  const matrix = new THREE.Matrix4()
  return (distance: number) => {
    let i = 0
    for (const { group, piston, slide, side } of gears) {
      const angle = -distance / wheelRadius + side * Math.PI / 4
      for (const x of drivers) {
        for (let j = 0; j < 7; j++) {
          matrix.makeRotationZ(angle + j * Math.PI / 7).setPosition(x, wheelRadius, side * 1.18)
          spokes.setMatrixAt(i++, matrix)
        }
      }
      const dx = 0.44 * Math.cos(angle), y = wheelRadius + 0.44 * Math.sin(angle)
      group.position.set(dx, y, 0)
      const reach = Math.sqrt(3.51 ** 2 - (1.07 - y) ** 2)
      piston.position.set(dx + reach / 2, (1.07 + y) / 2, side * 1.68)
      piston.rotation.z = Math.atan2(1.07 - y, reach)
      slide.position.set(dx + reach + 0.99, 1.07, side * 1.654)
    }
    spokes.instanceMatrix.needsUpdate = true
  }
}

export function buildTrain(parent: THREE.Group) {
  const metal = new THREE.MeshPhongMaterial({ color: new THREE.Color(2.45, 1.85, 1.45), specular: 0x67718a, shininess: 32, emissive: 0x050509 })
  const cars = CAR_OFFSETS.map((offset, index) => {
    const group = new THREE.Group()
    group.name = index === 0 ? 'Locomotive' : index === 1 ? 'Tender' : `Coach ${index - 1}`
    const b = new Batch()
    if (index === 0) locomotive(b)
    else if (index === 1) tender(b)
    else coach(b, index)
    b.finish(group, metal, index === 0 ? 24 : 12)
    parent.add(group)
    return { group, offset }
  })
  const engine = cars[0].group
  const animateGear = runningGear(engine, metal)
  const lens = new THREE.MeshBasicMaterial({ color: 0xfff5cf })
  for (const { x, y, z, r } of lamps) {
    const light = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12), lens)
    light.scale.x = 0.66
    light.position.set(x + 0.12, y, z)
    engine.add(light)
  }
  return { engine, update(t: number) {
    const d = locomotiveDistance(t)
    for (const { group, offset } of cars) {
      const { position, forward } = sampleTrack(d - offset)
      group.position.copy(position)
      group.rotation.y = -Math.atan2(forward.z, forward.x)
    }
    animateGear(d)
  } }
}
