// The camera passes between two spurs. From the west the far lip lines up
// with the bend in the railway, then slips below it as the camera moves east.
export function cornice(x:number,z:number) {
  const u=x-93, v=z-370
  if(Math.abs(u)>27 || Math.abs(v)>26)return -12
  const fold=.39*Math.sin(.79*u+.54*v)+.24*Math.cos(1.45*v-.43*u)+.16*Math.sin(1.71*u+.67*v)
  const notch=.74*Math.sin(.47*u-.24*v)+.51*Math.sin(.21*u+.3*v)+fold
  const r=Math.hypot(u+.28*v,v*.92)+notch
  const bank=58.9-.14*u+.55*v+.65*fold
  const drop=Math.max(0,r-3.45)
  const ledges=(.85+.69*Math.cos(1.21*r+fold))*Math.min(1,drop*.61)
  const apron=bank-.043*(u*u+.45*v*v)-drop*(2.95+.039*drop)+ledges
  return Math.max(-12,apron)
}

// Root the small windward trees below the drifts. Reserve the sightline to
// the lower edge of the engine as it passes the crest two seconds in.
export const windwardFirs = [
  [89,370,64.95],[91.5,370.6,64.88],[94,370,64.61],[96.1,370.1,64.02],
  [91.8,367.4,62.54],[94.4,365.3,61.15],[97.4,369,62.85],[88.7,367,62.18],
  [87.6,371,63.25],[99,370.3,60.2],[92.55,364.1,59.98],[99.8,367,54.3],
  [92.3,373,65.86],[95.3,374.5,65.9],[98.7,375.9,61.31],[90.1,375.2,65.9],
  [86.2,375,60.94],[90.6,362.3,53.91],[83.1,369.6,53.65],[86.7,364.5,55.9],
]
