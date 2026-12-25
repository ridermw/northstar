// Positive distances lie over the north-east inlet. Leave the streets and
// the chapel on a narrow spit where the old town opens towards the glacier.
export function inletDistance(x: number, z: number) {
  const west = 76 + 4.3 * Math.sin(z / 14) + 2.4 * Math.cos(z / 4.8)
  const south = 7 + 4.4 * Math.cos(x / 16) + 2.1 * Math.sin(x / 6.5)
  const reach = Math.max(0, Math.min(1, (z + 68) / 67))
  const point = 44 * reach * reach
  return Math.min(x - west - point, south - z)
}
