export const SEED = 1225
export const DPR_CAP = { high: 1.5, low: 1 } as const

// Metres, Y up, north toward negative Z.
export const ANCHORS = {
  tree: [0, 0, 0],
  santa: [0, 0, 28],
  station: [0, 30, -260],
} as const
