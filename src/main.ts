import { NoToneMapping, SRGBColorSpace, WebGLRenderer } from 'three'
import { DPR_CAP } from './core/config'
import { createContext, resize, run } from './core/engine'
import type { Context } from './core/types'
import { loadSurfaces } from './materials'
import { loadProps } from './props'
import { createWorld } from './world'

declare global {
  interface Window {
    northstar?: Context
  }
}

const errorMessage = document.querySelector<HTMLElement>('#load-error')!
errorMessage.hidden = true

function report(error: unknown) {
  console.error(error)
  errorMessage.textContent = `Northstar could not run. ${error instanceof Error ? error.message : String(error)}`
  errorMessage.hidden = false
}

function start() {
  const params = new URLSearchParams(location.search)
  const cap = params.get('quality') === 'low' ? DPR_CAP.low : DPR_CAP.high
  const renderer = new WebGLRenderer({ antialias: true })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NoToneMapping
  renderer.setClearColor(0x101c33)
  renderer.domElement.id = 'world'
  document.body.prepend(renderer.domElement)

  const ctx = createContext(renderer, params)
  const low = params.get('quality') === 'low'
  const surfaces = loadSurfaces(low)
  const props = loadProps(low)
  let disposed = false
  function fit() {
    resize(ctx, innerWidth, innerHeight, Math.min(devicePixelRatio, cap))
  }

  let stop: (() => void) | undefined
  function dispose() {
    if (disposed) return
    disposed = true
    window.removeEventListener('resize', fit)
    renderer.domElement.removeEventListener('webglcontextrestored', fit)
    if (window.northstar === ctx) delete window.northstar
    try {
      stop?.()
    } catch (error) {
      console.error(error)
    } finally {
      surfaces.dispose()
      props.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }

  function fail(error: unknown) {
    dispose()
    report(error)
  }

  Promise.all([surfaces.ready, props.ready]).then(() => {
    if (disposed) return
    fit()
    window.addEventListener('resize', fit)
    renderer.domElement.addEventListener('webglcontextrestored', fit)
    stop = run(ctx, createWorld(ctx, props.models), fail, params)
    window.northstar = ctx
  }).catch(fail)

  return dispose
}

try {
  const dispose = start()
  if (import.meta.hot) {
    import.meta.hot.accept()
    import.meta.hot.dispose(dispose)
  }
} catch (error) {
  report(error)
}
