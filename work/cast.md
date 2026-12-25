# Cast: stage the square crowd and Santa's handoff

Agent: `cast` · Gate: first flight · Dependencies: engine clock and town exclusions for integration

Owned: `src/cast/`

Start with [the standing-space model](https://github.com/ridermw/northstar/blob/main/planning/crowd.mjs). Generate stable identities, poses and offset animation phases for 3,000 spectators. Design an original Santa, a courier, reindeer and sleigh. Start the handoff with the courier's walk onto the stage. Publish handoff and takeoff poses for director. Extend to the world population in the full-town phase.

- [ ] Check exclusions, minimum spacing and deterministic spawn locations. Keep stage access clear.
- [ ] Compare distant and close views of the same crowd. Check for synchronized motion and identity changes across detail levels.
- [ ] Show Santa receiving the parcel and the team preparing to depart. Report draw calls and counts by detail level.
