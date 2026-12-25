import * as THREE from 'three'
import { Batch } from './batch.ts'
import { surface } from '../materials.ts'
import { Platework, plateMaterial } from './plate.ts'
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

const faces = [7.465, 3.92, 6.14]
// Inset pivots limit link articulation as the longer engine and shorter tender
// swing by different amounts. The drawbar passes through a flared socket.
const pivotInset = 0.18

function bogies(b: Batch, index: number) {
  const engine = index === 0, axle = index === 1 ? 2.42 : 4.1
  if (!engine) {
    const length = 2 * faces[Math.min(index, 2)]
    b.box(black, 0, 1.05, 0, length, 0.42, 3.12)
    b.box(graphite, 0, 0.9, 0, length, 0.25, 0.42)
  }
  // The leading and trailing trucks have different wheelbases. The five
  // coupled driving axles stay on the rigid frame with their connecting rods.
  const trucks = engine ? [[-6.065, 0.575], [5.86, 0.56]] : [[-axle, 0.84], [axle, 0.84]]
  return trucks.map(([center, half]) => {
    const pivot = new THREE.Matrix4()
    b.mount(pivot, () => {
      b.box(black, center, 0.64, 0, engine ? 1.72 : 2.72, 0.42, engine ? 1.82 : 2.24)
      for (const side of sides) {
        if (!engine) b.box(graphite, center, 0.64, side * 1.22, 2.2, 0.19, 0.11)
        for (const x of [center - half, center + half]) {
          if (engine) {
            b.cyl(iron, x, 0.51, side * 1.03, 0.51, 0.29, 'z')
            b.hoop(scarlet, x, 0.51, side * 1.18, 0.42)
            b.cyl(gunmetal, x, 0.51, side * 1.185, 0.16, 0.13, 'z')
            b.cyl(steel, x, 0.51, side * 1.25, 0.079, 0.052, 'z')
          } else {
            b.cyl(iron, x, 0.49, side * 1.03, 0.49, 0.32, 'z')
            b.cyl(0x6c6570, x, 0.49, side * 1.24, 0.16, 0.13, 'z')
          }
        }
      }
    })
    return { center, pivot }
  })
}

function buffers(b: Batch, end: number, face: number, gap: number) {
  b.box(gunmetal, end * (face - 0.1), 0.98, 0, 0.24, 0.26, 0.4)
  for (const side of sides) {
    b.cyl(graphite, end * face, 1.02, side * 1.19, 0.135, gap * 0.15, 'x')
    b.cyl(gunmetal, end * (face + gap * 0.08), 1.02, side * 1.19, 0.18, 0.031, 'x')
  }
}

function passenger(b: Batch, x: number, side: number, facing: number, hat: boolean) {
  const seat = x - facing * 0.15, z = side * 1.64
  b.box(0x651e18, seat, 2.6, z, 0.085, 0.43, 0.15)
  b.oval(0x391d1b, x, 2.55, z, 0.16, 0.23, 0.13)
  b.oval(0x633226, x + facing * 0.044, 2.865, z, 0.119, 0.149, 0.11)
  b.oval(0x251e29, x, 2.926, z, 0.131, 0.12, 0.126)
  b.box(0x673825, x + facing * 0.16, 2.86, z, 0.052, 0.046, 0.07)
  if (hat) b.box(0x32232a, x + facing * 0.03, 2.95, z, 0.36, 0.05, 0.24)
}

