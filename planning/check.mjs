import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const read = path => readFileSync(path, 'utf8');
const plan = read('PLAN.md');
const roles = readdirSync('work').filter(f => f.endsWith('.md')).map(f => f.slice(0, -3));
assert.equal(roles.length, 6);
const owners = new Map();
for (const role of roles) {
  const task = `work/${role}.md`;
  assert.ok(plan.includes(`(${task})`), `Missing plan entry for ${role}`);
  const cloud = read(`.github/agents/${role}.agent.md`);
  const local = read(`.opencode/agents/${role}.md`);
  assert.ok(cloud.includes(`\nname: ${role}\n`) && local.includes('\nmode: subagent\n'), role);
  for (const profile of [cloud, local]) {
    assert.match(profile, /^---\n(?:[^\n]+\n)*description: .+\n(?:[^\n]+\n)*---\n/);
    assert.ok(profile.includes(task), `Missing assignment for ${role}`);
  }
  const owned = read(task).match(/^Owned: (.+)$/m)?.[1];
  assert.ok(owned, `Missing paths for ${role}`);
  for (const item of owned.split(', ')) {
    assert.match(item, /^`[\w./-]+`$/);
    const path = item.slice(1, -1);
    for (const [other, owner] of owners) {
      const overlaps = path === other || (path.endsWith('/') && other.startsWith(path)) ||
        (other.endsWith('/') && path.startsWith(other));
      assert.ok(!overlaps, `${role} and ${owner} both claim ${path} or ${other}`);
    }
    owners.set(path, role);
  }
}

const report = name => JSON.parse(execFileSync(process.execPath, [`planning/${name}.mjs`], { encoding: 'utf8' }));
const tour = report('tour');
const rail = report('railway');
const beatAt = t => tour.shots.find(s => s.start <= t && t < s.end)?.beat;
assert.equal(rail.samples.at(-1).t, tour.period);
assert.equal(beatAt(65), 'Viaduct');
assert.equal(rail.samples.find(s => s.t === 65)?.routeM, rail.viaductM);
assert.equal(beatAt(120), 'Station');
assert.deepEqual(rail.samples.filter(s => s.mps === 0).map(s => s.t), [120, 160]);
assert.equal(rail.dwellS, 40);
console.log('Agent assignments, ownership and shared train cues agree.');
