// Northstar preproduction: static standing space only. No sightline or flow model.
const squareHalfWidth = 80, evacuationBorder = 8, elfRadius = 0.5;
const treeRadius = 18, laneWidth = 8, laneX = [-24, 24], laneZ = 0;
const clearing = { x: 0, z: 32, width: 24, depth: 16 };
const worldTarget = [5000, 10000], squareGoal = 3000;
const limit = squareHalfWidth - evacuationBorder - elfRadius;

function available(x, z) {
  if (x * x + z * z < (treeRadius + elfRadius) ** 2) return false;
  const clearance = laneWidth / 2 + elfRadius;
  if (Math.abs(z - laneZ) < clearance) return false;
  if (laneX.some(axis => Math.abs(x - axis) < clearance)) return false;
  return Math.abs(x - clearing.x) >= clearing.width / 2 + elfRadius ||
         Math.abs(z - clearing.z) >= clearing.depth / 2 + elfRadius;
}

function countGrid(spacing, offsetX, offsetZ) {
  let count = 0, lastRow = -Infinity;
  for (let z = -limit + offsetZ; z <= limit; z += spacing) {
    let lastX = -Infinity;
    for (let x = -limit + offsetX; x <= limit; x += spacing) {
      if (!available(x, z)) continue;
      // Within a row check x; between rows the z gap alone suffices.
      if (x - lastX < spacing || z - lastRow < spacing) {
        throw new Error('Standing positions too close');
      }
      lastX = x;
      count++;
    }
    if (lastX !== -Infinity) lastRow = z;
  }
  return count;
}

function sample(spacing) {
  if (spacing < 2 * elfRadius) throw new Error('Overlapping footprints');
  let maxSpots = 0;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const spots = countGrid(spacing, i * spacing / 4, j * spacing / 4);
      maxSpots = Math.max(maxSpots, spots);
    }
  }
  return { spacing, maxSpots };
}

const loose = sample(2.5), normal = sample(2), dense = sample(1.5);
if (!(0 < loose.maxSpots && loose.maxSpots < normal.maxSpots &&
      normal.maxSpots < dense.maxSpots && normal.maxSpots >= squareGoal)) {
  throw new Error('Unexpected density order or insufficient normal capacity');
}

console.log(JSON.stringify({
  method: 'Best of 16 square grids shifted by quarter steps, metres',
  squareHalfWidth, evacuationBorder, elfRadius, treeRadius, laneWidth, laneX, laneZ, clearing,
  loose, normal, dense, worldTarget, squareGoal,
  elsewhereAtSquareGoal: worldTarget.map(total => total - squareGoal),
}));
