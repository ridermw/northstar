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
  return Math.sin(.42 * x + 1.2 * Math.sin(.63 * z)) +
    Math.cos(.49 * z + 1.7 * Math.cos(.37 * x)) + .56 * Math.sin(.7 * z - .42 * x);
}

export function spectators(seed: number): Spectator[] {
  let state = seed ^ 0xa1b2d;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }

  const people: Spectator[] = [];
  const cells: Spectator[][] = [];
  function add(x: number, z: number, facing: number) {
    if (people.length >= population || !available(x, z)) return false;
    const cell = Math.floor(x + 51) + 102 * Math.floor(z + 51);
    for (let row = cell - 102; row <= cell + 102; row += 102) {
      for (let i = row - 1; i <= row + 1; i++) {
        if (cells[i]?.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 1)) return false;
      }
    }
    const height = random() < .2 ? .61 + random() * .15 : .79 + random() * .33;
    const person = {
      id: people.length, x, z, yaw: facing + (random() - .5) * 1.08,
      height, width: Math.min(1.04, height * (.81 + .38 * random())),
      style: Math.floor(random() * wardrobes), phase: random() * tau, tempo: 1.4 + random() * 1.7,
    };
    (cells[cell] ??= []).push(person);
    people.push(person);
    return true;
  }

  // Nucleate small conversations, then grow the busy patches from their edges.
  // Shrink the pockets only if the seed cannot accommodate all the spectators.
  for (const threshold of [-.45, -.7, -1, -1.5, -3]) {
    for (let n = 0; n < 1700 && people.length < population; n++) {
      const x = random() * 100 - 50, z = random() * 100 - 50;
      if (gathering(x, z) < threshold && random() > .055) continue;
      const facing = Math.atan2(-x, (z > 18 && Math.abs(x) < 20 ? 28 : 0) - z);
      const chatting = random() < .64;
      const angle = random() * tau;
      if (!add(x, z, chatting ? angle : facing)) continue;
      const count = 1 + Math.floor(random() * 3);
      for (let i = 0; i < count; i++) {
        const a = angle + i * (1.1 + random() * .65), distance = 1.01 + .16 * random();
        add(x + Math.sin(a) * distance, z + Math.cos(a) * distance, chatting ? a + Math.PI : facing);
      }
    }
    for (let i = 0; i < people.length && people.length < population; i++) {
      const friend = people[i];
      for (let j = 0; j < 24 && people.length < population; j++) {
        const a = random() * tau, step = 1.002 + .066 * random();
        const x = friend.x + step * Math.sin(a), z = friend.z + step * Math.cos(a);
        if (gathering(x, z) < threshold) continue;
        add(x, z, random() < .53 ? a + Math.PI : Math.atan2(-x, -z));
      }
    }
    if (people.length === population) break;
  }
  return people;
}
