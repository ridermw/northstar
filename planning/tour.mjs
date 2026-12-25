import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const world = readFileSync('docs/WORLD.md', 'utf8');
const period = 360;
const shots = [...world.matchAll(/^\| (\d+):([0-5]\d) \| ([^|]+) \|/gm)]
  .map(([, minutes, seconds, beat]) => ({ beat, start: Number(minutes) * 60 + Number(seconds) }));
assert.equal(shots.length, 12, 'Expected twelve timed beats in docs/WORLD.md');
assert.equal(new Set(shots.map(shot => shot.beat)).size, shots.length);
assert.equal(shots[0].start, 0);
for (const [i, shot] of shots.entries()) {
  shot.end = shots[i + 1]?.start ?? period;
  assert.ok(shot.end > shot.start, `Invalid duration for ${shot.beat}`);
}

const views = [...world.matchAll(/^\| (\d\d), (\d\d), (\d\d) \|/gm)]
  .flatMap(match => match.slice(1).map(Number));
assert.deepEqual(views, Array.from({ length: 18 }, (_, i) => i + 1));
const captureGroups = [views.slice(0, 6), views.slice(6, 12), views.slice(12)];
console.log(JSON.stringify({ period, shots, captureGroups }));
