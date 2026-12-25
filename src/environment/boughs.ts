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
  const mid = spray/2
  twig(mid,2,0,500,25)
  for (let i=0; i<30; i++) {
    const t = i/30, sign = i%2 ? 1 : -1
    const reach = (172-128*t)*(.62+.45*rnd())
    twig(mid,8+410*t+9*rnd(),sign*reach*.86,reach*(.38+.42*rnd()),21-7*t)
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

/** One unit tall, rooted at the origin. Boughs sag further towards the ground. */
export function snowySpruce(rnd: Random) {
  const xyz: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = []
  const needle = new THREE.Color(0x1b2b31), bark = new THREE.Color(0x2b2a2e)
  const shade = new THREE.Color(0x26354c), snow = new THREE.Color(0xb4c2d8), color = new THREE.Color()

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
    const long = 12, across = 8, start = xyz.length/3
    const p1 = tau*rnd(), p2 = tau*rnd(), p3 = tau*rnd(), u0 = .8+.08*rnd(), v0 = .55*rnd()
    for (let j=0; j<=long; j++) {
      const t = j/long, spine = at(from+(to-from)*t)
      const taper = Math.sin(Math.PI*Math.min(1,.09+.87*t)**.8)**.55
      const swell = 1+.2*Math.sin(t*9+p1)+.12*Math.sin(t*17+p2)
      for (let k=0; k<=across; k++) {
        const q = k/across*2-1, rim = Math.abs(q)
        const scallop = 1+(.26*Math.sin(t*13+(q<0 ? p2 : p3))+.42*(rnd()-.5))*rim
        const w = q*wide*taper*scallop
        const dome = Math.sqrt(Math.max(0,1-q*q))
        const lump = .82+.2*Math.sin(t*11+q*3+p3)+.24*(rnd()-.5)
        const y = spine[1]+high*taper*swell*dome*lump-wide*taper*(.62*rim**1.7)*(1+.3*Math.sin(t*8+p2+q))
        color.copy(shade).lerp(snow,Math.min(1,.12+.88*dome*(.8+.2*swell)))
        vertex([spine[0]-s*w,y,spine[2]+c*w],color,light,u0+.035*q,v0+.38*t)
        if (!j || !k) continue
        const n = start+j*(across+1)+k
        indices.push(n-across-2,n-across-1,n,n-across-2,n,n-1)
      }
    }
  }

  // A spray bends twice under its own load and folds down on both sides.
  function frond(root: Vec, angle: number, length: number, width: number, drop: number, light: number) {
    const c = Math.cos(angle), s = Math.sin(angle), roll = (rnd()-.5)*.7
    for (let j=0; j<=3; j++) {
      const t = j/3, r = length*t, y = root[1]-drop*(.45*t+.55*t*t)
      for (let k=-1; k<=1; k++) {
        const across = k*width
        const v = vertex([root[0]+c*r-s*across,y-width*(k*k*.55+k*roll),root[2]+s*r+c*across],
          needle,light*(.72+.45*t),(k+1)*.5*(spray-2)/side,t*.985)
        if (j && k>-1) indices.push(v-4,v-3,v,v-4,v,v-1)
      }
    }
  }

  for (let i=0; i<=7; i++) {
    const a = tau*i/7, x = Math.cos(a), z = Math.sin(a)
    const base = vertex([x*.013,-.12,z*.013],bark,.8,.9,.1)
    vertex([x*.001,.985,z*.001],bark,.7,.9,.9)
    if (i<7) indices.push(base,base+1,base+2,base+2,base+1,base+3)
  }

  const boughs = 74
  for (let i=0; i<boughs; i++) {
    // Crowd the crown, but leave dark windows between the lower whorls.
    const t = (i+.7*rnd())/boughs
    const height = .09+.88*t**.86
    const angle = i*2.399+.7*(rnd()-.5)
    const c = Math.cos(angle), s = Math.sin(angle)
    const length = (.014+.2*(1-t)**.8)*(.55+.62*rnd())
    const sag = length*(.42+.42*rnd())*(1.1-.5*t)
    const light = .6+.4*rnd()
    const at = (u: number): Vec => [c*length*u,height-sag*(.3*u+.7*u*u),s*length*u]
    frond(at(.02),angle,length*1.1,length*.4,sag*1.12,light)
    // Side sprays hang past the snow, so every rim ends in broken needles.
    const twigs = t>.88 ? 4 : 11
    for (let j=0; j<twigs; j++) {
      const u = .1+.8*(j+.6*rnd())/twigs, sign = j%2 ? 1 : -1
      const reach = length*(.62-.3*u)*(.75+.5*rnd())
      const root = at(u)
      root[1] -= length*.035
      frond(root,angle+sign*(.6+.6*rnd()),reach,reach*.34,reach*(.6+.6*rnd()),light*(.6+.35*rnd()))
    }
    if (rnd()<.1) continue
    // The load cracks across the limb into two or three pads. Dark needles show
    // in each break, and the outermost twigs stay bare.
    const pads = t>.8 ? 1 : 2+Math.floor(rnd()*1.7)
    let from = .1+.1*rnd()
    const last = .84+.1*rnd()
    for (let j=0; j<pads; j++) {
      const to = j===pads-1 ? last : from+(last-from)/(pads-j)*(.8+.35*rnd())
      const taper = .72+.38*Math.sin(Math.PI*(from+to)/2)
      const wide = length*(.13+.1*rnd())*taper, high = length*(.075+.065*rnd())*taper
      mantle(at,angle+.16*(rnd()-.5),from,to,wide,high,light)
      from = to+.015+.05*rnd()
    }
    // Smaller loads ride the side sprays and give the bough a ragged outline.
    if (t<.8) for (const sign of [-1,1]) {
      if (rnd()<.25) continue
      const root = at(.3+.3*rnd()), turn = angle+sign*(.65+.4*rnd())
      const reach = length*(.36+.16*rnd()), drop = reach*(.55+.4*rnd())
      const side = (u: number): Vec => [root[0]+Math.cos(turn)*reach*u,root[1]-drop*(.35*u+.65*u*u),root[2]+Math.sin(turn)*reach*u]
      mantle(side,turn,.25,.95,reach*(.17+.08*rnd()),reach*(.13+.08*rnd()),light*.93)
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
