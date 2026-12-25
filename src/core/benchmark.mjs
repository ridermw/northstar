// Default: bundled headless shell with software fallback. Inspect `gpu` to confirm the renderer.
// CHANNEL=chrome VERIFY=1 node src/core/benchmark.mjs 'view=train&t=174' 900 1920 1080
// URL=http://127.0.0.1:4192/ CHANNEL=chrome node src/core/benchmark.mjs 'quality=low&t=89' 120
// Add adaptive=0 to the query to compare without culling. VERIFY checks pixels after timing stops.
import { chromium } from 'playwright'

// The town camera repeats four times per engine loop. Accumulate per frame so
// crossing either seam (or several laps in one recording) never loses a lap.
export function storyProgress(start, rows, view) {
  const period = view === 'train' ? 360 : 90
  const storyStart = start % period
  let last = storyStart, advanced = 0
  for (const { time } of rows) {
    const next = time % period
    advanced += next - last + (next < last ? period : 0)
    last = next
  }
  return { period, storyStart, storyEnd: last, advanced }
}

async function main() {
  const [query = '', count = '24', width = '960', height = '540'] = process.argv.slice(2)
  if (!Number.isSafeInteger(Number(count)) || Number(count) < 1) throw new Error('Expected a positive frame count')
  const channel = process.env.CHANNEL
  const options = channel ? { channel } : { args: ['--enable-unsafe-swiftshader'] }
  const browser = await chromium.launch({ headless: true, ...options })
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
      let previous = await tick()
      const start = clock.time
      clock.paused = false
      for (let i = 0; i < n; i++) {
        const now = await tick()
        if (window.northstar?.renderer !== renderer) throw new Error('Scene reloaded during benchmark')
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
      return { browser: navigator.userAgent, gpu, start, end: clock.time, wall, frames: n,
        fps: n / wall, median: percentile(.5), p95: percentile(.95), max: times.at(-1),
        paused: [domElement.width, domElement.height], pausedTriangles: info.render.triangles, samePixels, rows }
    }, [Number(count), process.env.VERIFY === '1'])
    const progress = storyProgress(report.start, report.rows, new URLSearchParams(query).get('view'))
    if (report.samePixels === false) process.exitCode = 1
    console.log(JSON.stringify({ query, viewport, channel: channel || 'default', ...progress, ...report }, null, 2))
  } finally {
    await browser.close()
  }
}

if (process.argv[1] === import.meta.filename) await main()
