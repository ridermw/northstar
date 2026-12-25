const tau = Math.PI * 2;

export const wardrobes = 8;
export const population = 3000;

export interface Spectator {
  id: number;
  x: number;
  z: number;
  yaw: number;
  height: number;
  width: number;
  style: number;
  phase: number;
  tempo: number;
}

// Half-metre footprints, including at the edges of the paths and the sleigh court.
function available(x: number, z: number) {
  const d = Math.hypot(x, z);
  return d >= 20.5 && d <= 49.5 && Math.abs(x) >= 3.5 && Math.abs(z) >= 3.5 &&
    (x < -4.5 || x > 17.5 || z < 24 || z > 32.5);
}

// Irregular open pockets cut through the gathering, rather than thinning every
// part of the square equally. A few pairs stand in the gaps between groups.
function gathering(x: number, z: number) {
  const groups = Math.sin(.38 * x + 1.2 * Math.sin(.51 * z)) +
    Math.cos(.46 * z + 1.6 * Math.cos(.37 * x)) + .66 * Math.sin(.67 * z - .4 * x);
  // The crowd thins unevenly at the aisle and opens into small knots near Santa.
  const edge = Math.max(0, 6 - Math.min(Math.abs(x), Math.abs(z)));
  const court = Math.max(0, 1 - Math.hypot(x / 22, (z - 28) / 14));
  return groups - edge * (.38 + .32 * Math.sin(x + z)) - 1.4 * court + .28 * Math.sin(1.57 * x + 1.12 * z);
}

export function spectators(seed: number): Spectator[] {
  let state = seed ^ 0xa1b2d;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }

  const people: Spectator[] = [];
  const cells: Spectator[][] = [];
  const span = 88;
  function add(x: number, z: number, facing: number) {
    if (people.length >= population || !available(x, z)) return false;
    const cell = Math.floor((x + 51) / 1.2) + span * Math.floor((z + 51) / 1.2);
    let nearby = 0;
    for (let row = cell - span; row <= cell + span; row += span) {
      for (let i = row - 1; i <= row + 1; i++) {
        const group = cells[i];
        if (!group) continue;
        for (const p of group) {
          const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
          if (d2 < 1) return false;
          if (d2 < 1.2 ** 2) nearby |= 1 << p.style;
        }
      }
    }
    const child = random() < .24;
    const height = child ? .58 + random() * .21 : .81 + random() * .39;
    const person = {
      id: people.length, x, z, yaw: facing + (random() - .5) * 1.08,
      height, width: Math.min(1.02, height * ((child ? .94 : .76) + .34 * random())),
      style: Math.floor(random() * wardrobes), phase: random() * tau, tempo: 1.4 + random() * 1.7,
    };
    // A household shares the same street but not the same wardrobe. Change
    // the dye, not the random stream or the reserved half-metre footprints.
    for (let n = 0; n < wardrobes && (nearby & (1 << person.style)); n++) {
      person.style = (person.style + 3) % wardrobes;
    }
    (cells[cell] ??= []).push(person);
    people.push(person);
    return true;
  }

  // Two small families frame the handoff without entering the delivery lane.
  for (const [x, z] of [[-5, 25.7], [-5.97, 25.1], [-4.42, 23.47], [-5.54, 23.83],
    [4.36, 22.73], [5.45, 22.76], [5.97, 21.8]]) add(x, z, Math.atan2(-x, 28 - z));

  // Nucleate small conversations, then grow the busy patches from their edges.
  // Shrink the pockets only if the seed cannot accommodate all the spectators.
  for (const threshold of [-.45, -.7, -1, -1.5, -3]) {
    for (let n = 0; n < 1700 && people.length < population; n++) {
      const x = random() * 100 - 50, z = random() * 100 - 50;
      if (gathering(x, z) < threshold && random() > .055) continue;
      const facing = Math.atan2(-x, (z > 18 && Math.abs(x) < 20 ? 28 : 0) - z);
      const chatting = random() < .75;
      const angle = random() * tau;
      if (!add(x, z, chatting ? angle : facing)) continue;
      const count = 1 + Math.floor(random() * 3);
      for (let i = 0; i < count; i++) {
        const a = angle + i * (1.1 + random() * .65), distance = 1.008 + .33 * random() ** 2;
        add(x + Math.sin(a) * distance, z + Math.cos(a) * distance, chatting ? a + Math.PI : facing);
      }
    }
    for (let i = 0; i < people.length && people.length < population; i++) {
      const friend = people[i];
      for (let j = 0; j < 24 && people.length < population; j++) {
        const a = random() * tau, step = 1.001 + .16 * random() ** 2;
        const x = friend.x + step * Math.sin(a), z = friend.z + step * Math.cos(a);
        if (gathering(x, z) < threshold) continue;
        add(x, z, random() < .53 ? a + Math.PI : Math.atan2(-x, -z));
      }
    }
    if (people.length === population) break;
  }
  return people;
}
