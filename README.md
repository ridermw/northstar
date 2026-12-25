# Northstar

A steam train crosses a frozen ravine. Beyond the ridge, a town full of elves is getting ready for Santa's departure. Northstar is a planned Three.js Christmas Eve flythrough with a six-minute guided tour and free exploration.

**Status: preproduction.** This repository contains the production plan, agent assignments and reproducible planning checks. The playable world starts with the engine issue.

- [Production plan and session restart prompt](PLAN.md)
- [World, shots and visual acceptance criteria](docs/WORLD.md)
- [Work queue](https://github.com/ridermw/northstar/issues) · [Cloud checks and reports](https://github.com/ridermw/northstar/actions/workflows/preflight.yml)

## Reproduce the planning checks

Run from the repository root with Node.js 22. No packages or account credentials are required.

```sh
node planning/check.mjs
node planning/tour.mjs
node planning/railway.mjs
node planning/crowd.mjs
```

The numbers are estimates for blocking out scenes. Camera clearance, crowd motion and frame rate still need to be measured in the built world.
