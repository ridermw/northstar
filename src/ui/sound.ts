import type { Context } from '../core/types'
import { trainPose } from '../railway'

// Schedule short notes from scene time so that seeking never queues missed beats.
export function createSound({camera, clock}: Context) {
  let ac:AudioContext | undefined, mix:GainNode, wind:GainNode
  let enabled = false, beat=-1, puff=-1, whistle=-1
  const melody=[76,79,83,0,81,79,76,0,74,78,81,86,83,0,79,0,
    72,76,79,0,83,81,79,76,74,0,71,74,76,0,0,0]

  function note(hz:number, gain:number, length:number, attack=.014, bend=1) {
    const ctx=ac!, at=ctx.currentTime
    const osc=ctx.createOscillator(), env=ctx.createGain()
    osc.frequency.setValueAtTime(hz,at)
    osc.frequency.linearRampToValueAtTime(hz*bend,at+length*.75)
    env.gain.setValueAtTime(0,at)
    env.gain.linearRampToValueAtTime(gain,at+attack)
    env.gain.exponentialRampToValueAtTime(.00001,at+length)
    osc.connect(env).connect(mix);osc.start(at);osc.stop(at+length)
  }
  async function toggle() {
    if (!ac) {
      ac=new AudioContext()
      mix=ac.createGain();mix.gain.value=0;mix.connect(ac.destination)
      const buffer=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate)
      const data=buffer.getChannelData(0)
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1
      const filter=ac.createBiquadFilter()
      filter.type='lowpass';filter.frequency.value=690
      wind=ac.createGain();wind.gain.value=0
      const noise=ac.createBufferSource()
      noise.buffer=buffer;noise.loop=true
      noise.connect(filter).connect(wind).connect(mix);noise.start()
    }
    await ac.resume()
    enabled=!enabled
    if (!enabled) mix.gain.setTargetAtTime(0,ac.currentTime,.035)
    beat=-1
  }
  return {
    toggle,
    get enabled(){return enabled},
    update(t:number, railTime:number) {
      if(!ac || !enabled) return
      const now=ac.currentTime
      mix.gain.setTargetAtTime(clock.paused || document.hidden ? 0 : .57,now,.04)
      if(clock.paused || document.hidden) return
      const near=1/(1+camera.position.distanceTo(trainPose(railTime).position)/58)
      const step=Math.floor(t/.625)
      if(step!==beat) {
        beat=step
        const pitch=melody[beat%melody.length]
        if(pitch) {
          const hz=440*2**((pitch-69)/12)
          note(hz,.086,2.6);note(hz*2.01,.022,.68);note(hz*3.02,.009,.32)
        }
        if(beat%4===0) {
          const bass=[164.81,130.81,146.83,196,130.81,110,123.47,164.81][(beat/4)%8]
          note(bass,.072,4.5,.32);note(bass*1.5,.034,3.2,.35)
        }
      }
      const chug=Math.floor(t*4)
      if(puff!==chug) {
        puff=chug
        wind.gain.setTargetAtTime(.11+.48*near,now,.01)
        wind.gain.setTargetAtTime(.065+.02*Math.sin(t),now+.035,.069)
        note(95,.08*near,.17,.01,.48)
      }
      if(Math.floor(t)%30===3 && whistle!==Math.floor(t)) {
        whistle=Math.floor(t)
        for(const hz of [391,467,589]) note(hz,.084*near,2.8,.58,.977)
      }
    },
    dispose(){void ac?.close()},
  }
}