function coach(b: Batch, index: number) {
  b.box(wine, 0, 1.77, 0, 12.02, 1.24, 3.38)
  b.box(wine, 0, 3.785, 0, 12.02, 0.45, 3.38)
  b.box(wine, 0, 3, 0, 12.02, 1.24, 3.01)
  b.box(iron, 0, 4.06, 0, 12.4, 0.28, 3.62)
  b.barrel(iron, 0, 4.03, 12.38, 0.56, 1.84)
  for (const x of [-5, -3, -1, 1, 3, 5]) b.barrel(graphite, x, 4.03, 0.055, 0.59, 1.86)
  for (const x of [-4, -2, 0, 2, 4]) {
    b.cyl(iron, x, 4.61, 0, 0.18, 0.24)
    b.cyl(graphite, x, 4.73, 0, 0.23, 0.068)
  }
  for (const side of sides) {
    b.box(wine, 5.32 * side, 3, 0, 1.38, 1.23, 3.38)
    if ((side === 1 && index > 2) || (side === -1 && index < CAR_OFFSETS.length - 1)) {
      b.box(black, 6.13 * side, 2.58, 0, 0.36, 2.58, 1.84)
      for (const x of [6.06, 6.17, 6.28]) b.box(graphite, x * side, 2.58, 0, 0.047, 2.65, 1.95)
    }
    b.box(0x631325, 0, 1.8, side * 1.696, 11.72, 0.78, 0.03)
    for (const y of [1.34, 2.18, 3.83]) b.box(gold, 0, y, side * 1.724, 11.88, 0.045, 0.05)
    for (const end of sides) {
      b.box(0x651828, 5.29 * end, 2.57, 1.71 * side, 0.92, 2.49, 0.05)
      b.box(0xffa455, 5.29 * end, 3, 1.747 * side, 0.49, 0.82, 0.04, 0, 0, true)
      b.box(gold, 5.58 * end, 2.19, 1.77 * side, 0.06, 0.26, 0.06)
      b.box(iron, 5.29 * end, 0.92, 1.57 * side, 1.13, 0.13, 0.52)
      b.cyl(bronze, 5.84 * end, 2.48, side * 1.76, 0.028, 1.95)
    }
    b.box(0xffb45c, 0, 3, side * 1.516, 9.56, 1.18, 0.02, 0, 0, true)
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 1.055
      const light = [0xffad50, 0xffc66b, 0xff923d, 0xffd181, 0xffb658][(i * 3 + index) % 5]
      if (i < 8) b.box(wine, x + 0.5275, 3, side * 1.635, 0.305, 1.23, 0.125)
      for (const edge of sides) b.box(0x421520, x + edge * 0.416, 3, side * 1.739, 0.092, 1.39, 0.093)
      b.box(light, x, 3, side * 1.543, 1.035, 1.16, 0.028, 0, 0, true)
      b.box(0xe97432, x, 2.54, side * 1.564, 1.035, 0.27, 0.012, 0, 0, true)
      b.box(0x421520, x, 3.635, side * 1.74, 0.91, 0.14, 0.08)
      const seat = (i * 7 + index * 5 + side) % 11
      if (seat < 3) passenger(b, x + (seat === 1 ? 0.12 : -0.12), side, seat === 1 ? -1 : 1, seat === 2)
      if (seat === 4 || seat === 7) {
        b.box(bronze, x - 0.18, 2.58, side * 1.66, 0.032, 0.32, 0.04)
        b.box(0xffefad, x - 0.18, 2.763, side * 1.66, 0.2, 0.15, 0.12, 0, 0, true)
      }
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

function tender(b: Batch, plate?: Platework) {
  if (plate) plate.box(0, 2.57, 7.66, 2.71, 3.32, 1)
  else b.box(iron, 0, 2.57, 0, 7.66, 2.71, 3.32)
  b.box(black, 0, 3.91, 0, 7.84, 0.19, 3.43)
  b.oval(black, -0.1, 3.86, 0, 3.46, 0.64, 1.51)
  for (let i = 0; i < 45; i++) {
    const x = 3 * Math.cos(i * 7.4), z = Math.sin(i * 11.3)
    b.oval(i % 2 ? iron : black, x, 4.39 - 0.038 * x * x - 0.17 * z * z, z, 0.35, 0.21, 0.33)
  }
  for (const side of sides) {
    b.box(scarlet, 0, 1.24, side * 1.69, 7.8, 0.105, 0.1)
    for (const y of [1.42, 3.75]) {
      b.box(gunmetal, 0, y, side * 1.68, 7.64, 0.052, 0.058)
      for (let i = -12; i <= 12; i++) b.cyl(graphite, i * 0.29, y + (y < 2 ? 0.11 : -0.11), side * 1.68, 0.039, 0.062, 'z')
    }
    for (const end of sides) {
      const x = end * 3.63
      b.box(graphite, x, 2.57, side * 1.68, 0.132, 2.44, 0.092)
      b.cyl(gunmetal, end * 3.87, 2.38, side * 1.55, 0.035, 2.1)
      for (const y of [1.37, 3.39]) b.box(gunmetal, end * 3.81, y, side * 1.55, 0.19, 0.08, 0.09)
    }
    b.hoop(gold, 0, 2.61, side * 1.69, 0.51)
    b.hoop(bronze, 0, 2.61, side * 1.69, 0.61)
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

function locomotive(b: Batch, plate?: Platework) {
  b.box(black, -0.14, 1.33, 0, 14.65, 1.04, 1.67)
  b.box(iron, -7.365, 1.08, 0, 0.2, 0.46, 3.04)
  b.box(iron, -0.4, 1.96, 0, 14.04, 0.26, 3.59)
  if (plate) plate.box(-5.58, 3.41, 3.23, 2.99, 3.36, 0.59)
  else b.box(iron, -5.58, 3.41, 0, 3.23, 2.99, 3.36)
  b.box(black, -5.58, 4.94, 0, 3.81, 0.27, 3.86)
  b.barrel(graphite, -5.58, 5, 3.82, 0.34, 1.93)
  if (plate) {
    plate.drum(0.83, 3.44, 1.38, 10.42, 1)
    plate.drum(5.19, 3.44, 1.408, 1.93, 0.42)
  } else {
    b.cyl(0x222634, 0.83, 3.44, 0, 1.38, 10.42, 'x')
    b.cyl(black, 5.19, 3.44, 0, 1.408, 1.93, 'x')
  }
  for (const side of sides) {
    b.cyl(steel, 0.78, 4.09, side * 1.237, 0.022, 9.92, 'x')
    b.cyl(graphite, 0.78, 4.028, side * 1.278, 0.042, 9.92, 'x')
    for (let j = 0; j < 35; j++) {
      b.cyl(gunmetal, -3.79 + j * 0.277, 3.86, side * 1.34, 0.029, 0.059, 'z')
    }
  }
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
    if (plate) plate.drum(x, 4.97, 0.54, 0.71, 0.49, true)
    else b.cyl(black, x, 4.97, 0, 0.54, 0.71)
    b.oval(iron, x, 5.33, 0, 0.54, 0.21, 0.54)
    b.cyl(graphite, x, 5.34, 0, 0.57, 0.08)
    b.cyl(gunmetal, x, 4.84, 0, 0.59, 0.062)
    b.cyl(bronze, x, 5.385, 0, 0.543, 0.023)
    b.cyl(black, x, 5.55, 0, 0.158, 0.075)
    for (let i = 0; i < 12; i++) {
      const a = tau * i / 12
      b.cyl(gunmetal, x + Math.cos(a) * 0.55, 4.89, Math.sin(a) * 0.55, 0.029, 0.058)
    }
  }
  b.cyl(bronze, 0.88, 5.03, 0, 0.11, 0.66)
  b.cyl(gold, 0.88, 5.3, 0, 0.145, 0.085)
  if (plate) plate.drum(STACK_X, 5.44, 0.46, 1.68, 0.41, true)
  else b.cyl(black, STACK_X, 5.44, 0, 0.46, 1.68)
  for (let i = 0; i < 5; i++) {
    b.cyl(iron, STACK_X, 5.785 + i * 0.055, 0, 0.469 + 0.005 * i * i, 0.062)
    b.cyl(black, STACK_X, 5.158 - i * 0.051, 0, 0.463 + 0.006 * i * i, 0.058)
  }
  b.cyl(graphite, STACK_X, 4.84, 0, 0.62, 0.19)
  b.cyl(iron, STACK_X, 6.16, 0, 0.63, 0.28)
  b.cyl(gunmetal, STACK_X, 6.02, 0, 0.556, 0.065)
  b.cyl(bronze, STACK_X, 4.957, 0, 0.503, 0.049)
  b.cyl(gold, STACK_X, 6.27, 0, 0.647, 0.056)
  b.cyl(black, STACK_X, 6.32, 0, 0.52, 0.05)
  b.cyl(0x030405, STACK_X, 6.351, 0, 0.445, 0.015)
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
  b.cyl(gunmetal, 7.28, 1.4, -0.15, 0.13, 0.34)
  b.cyl(bronze, 7.28, 1.58, -0.15, 0.075, 0.041)
  b.box(gunmetal, 7.398, 1.4, -0.047, 0.17, 0.24, 0.26)
  b.box(graphite, 7.46, 1.4, 0.085, 0.125, 0.24, 0.111)
  for (const side of sides) {
    for (let i = 0; i < 4; i++) b.hoop(i % 2 ? bronze : steel, 7.19 - i * 0.09, 1.29 - Math.sin(i * 0.94) * 0.095, side * 0.24, 0.098, i % 2 === 0)
  }
  b.box(scarlet, 7.855, 0.23, 0, 0.29, 0.18, 3.43)
  for (let i = -6; i <= 6; i++) {
    b.box(Math.abs(i) === 6 ? scarlet : iron, 7.25, 0.65, i * 0.27, 1.49, 0.123, 0.111, 0, -0.65)
    b.box(steel, 6.852, 1.097, i * 0.27, 0.035, 0.05, 0.05)
  }
  for (const { x, y, z, r } of lamps) {
    b.cyl(black, x - 0.15, y, z, r * 1.42, 0.45, 'x')
    b.cyl(steel, x + 0.04, y, z, r * 1.23, 0.061, 'x')
    b.hoop(gold, x + 0.08, y, z, r * 1.15, true)
    b.hoop(bronze, x + 0.12, y, z, r, true)
    for (let j = 0; j < 8; j++) {
      const a = j * tau / 8
      b.cyl(gold, x + 0.086, y + r * 1.31 * Math.sin(a), z + r * 1.31 * Math.cos(a), r * 0.076, 0.077, 'x')
    }
  }
  for (const side of sides) {
    for (const x of [-6.06, -5.02]) {
      b.box(gold, x, 4.02, side * 1.69, 0.84, 1.17, 0.08)
      b.box(0xffb45f, x, 4.02, side * 1.74, 0.7, 1.01, 0.06, 0, 0, true)
      b.box(iron, x, 4.21, side * 1.793, 0.76, 0.07, 0.05)
      b.box(0xffdb8b, x, 4.372, side * 1.778, 0.69, 0.24, 0.021, 0, 0, true)
      b.box(0xc7662f, x, 3.61, side * 1.778, 0.69, 0.165, 0.021, 0, 0, true)
      b.box(bronze, x, 3.47, side * 1.76, 0.94, 0.067, 0.16)
    }
    b.oval(0x392320, -4.97, 3.81, side * 1.789, 0.18, 0.21, 0.049)
    b.oval(0x623523, -4.92, 4.023, side * 1.787, 0.108, 0.128, 0.046)
    b.box(0x29202b, -4.89, 4.11, side * 1.804, 0.296, 0.077, 0.083)
    b.box(gold, -5.55, 2.75, side * 1.7, 0.63, 0.31, 0.06)
    b.box(0x522c1c, -5.55, 2.75, side * 1.737, 0.55, 0.24, 0.025)
    for (const end of sides) {
      b.box(bronze, -5.55 + end * 0.23, 2.75, side * 1.76, 0.042, 0.052, 0.035)
      b.box(gunmetal, -5.57 + end * 1.53, 3.4, side * 1.69, 0.047, 2.67, 0.048)
      b.box(bronze, -5.55, 2.75 + end * 0.405, side * 1.701, 2.67, 0.021, 0.035)
    }
    for (let j = 0; j < 4; j++) b.box(gold, -5.55, 2.75, side * 1.76, j % 2 ? 0.137 : 0.21, 0.025, 0.03, 0, j * Math.PI / 4)
    b.box(steel, -0.52, 2.017, side * 1.803, 13.73, 0.066, 0.042)
    for (let i = 0; i < 38; i++) {
      b.cyl(i % 5 ? graphite : bronze, -7.14 + i * 0.36, 1.9, side * 1.799, 0.034, 0.045, 'z')
    }
    b.cyl(gunmetal, 0.95, 3.68, side * 1.548, 0.045, 10.3, 'x')
    // Fix the handrail and bypass pipes to the boiler jacket between bands.
    for (const x of [-3.29, -1.66, 0.22, 2.53, 4.83]) {
      b.cyl(graphite, x, 3.68, side * 1.45, 0.043, 0.27, 'z')
      b.cyl(bronze, x, 3.68, side * 1.55, 0.063, 0.068, 'x')
      b.box(iron, x, 2.33, side * 1.26, 0.093, 0.54, 0.12)
      b.cyl(iron, x, 2.39, side * 1.065, 0.056, 0.58, 'z')
    }
    b.cyl(black, 0.67, 2.39, side * 1.27, 0.114, 9.78, 'x')
    b.cyl(graphite, 0.13, 2.65, side * 1.36, 0.053, 8.64, 'x')
    for (const x of [-2.74, -1.19, 1.82, 3.56]) {
      b.cyl(gunmetal, x, 2.39, side * 1.27, 0.144, 0.084, 'x')
    }
    b.box(graphite, 4.75, 2.59, side * 1.36, 0.75, 0.107, 0.11, 0, -0.46)
    b.cyl(graphite, 5.09, 2.27, side * 1.36, 0.063, 0.42)
    // A slotted ashpan under the cab throws a little light on the rear driver.
    b.box(iron, -4.79, 1.39, side * 0.91, 1.81, 0.88, 0.42)
    for (let slot = 0; slot < 5; slot++) {
      b.box(slot === 2 ? 0xff9c40 : 0xda4815, -5.26 + slot * 0.19, 1.42, side * 1.126, 0.095, 0.23, 0.035, 0, 0, true)
    }
    b.box(graphite, 6.25, 1.69, side * 1.72, 1.34, 0.125, 0.15, 0, -0.8)
    b.cyl(iron, 5.55, 1.07, side * 1.4, 0.36, 1.53, 'x')
    for (const x of [4.83, 6.28]) {
      b.cyl(gunmetal, x, 1.07, side * 1.4, 0.39, 0.11, 'x')
      b.cyl(graphite, x, 1.07, side * 1.4, 0.31, 0.16, 'x')
      b.cyl(bronze, x, 1.07, side * 1.4, 0.394, 0.024, 'x')
    }
    b.box(iron, 3.78, 1.36, side * 1.48, 2.16, 0.092, 0.13)
    b.box(gunmetal, 3.78, 1.32, side * 1.54, 2.12, 0.04, 0.053)
    for (const x of drivers) {
      b.cyl(black, x, wheelRadius, side * 1.01, wheelRadius, 0.23, 'z')
      b.cyl(gunmetal, x, wheelRadius, side * 1.11, wheelRadius - 0.007, 0.042, 'z')
      b.cyl(black, x, wheelRadius, side * 1.127, wheelRadius - 0.055, 0.018, 'z')
      b.hoop(scarlet, x, wheelRadius, side * 1.15, wheelRadius - 0.06)
      b.cyl(scarlet, x, wheelRadius, side * 1.2, 0.23, 0.22, 'z')
      b.cyl(steel, x, wheelRadius, side * 1.33, 0.098, 0.07, 'z')
    }
  }
}

function runningGear(engine: THREE.Group, material: THREE.Material) {
  const spokes = new THREE.InstancedMesh(new THREE.BoxGeometry(1.62, 0.064, 0.1), new THREE.MeshPhongMaterial({ color: scarlet, emissive: 0x440904 }), drivers.length * 2 * 7)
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

// Lengthwise burnishing, pits and fine scratches on the rolled boiler sheet.
// One wear map modulates the paint and the reflection together.
function enamel(seed: number) {
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const size = 256, pixels = new Uint8Array(size * size * 4)
  for (let x = 0; x < size; x++) {
    const brushing = 21 * random() + 12 * Math.sin(x * 0.55)
    const scratch = random() ** 10, center = random() * size
    for (let y = 0; y < size; y++) {
      const i = 4 * (y * size + x)
      const wear = 84 * random() ** 9 + 115 * scratch * Math.max(0, 1 - Math.abs(y - center) / 54)
      const tone = Math.min(255, Math.max(0, 195 + brushing + 45 * random() - wear))
      pixels[i] = pixels[i + 1] = pixels[i + 2] = tone
      pixels[i + 3] = 255
    }
  }
  const map = new THREE.DataTexture(pixels, size, size)
  map.colorSpace = THREE.SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return new THREE.MeshPhongMaterial({
    map, bumpMap: map, bumpScale: 0.13, specularMap: map, specular: 0xa7b6cd,
    color: new THREE.Color(3.2, 2.55, 2.13), shininess: 61, emissive: 0x040409,
  })
}

// Amber glass falls away from the hot filament into a darker brass bezel.
// The rings are concentric on the lamp axis rather than camera-facing.
function fresnelLens() {
  const geometry = new THREE.SphereGeometry(1, 48, 28)
  const points = geometry.getAttribute('position'), colors: number[] = []
  for (let i = 0; i < points.count; i++) {
    const radius = Math.hypot(points.getY(i), points.getZ(i))
    const core = Math.exp(-4.1 * radius ** 2)
    const ring = (1 + Math.cos(22 * radius)) * 0.5
    colors.push(0.51 + 1.4 * core + 0.23 * ring, 0.12 + 1.16 * core + 0.19 * ring, 0.02 + 0.94 * core + 0.085 * ring)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}

export function buildTrain(parent: THREE.Group, seed = 1225) {
  const metal = enamel(seed)
  const scans = surface('iron')
  const cars = CAR_OFFSETS.map((offset, index) => {
    const group = new THREE.Group()
    group.name = index === 0 ? 'Locomotive' : index === 1 ? 'Tender' : `Coach ${index - 1}`
    const b = new Batch()
    const trucks = bogies(b, index)
    const plate = scans && index < 2 ? new Platework() : undefined
    if (index === 0) locomotive(b, plate)
    else if (index === 1) tender(b, plate)
    else coach(b, index)
    if (plate && scans) plate.finish(group, plateMaterial(scans, index === 1))
    const face = faces[Math.min(index, 2)]
    for (const end of sides) {
      const other = index - end
      if (other < 0 || other >= CAR_OFFSETS.length) continue
      const gap = Math.abs(CAR_OFFSETS[other] - offset) - face - faces[Math.min(other, 2)]
      buffers(b, end, face, gap)
    }
    const updateTrucks = b.finish(group, metal, index === 0 ? 32 : 12)
    parent.add(group)
    return { group, offset, pin: face - pivotInset, trucks, updateTrucks }
  })
  // A single telescoping drawbar runs between the two actual frame sockets.
  // Two rigid half-couplers would interpenetrate on the inside of a bend.
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.16, 0.18), new THREE.MeshLambertMaterial({ color: graphite }), cars.length - 1)
  bars.name = 'Drawbars'
  bars.frustumCulled = false
  parent.add(bars)
  const front = new THREE.Vector3(), back = new THREE.Vector3(), bar = new THREE.Object3D()
  const engine = cars[0].group
  const animateGear = runningGear(engine, metal)
  const glass = fresnelLens()
  const lens = new THREE.MeshBasicMaterial({ vertexColors: true })
  for (const { x, y, z, r } of lamps) {
    const light = new THREE.Mesh(glass, lens)
    light.scale.set(0.33 * r, r, r)
    light.position.set(x + 0.12, y, z)
    engine.add(light)
  }
  return { engine, update(t: number) {
    const d = locomotiveDistance(t)
    for (const [i, { group, offset, pin, trucks, updateTrucks }] of cars.entries()) {
      const { position, forward } = sampleTrack(d - offset)
      group.position.copy(position)
      group.rotation.y = -Math.atan2(forward.z, forward.x)
      for (const { center, pivot } of trucks) {
        const { position: p, forward: f } = sampleTrack(d - offset + center)
        const dx = p.x - position.x, dz = p.z - position.z
        const cos = f.dot(forward), sin = forward.x * f.z - forward.z * f.x
        pivot.makeRotationY(-Math.atan2(sin, cos))
        pivot.setPosition(dx * forward.x + dz * forward.z - center * cos, 0,
          dz * forward.x - dx * forward.z - center * sin)
      }
      updateTrucks()
      if (i > 0) {
        front.copy(position).addScaledVector(forward, pin)
        bar.position.copy(front).lerp(back, 0.5)
        bar.position.y += 0.98
        bar.rotation.y = -Math.atan2(back.z - front.z, back.x - front.x)
        bar.scale.x = front.distanceTo(back)
        bar.updateMatrix()
        bars.setMatrixAt(i - 1, bar.matrix)
      }
      back.copy(position).addScaledVector(forward, -pin)
    }
    bars.instanceMatrix.needsUpdate = true
    animateGear(d)
  } }
}
