import type { Context, Part } from '../core/types'
import type { createDirector } from '../director'
import { createSound } from './sound'
import './player.css'

const icon = (paths: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
const play = icon('<path d="M7 4 20 12 7 20Z" fill="currentColor"/>')
const pause = icon('<path d="M8 5v14m8-14v14" stroke-width="4"/>')
const train = icon('<rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 11h14M12 3v8M8 18l-3 3m11-3 3 3M9 14.5h.1m5.9 0h.1"/>')
const tour = icon('<path d="M3 19 11 5l8 14zM8 11l3 2 3-2m1 1 2-4 5 11h-3"/>')
const speaker = '<path d="M3 9h4l5-4v14l-5-4H3z"/>'
const mute = icon(speaker + '<path d="m17 10 4 4m0-4-4 4"/>')
const sound = icon(speaker + '<path d="M16 9q3 3 0 6m3-9q6 6 0 12"/>')
const expand = icon('<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>')
const shrink = icon('<path d="M9 4v5H4m11-5v5h5m0 6h-5v5M4 15h5v5"/>')
const tourTime = 90, railTime = 360
const timecode = (n: number) => `${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2, '0')}`

export function createPlayer(ctx: Context, director: ReturnType<typeof createDirector>): Part {
  const { clock } = ctx
  const audio = createSound(ctx)
  const events = new AbortController()
  const { signal } = events
  const hud = document.createElement('div')
  hud.id = 'ride'
  hud.innerHTML = `
    <div class="signature">
      <svg aria-hidden="true" viewBox="-24 -24 48 48" width="38" height="38" fill="#f5d49a">
        <circle r="14" fill="none" stroke="currentColor" stroke-width="0.75"/>
        <path d="M0-24 3-5 12-12 5-3 21 0 5 3 12 12 3 5 0 22-3 5-12 12-5 3-21 0-5-3-12-12-3-5Z"/>
        <circle r="2.7" fill="#624426"/>
      </svg>Northstar
    </div>
    <div class="ride-controls" role="group" aria-label="Ride controls">
      <input type="range" min="0" max="89.99" step="0.01" value="0" aria-label="Ride position">
      <div class="ride-row">
        <button id="ride-play"></button><span class="ride-time"></span>
        <div class="ride-modes">
          <button id="ride-tour" title="Town tour (1)" aria-label="Town tour">${tour}<span>Town tour</span></button>
          <button id="ride-train" title="Follow train (2)" aria-label="Follow train">${train}<span>Follow train</span></button>
        </div>
        <button id="ride-audio"></button><button id="ride-full"></button>
      </div>
      <span role="status"></span>
    </div>`
  document.body.append(hud)
  const button = (id:string) => hud.querySelector<HTMLButtonElement>('#ride-'+id)!
  const seek = hud.querySelector('input')!
  const readout = hud.querySelector<HTMLElement>('.ride-time')!
  const status = hud.querySelector<HTMLElement>('[role=status]')!
  let idle = 0, scrubbing = false, wasPaused = false, lastTime = -1
  let duration = tourTime, previousTourTime = clock.time%tourTime
  let hidden = new URLSearchParams(location.search).get('hud') === '0'
  const show = () => {
    clearTimeout(idle)
    hud.classList.toggle('idle', hidden)
    if (!clock.paused && !scrubbing) idle = window.setTimeout(() => hud.classList.add('idle'), 4200)
  }
  const label = (id:string, svg:string, name:string, key:string) => {
    const b = button(id)
    b.innerHTML = svg
    b.setAttribute('aria-label', name)
    b.title = `${name} (${key})`
  }
  const refresh = () => {
    duration = director.mode==='train' ? railTime : tourTime
    seek.max = String(duration-.01)
    lastTime = -1
    label('play',clock.paused ? play : pause,clock.paused ? 'Play' : 'Pause','Space')
    label('audio',audio.enabled ? sound : mute,audio.enabled ? 'Mute' : 'Enable sound','M')
    label('full',document.fullscreenElement ? shrink : expand,document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen','F')
    for (const mode of ['train','tour'] as const) button(mode).setAttribute('aria-pressed', String(director.mode===mode))
    show()
  }
  const toggle = () => { clock.paused = !clock.paused; refresh() }
  button('play').onclick = toggle
  for (const mode of ['train','tour'] as const) button(mode).onclick = () => {
    if (mode === director.mode) return
    if (mode === 'train') {
      previousTourTime = clock.time % tourTime
      clock.seek(previousTourTime>=54 ? previousTourTime+270 : previousTourTime)
    } else clock.seek(previousTourTime)
    director.go(mode)
    refresh()
  }
  button('audio').onclick = async () => {
    try {await audio.toggle(); refresh()} catch {status.textContent='Sound unavailable'}
  }
  button('full').hidden = !document.fullscreenEnabled
  button('full').onclick = async () => {
    try {
      if(document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { status.textContent='Fullscreen unavailable' }
  }
  document.addEventListener('fullscreenchange',refresh,{signal})
  seek.onpointerdown = () => { wasPaused = clock.paused; scrubbing = true; clock.paused = true; show() }
  seek.oninput = () => {clock.seek(seek.valueAsNumber);show()}
  const release = () => {
    if (!scrubbing) return
    scrubbing = false
    clock.paused = wasPaused
    refresh()
  }
  for(const e of ['pointerup','pointercancel','blur']) window.addEventListener(e,release,{signal})
  for(const e of ['pointermove','pointerdown']) window.addEventListener(e,show,{signal})
  hud.addEventListener('focusin', () => { hidden = false; show() }, {signal})
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || scrubbing) return
    const key = e.key.toLowerCase()
    if (key === ' ' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
    if (key === ' ') toggle()
    else if (key === 'm') button('audio').click()
    else if (key === 'f' && !button('full').hidden) button('full').click()
    else if (key === '1') button('tour').click()
    else if (key === '2') button('train').click()
    else if (key === 'h') { hidden = !hidden; if (document.activeElement instanceof HTMLElement) document.activeElement.blur() }
    else if (key === 'arrowleft' || key === 'arrowright') clock.seek((clock.time + (key==='arrowleft' ? -5 : 5) + 360)%360)
    else if (key === 'r') clock.seek(0)
    else return
    show()
    e.preventDefault()
  },{signal})
  const params = new URLSearchParams(location.search)
  if(params.get('view')==='train') director.go('train')
  if(matchMedia('(prefers-reduced-motion: reduce)').matches && !params.has('paused')) clock.paused = true
  refresh()
  return {
    update(t) {
      const pos = t%duration
      if (!scrubbing) seek.value = String(pos)
      seek.style.setProperty('--elapsed', `${100*pos/duration}%`)
      if (Math.floor(pos)!==lastTime) {
        lastTime = Math.floor(pos)
        readout.textContent = `${timecode(pos)} / ${timecode(duration)}`
        seek.setAttribute('aria-valuetext',readout.textContent)
      }
      audio.update(t, director.mode==='train' ? t : pos<54 ? pos : pos+270)
    },
    dispose() {events.abort();clearTimeout(idle);hud.remove();audio.dispose()},
  }
}
