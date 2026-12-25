# Northstar

A steam train crosses a frozen ravine. Beyond the ridge, a town full of elves is getting ready for Santa's departure. Northstar is a planned Three.js Christmas Eve flythrough with a six-minute guided tour and free exploration.

**Status: preproduction.** The playable world starts with the [engine issue](https://github.com/ridermw/northstar/issues/5). This checkout includes agent assignments and reproducible planning checks.

- [Project wiki](https://github.com/ridermw/northstar/wiki) · [Production plan and session restart prompt](https://github.com/ridermw/northstar/wiki/Production-Plan)
- [World design](https://github.com/ridermw/northstar/wiki/World-Design) · [Concept gallery](https://github.com/ridermw/northstar/wiki/Concept-Gallery) · [Visual progress](https://github.com/ridermw/northstar/wiki/Visual-Progress)
- [Work queue](https://github.com/ridermw/northstar/issues) · [Cloud checks and reports](https://github.com/ridermw/northstar/actions/workflows/preflight.yml)

## Reproduce the planning checks

Run from the repository root with Node.js 22. No packages, account credentials or wiki checkout are required. [Tour data](planning/tour.json) supplies shot timing and review camera groups.

```sh
node planning/check.mjs
node planning/tour.mjs
node planning/railway.mjs
node planning/crowd.mjs
```

The numbers are estimates for blocking out scenes. Camera clearance, crowd motion and frame rate still need to be measured in the built world.
