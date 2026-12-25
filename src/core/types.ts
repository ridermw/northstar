import type * as THREE from 'three'

export type Context = {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  seed: number
  clock: { time: number; paused: boolean; seek: (seconds: number) => void }
}

export type Part = {
  update?: (t: number, dt: number) => void
  dispose?: () => void
}
