import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { period, shots, captureGroups } = JSON.parse(readFileSync('planning/tour.json', 'utf8'));
assert.equal(period, 360);
assert.equal(shots.length, 12, 'Expected twelve timed beats');
assert.equal(new Set(shots.map(shot => shot.beat)).size, shots.length);
assert.equal(shots[0].start, 0);
for (const [i, shot] of shots.entries()) {
  assert.ok(typeof shot.beat === 'string' && shot.beat.trim());
  assert.ok(Number.isInteger(shot.start));
  shot.end = shots[i + 1]?.start ?? period;
  assert.ok(shot.end > shot.start, `Invalid duration for ${shot.beat}`);
}

assert.deepEqual(captureGroups.map(group => group.length), [6, 6, 6]);
assert.deepEqual(captureGroups.flat(), Array.from({ length: 18 }, (_, i) => i + 1));
console.log(JSON.stringify({ period, shots, captureGroups }));
