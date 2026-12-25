// Compare with and without adaptive=0, e.g. node src/core/benchmark.mjs 'view=train&t=174' 60
// VERIFY=1 checks the last moving frame against a full redraw after timing stops.
import { chromium } from 'playwright'

const [query = '', count = '24', width = '960', height = '540'] = process.argv.slice(2)
if (!Number.isSafeInteger(Number(count)) || Number(count) < 1) throw new Error('Expected a positive frame count')
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const viewport = { width: Number(width), height: Number(height) }
  const page = await browser.newPage({ viewport })
  page.on('pageerror', e => console.error(e))
  page.on('console', m => { if (['warning', 'error'].includes(m.type())) console.error(m.text()) })
  await page.goto(`${process.env.URL || 'http://127.0.0.1:5173/'}?hud=0&paused=1&${query}`)
  await page.waitForFunction(() => window.northstar?.renderer.info.render.frame > 0)
  const report = await page.evaluate(async ([n, verify]) => {
    const { clock, renderer } = window.northstar
    const { domElement, info } = renderer
    const gl = renderer.getContext()
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const gpu = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    const rows = []
    const tick = () => new Promise(resolve => requestAnimationFrame(resolve))
    await tick()
    clock.paused = false
    let previous = await tick()
    const start = clock.time
    let advanced = 0, lastTime = start
    for (let i = 0; i < n; i++) {
      const now = await tick()
      if (window.northstar?.renderer !== renderer) throw new Error('Scene reloaded during benchmark')
      advanced += clock.time - lastTime + (clock.time < lastTime ? 360 : 0)
      lastTime = clock.time
      rows.push({ ms: now - previous, time: clock.time, width: domElement.width, height: domElement.height,
        calls: info.render.calls, triangles: info.render.triangles, ...info.memory })
      previous = now
    }
    const moving = verify && domElement.toDataURL()
    clock.paused = true
    if (verify) window.dispatchEvent(new Event('resize'))
    await tick()
    if (window.northstar?.renderer !== renderer || gl.isContextLost()) throw new Error('Lost benchmark context')
    const samePixels = verify ? moving === domElement.toDataURL() : undefined
    const times = rows.map(row => row.ms).sort((a, b) => a - b)
    const wall = times.reduce((sum, ms) => sum + ms, 0) / 1000
    const percentile = p => times[Math.ceil(p * times.length) - 1]
    return { browser: navigator.userAgent, gpu, start, wall, advanced,
      fps: n / wall, median: percentile(.5), p95: percentile(.95),
      paused: [domElement.width, domElement.height], pausedTriangles: info.render.triangles, samePixels, rows }
  }, [Number(count), process.env.VERIFY === '1'])
  if (report.samePixels === false) process.exitCode = 1
  console.log(JSON.stringify({ query, viewport, ...report }, null, 2))
} finally {
  await browser.close()
}
