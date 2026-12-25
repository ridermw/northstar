# Northstar

[Play Northstar](https://ridermw.github.io/northstar/) · [Follow the train](https://ridermw.github.io/northstar/?view=train) · [Reduced detail](https://ridermw.github.io/northstar/?quality=low)

Take a 90-second guided flight over a snowy fjord and join Santa for the last parcel. Switch to the train camera for a six-minute ride around the valley. The demo uses two fixed camera paths. Free exploration and the sleigh departure are future work.

Jump to the [viaduct](https://ridermw.github.io/northstar/?t=10), [town square](https://ridermw.github.io/northstar/?t=30), [parcel handoff](https://ridermw.github.io/northstar/?t=56) or [station approach](https://ridermw.github.io/northstar/?view=train&t=174). The first crossing is framed for a wide landscape screen.

Move the pointer or tap to show the controls. Drag the timeline to seek. Use **Space** to pause, **← / →** to skip five seconds, **1 / 2** to switch views, **M** for sound, **F** for fullscreen, **R** to restart and **H** to hide the controls. Sound starts muted. Reduced-motion users start paused.

## Run locally

Use Node.js 22.13 or later and a WebGL 2 browser with hardware acceleration. Install with `npm ci`, then `npm run dev`. For a fixed shot, append `?t=60&paused=1` to the local URL. Add `&hud=0` to hide playback controls or `&fx=off` to compare without the light and color pass. `npm test`, `npm run typecheck` and `npm run build` run on pull requests and main. The [demo workflow](https://github.com/ridermw/northstar/actions/workflows/demo.yml) deploys only the contents of `dist/` from main to GitHub Pages.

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

These estimates describe the longer production plan. The demo uses a shorter railway without a station stop, plus a compact circular square with 3,000 spectators. Runtime tests live beside each scene module.
