// Inside the old port the canal narrows on the bend before it reaches the
// square. Its mouth fits the four missing 12 m bays of the fishing quay.
export function canal(z:number) {
  const u=Math.min(1,Math.max(0,(z-56)/60)), t=u*u*(3-2*u)
  const x=23+7*t-2.7*Math.sin(u*Math.PI)**2
  const width=17.5+6.5*t
  return { x, west:x-width, east:x+width }
}

export function portDistance(x:number,z:number) {
  const reach=canal(z)
  return Math.min(z-56,reach.east-x,x-reach.west)
}

// Positive distances lie inside the two inlets. The chapel sits on a narrow
// spit where the old town opens towards the glacier.
export function inletDistance(x: number, z: number) {
  const west = 76 + 4.3 * Math.sin(z / 14) + 2.4 * Math.cos(z / 4.8)
  const south = 7 + 4.4 * Math.cos(x / 16) + 2.1 * Math.sin(x / 6.5)
  const reach = Math.max(0, Math.min(1, (z + 68) / 67))
  const point = 44 * reach * reach
  const cove=Math.min(x - west - point, south - z)
  return z>32 ? Math.max(cove,portDistance(x,z)) : cove
}
