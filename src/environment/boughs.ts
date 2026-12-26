import * as THREE from 'three'

// Original procedural spruce for the few trees that frame the ridge camera.
// Heavy snow is modelled as cracked, draped pads on each bough; needles are alpha-cut sprays.
type Random = () => number
type Vec = [number, number, number]

const tau = Math.PI*2
const side = 512
const spray = 384 // Atlas columns to the right of this hold wind-packed snow.

export function boughAtlas(rnd: Random) {
  const data = new Uint8Array(side*side*4)
  // Mipmaps average hidden texels too. Start from needle grey, not black.
  for (let i=0; i<data.length; i+=4) data[i] = data[i+1] = data[i+2] = 92
  function stroke(x: number, y: number, dx: number, dy: number, width: number, tone: number) {
    const n = Math.max(1,Math.ceil(Math.hypot(dx,dy)))
    for (let i=0; i<=n; i++) {
      const t = i/n, r = width*(1-.7*t)
      const u = x+dx*t, v = y+dy*t
      for (let b=Math.round(v-r); b<=v+r; b++) for (let a=Math.round(u-r); a<=u+r; a++) {
        if (a<1 || a>=spray-1 || b<1 || b>=side-1) continue
        const k = 4*(b*side+a)
        data[k] = data[k+1] = data[k+2] = Math.min(255,tone+44*t)
        data[k+3] = 255
      }
    }
  }
  function twig(x: number, y: number, dx: number, dy: number, needle: number) {
    const length = Math.hypot(dx,dy), ux = dx/length, uy = dy/length
    const tone = 62+58*rnd()
    stroke(x,y,dx,dy,2.3,tone*.7)
    for (let d=0; d<length; d+=2.6) {
      const reach = needle*(.6+.6*rnd())*(1-.5*d/length)
      for (const sign of [-1,1]) {
        const lean = .5+.5*rnd()
        stroke(x+ux*d,y+uy*d,(ux*lean-sign*uy*.8)*reach,(uy*lean+sign*ux*.8)*reach,1.35,tone+55*rnd())
      }
    }
  }
  // Loose snow lies in short runs along each twig. Bare needles stay near black
  // beside it, so a dusted spray reads as snow caught on needles.
  function dusting(x: number, y: number, dx: number, dy: number) {
    const length = Math.hypot(dx,dy)
    for (let d=length*.12; d<length*.96; d+=9+24*rnd()) {
      const run = 4+9*rnd(), t = d/length, lift = 5*(rnd()-.5)
      stroke(x+dx*t+lift*dy/length,y+dy*t-lift*dx/length,dx/length*run,dy/length*run,2.2+2*rnd(),211)
    }
  }
  const mid = spray/2
  twig(mid,2,0,500,25)
  for (let i=0; i<30; i++) {
    const t = i/30, sign = i%2 ? 1 : -1
    const reach = (172-128*t)*(.62+.45*rnd())
    const y = 8+410*t+9*rnd(), rise = reach*(.38+.42*rnd())
    twig(mid,y,sign*reach*.86,rise,21-7*t)
    dusting(mid,y,sign*reach*.86,rise)
  }
  for (let y=0; y<side; y++) for (let x=spray; x<side; x++) {
    const k = 4*(y*side+x)
    const v = 196+26*Math.sin(x*.21+3*Math.sin(y*.05))*Math.sin(y*.17)+15*Math.sin(x*.53+y*.11)*Math.sin(y*.47-x*.2)+34*(rnd()-.5)
    data[k] = data[k+1] = data[k+2] = v
    data[k+3] = 255
  }
  const map = new THREE.DataTexture(data,side,side)
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

/** `coarse` halves the boughs and flattens their loads for trees a few pixels wide.
 * One unit tall, rooted at the origin. Boughs sag further towards the ground. */
export function snowySpruce(rnd: Random, fine = true, snapped = 1, coarse = false, heavy = false) {
  const xyz: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = []
  const needle = new THREE.Color(0x1b2b31), bark = new THREE.Color(0x2b2a2e)
  const shade = new THREE.Color(0x26354c), snow = new THREE.Color(fine ? 0xdbe5f3 : 0xb4c2d8), color = new THREE.Color()

  function vertex(p: Vec, tint: THREE.Color, light: number, u: number, v: number) {
    xyz.push(...p)
    colors.push(tint.r*light,tint.g*light,tint.b*light)
    uv.push(u,v)
    return xyz.length/3-1
  }

  // One pad of a bough's load: domed over the rib, scalloped at the rim and
  // curled underneath. Unequal swells keep it from reading as separate stones.
  function mantle(at: (u: number) => Vec, angle: number, from: number, to: number, wide: number, high: number, light: number) {
    const c = Math.cos(angle), s = Math.sin(angle)
    const long = coarse ? 3 : fine ? 6 : 5, across = coarse ? 2 : 4, start = xyz.length/3
    // Jitter from a fixed phase keeps the same boughs at both levels of detail.
    const jitter = rnd()*97
    // Hold the stream position so the approved branch layout stays put.
    for (let i=0; i<233; i++) rnd()
    const rough = (j: number, k: number) => { const n = Math.sin(jitter+j*12.99+k*78.23)*43758.5; return n-Math.floor(n)-.5 }
    const p1 = tau*rnd(), p2 = tau*rnd(), p3 = tau*rnd(), u0 = .8+.08*rnd(), v0 = .55*rnd()
    for (let j=0; j<=long; j++) {
      const t = j/long, spine = at(from+(to-from)*t)
      const taper = Math.sin(Math.PI*Math.min(1,.09+.87*t)**.8)**(fine ? .36 : .55)
      const swell = 1+.2*Math.sin(t*9+p1)+.12*Math.sin(t*17+p2)
      for (let k=0; k<=across; k++) {
        const q = k/across*2-1, rim = Math.abs(q)
        const scallop = 1+(.26*Math.sin(t*13+(q<0 ? p2 : p3))+(fine ? .27 : .42)*rough(j,k))*rim
        // Clumps slump unevenly, so the load is never symmetric about its twig.
        const slump = fine ? .16*wide*Math.sin(t*7+p2)+.07*wide*Math.sin(t*19+p1) : 0
        const w = q*wide*taper*scallop+slump*taper
        const dome = Math.sqrt(Math.max(0,1-q*q))
        const lump = .82+.2*Math.sin(t*11+q*3+p3)+.24*rough(k+31,j)
        const y = spine[1]+high*taper*swell*dome*lump-wide*taper*(.62*rim**1.7)*(1+.3*Math.sin(t*8+p2+q))
        // Near the lip the crust thins out and the needles beneath tint it.
        const cover = Math.min(1,(fine ? .24 : .12)+.88*dome*(.8+.2*swell))
        color.copy(shade).lerp(snow,fine ? cover*(.97+.2*rough(j+7,k+3)) : cover)
        if (fine && rim>.8) color.lerp(needle,1.6*(rim-.8))
        vertex([spine[0]-s*w,y,spine[2]+c*w],color,light,u0+.035*q,v0+.38*t)
        if (!j || !k) continue
        const n = start+j*(across+1)+k
        indices.push(n-across-2,n-across-1,n,n-across-2,n,n-1)
      }
    }
  }

  // A deep cap over most of a near bough: one rounded crest, a few broad swells
  // and a lip that sags between the twigs. Smooth normals keep it soft.
  function cap(at: (u: number) => Vec, angle: number, from: number, to: number, wide: number, high: number, light: number, phase: number) {
    const c = Math.cos(angle), s = Math.sin(angle), long = 8, across = 6
    const start = xyz.length/3, p1 = phase*tau, p2 = phase*17.3, p3 = phase*41.7
    for (let j=0; j<=long; j++) {
      const t = j/long, spine = at(from+(to-from)*t)
      const taper = Math.sqrt(Math.max(.012,1-Math.abs(2*t-1)**2.6))
      const swell = 1+.17*Math.sin(t*7.5+p1)+.1*Math.sin(t*14+p2)
      for (let k=0; k<=across; k++) {
        const q = k/across*2-1, rim = Math.abs(q), lobe = Math.sin(t*10+(q<0 ? p2 : p3))
        const w = wide*taper*(q*(1+.24*rim*lobe)+.13*Math.sin(t*6+p3))
        const crest = Math.sqrt(Math.max(0,1-rim**2.4))
        const y = spine[1]+taper*(high*swell*crest-wide*rim**2.2*(.62+.3*lobe))
        color.copy(shade).lerp(snow,Math.min(1,.3+.78*crest*(.85+.15*swell)))
        vertex([spine[0]-s*w,y,spine[2]+c*w],color,light,.82+.035*q+.05*phase,.1+.4*t+.4*phase)
        if (!j || !k) continue
        const n = start+j*(across+1)+k
        indices.push(n-across-2,n-across-1,n,n-across-2,n,n-1)
      }
    }
  }

  // A spray bends twice under its own load and folds down on both sides.
  // `dust` is the thin snow caught along the midrib, fading into bare needles.
  function frond(root: Vec, angle: number, length: number, width: number, drop: number, light: number, dust = 0, roll = (rnd()-.5)*.7) {
    const c = Math.cos(angle), s = Math.sin(angle)
    const steps = coarse ? 2 : 3
    for (let j=0; j<=steps; j++) {
      const t = j/steps, r = length*t, y = root[1]-drop*(.45*t+.55*t*t)
      for (let k=-1; k<=1; k++) {
        const across = k*width
        const v = vertex([root[0]+c*r-s*across,y-width*(k*k*.55+k*roll),root[2]+s*r+c*across],
          color.copy(needle).lerp(snow,dust*(k ? .7 : 1)*(1-.35*t)),light*(.72+.45*t),(k+1)*.5*(spray-2)/side,t*.985)
        if (j && k>-1) indices.push(v-4,v-3,v,v-4,v,v-1)
      }
    }
  }

  for (let i=0; i<=7; i++) {
    const a = tau*i/7, x = Math.cos(a), z = Math.sin(a)
    const base = vertex([x*.013,-.12,z*.013],bark,.8,.9,.1)
    // A snapped trunk ends in uneven splinters instead of a leader.
    const top = snapped<1 ? snapped*(1+.09*Math.sin(i%7*2.4)) : .985, thin = snapped<1 ? .006 : .001
    vertex([x*thin,top,z*thin],bark,.7,.9,.9)
    if (i<7) indices.push(base,base+1,base+2,base+2,base+1,base+3)
  }

  // The frame firs carry whole whorls of loaded limbs. Space between the whorls
  // stays open, so each layer reads against the dark needles behind it.
  function load(at: (u: number) => Vec, angle: number, from: number, to: number, wide: number, high: number, light: number, phase: number) {
    const c = Math.cos(angle), s = Math.sin(angle), long = fine ? 10 : 6, across = fine ? 8 : 4
    const start = xyz.length/3, p1 = phase*tau, p2 = phase*17.3, p3 = phase*41.7
    for (let j=0; j<=long; j++) {
      const t = j/long, spine = at(from+(to-from)*t)
      // Blunt at both ends, fullest two thirds of the way out.
      const taper = Math.sqrt(Math.max(.004,1-Math.abs(2*t-1)**2.8))*(.72+.36*Math.sin(Math.PI*t*.72))
      const swell = 1+.15*Math.sin(t*8+p1)+.08*Math.sin(t*15+p2)
      for (let k=0; k<=across; k++) {
        const q = k/across*2-1, rim = Math.abs(q), side = q<0 ? p2 : p3
        const finger = .5+.5*Math.sin(t*15+side)
        const w = wide*taper*(Math.sin(q*1.45)*(1+.16*rim*Math.sin(t*9+side))+.1*Math.sin(t*6+p3))
        const crest = Math.sqrt(Math.max(0,1-rim**2.2))
        // The rim curls under and hangs in soft lobes between the twigs.
        const y = spine[1]+taper*(high*swell*(crest+.12*Math.sin(t*11+q*3+p1)*crest)-wide*rim**2.6*(.42+.5*finger))
        color.copy(shade).lerp(snow,Math.min(1,.27+.86*crest*(.82+.18*swell)))
        vertex([spine[0]-s*w,y,spine[2]+c*w],color,light,.86+.05*q,.2+.3*t+.3*phase)
        if (!j || !k) continue
        const n = start+j*(across+1)+k
        indices.push(n-across-2,n-across-1,n,n-across-2,n,n-1)
      }
    }
  }
  if (heavy) for (let ring=0, i=0; ring<16; ring++) {
    const t = (ring+.25)/16, count = ring>12 ? 4 : 6
    for (let b=0; b<count; b++, i++) {
      const phase = Math.abs(Math.sin(i*12.9898+4)*43758.5)%1
      const angle = ring*.77+tau*(b+.34*(rnd()-.5))/count, c = Math.cos(angle), s = Math.sin(angle)
      const height = .07+.9*t**.9+.022*(rnd()-.5)
      const length = (.013+.2*(1-t)**.85)*(.78+.42*rnd()), sag = length*(.46+.3*rnd())
      const light = .88+.3*rnd()
      const at = (u: number): Vec => [c*length*u,height-sag*(.22*u+.78*u*u),s*length*u]
      frond(at(.02),angle,length*1.18,length*.44,sag*1.25,light*.8,.08)
      const twigs = ring>12 ? 4 : fine ? 12 : 8
      for (let j=0; j<twigs; j++) {
        const u = .16+.84*(j+.5*rnd())/twigs, sign = j%2 ? 1 : -1, root = at(u)
        root[1] -= length*.03
        const reach = length*(.56-.26*u)*(.8+.4*rnd())
        frond(root,angle+sign*(.5+.6*rnd())*(1.15-.6*u),reach*1.15,reach*.38,reach*(.75+.55*rnd()),light*(.6+.3*rnd()),j%3===0 ? .22 : .04)
      }
      if (phase<.12) continue
      const wide = length*(.19+.09*phase), high = length*(.15+.07*rnd())
      load(at,angle,.16,.84,wide,high,light,phase)
      if (t<.75) for (const sign of [-1,1]) {
        const root = at(.36+.16*phase), turn = angle+sign*(.62+.25*rnd()), reach = length*(.46+.12*rnd()), drop = reach*(.5+.3*rnd())
        load((u: number): Vec => [root[0]+Math.cos(turn)*reach*u,root[1]-drop*(.25*u+.75*u*u),root[2]+Math.sin(turn)*reach*u],
          turn,.22,.98,reach*.2,reach*.15,light*.96,(phase*7+sign*.3+1)%1)
      }
    }
  }

  const boughs = heavy ? 0 : coarse ? 40 : fine ? 58 : 74
  for (let i=0; i<boughs; i++) {
    // Crowd the crown, but leave dark windows between the lower whorls.
    const t = (i+.7*rnd())/boughs
    const height = .09+.88*t**.86
    if (height>snapped-.03) break
    const angle = i*2.399+.7*(rnd()-.5)
    const c = Math.cos(angle), s = Math.sin(angle)
    const length = (.014+.2*(1-t)**.8)*(.55+.62*rnd())
    const sag = length*(.42+.42*rnd())*(1.1-.5*t)
    const light = .6+.4*rnd()
    const at = (u: number): Vec => [c*length*u,height-sag*(.3*u+.7*u*u),s*length*u]
    frond(at(.02),angle,length*1.1,length*.4,sag*1.12,light,fine ? .12 : 0)
    if (fine) {
      // Three overlapping tiers fan out of the limb's end and droop past the snow.
      for (let j=0; j<5; j++) {
        const vary = Math.sin(i*12.99+j*78.23)*.5, tier = j%3
        const root = at(.62+.13*tier), reach = length*(.4-.06*tier+.08*vary)
        root[1] -= length*(.05+.03*tier)
        frond(root,angle+(j-2)*.36+.2*vary,reach,reach*.3,reach*(.62+.3*vary),light*(.8+.2*vary),.5-.13*tier,.3*vary)
      }
    }
    // Side sprays hang past the snow, so every rim ends in broken needles.
    const twigs = coarse ? 5 : t>.88 ? 4 : 11
    for (let j=0; j<twigs; j++) {
      const u = .1+.8*(j+.6*rnd())/twigs, sign = j%2 ? 1 : -1
      const reach = length*(.62-.3*u)*(.75+.5*rnd())
      const root = at(u)
      root[1] -= length*.035
      frond(root,angle+sign*(.6+.6*rnd()),reach,reach*.34,reach*(.6+.6*rnd()),light*(.6+.35*rnd()),fine && j%3 ? .3 : 0)
    }
    if (rnd()<.1) continue
    // The load cracks across the limb into two or three pads. Dark needles show
    // in each break, and the outermost twigs stay bare.
    if (fine) {
      // Most boughs carry a single load. On others it has split and part has slid.
      const phase = Math.abs(Math.sin(i*12.9898)*43758.5)%1, split = phase>.62 && t<.75
      const wide = length*(.165+.085*phase), high = length*(.15+.06*Math.sin(i*4.1))
      if (split) {
        cap(at,angle,.08,.46,wide,high,light,phase)
        cap(at,angle+.12,.54,.88,wide*.86,high*.85,light,1-phase)
      } else cap(at,angle,.1,.86,wide,high*1.1,light,phase)
      if (t<.72) for (const sign of [-1,1]) {
        const root = at(.34+.2*phase), turn = angle+sign*(.75+.25*phase), reach = length*.46, drop = reach*(.55+.3*phase)
        cap((u: number): Vec => [root[0]+Math.cos(turn)*reach*u,root[1]-drop*(.35*u+.65*u*u),root[2]+Math.sin(turn)*reach*u],
          turn,.3,1,reach*.21,reach*.17,light*.95,(phase*7+sign*.3+1)%1)
      }
      continue
    }
    const pads = t>.8 ? 1 : 2+Math.floor(rnd()*1.7)
    let from = .1+.1*rnd()
    const last = .84+.1*rnd()
    for (let j=0; j<pads; j++) {
      const to = j===pads-1 ? last : from+(last-from)/(pads-j)*(.8+.35*rnd())
      const taper = .72+.38*Math.sin(Math.PI*(from+to)/2)
      const wide = length*(.13+.1*rnd())*taper*(fine ? 1.32 : 1), high = length*(.075+.065*rnd())*taper*(fine ? 1.4 : 1)
      mantle(at,angle+.16*(rnd()-.5),from,to,wide,high,light)
      from = to+.015+.05*rnd()
    }
    // Smaller loads ride the side sprays and give the bough a ragged outline.
    if (t<.8) for (const sign of [-1,1]) {
      if (rnd()<.25) continue
      const root = at(.3+.3*rnd()), turn = angle+sign*(.65+.4*rnd())
      const reach = length*(.36+.16*rnd()), drop = reach*(.55+.4*rnd())
      const side = (u: number): Vec => [root[0]+Math.cos(turn)*reach*u,root[1]-drop*(.35*u+.65*u*u),root[2]+Math.sin(turn)*reach*u]
      mantle(side,turn,.25,.95,reach*(.17+.08*rnd())*(fine ? 1.3 : 1),reach*(.13+.08*rnd())*(fine ? 1.35 : 1),light*.93)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
