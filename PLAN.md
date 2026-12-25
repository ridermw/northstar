# Northstar production plan

**First milestone:** watch a train turn out of a snowy forest, see the town appear over a ridge, then leave the camera path and fly to the tree. That 30-second sequence tests the scale, light, motion and freedom to explore before anyone builds hundreds of houses.

The full [creative brief](docs/WORLD.md) sets the final visual goals. The [issue queue](https://github.com/ridermw/northstar/issues) records what is active, blocked or merged. This file defines how the pieces fit together.

## Parallel work

One coordinator owns integration, the shared world layout and release decisions. Each row below is a separate issue with a matching OpenCode subagent and GitHub Copilot custom agent. Each assignment links to its scope and proof of completion.

| Agent | First deliverable | Can start immediately | Needs before integration |
| --- | --- | --- | --- |
| [engine](work/engine.md) | Browser scene, clock, module interface, tests | Yes | None |
| [environment](work/environment.md) | Ridge, snow, forest and moonlight | Height samples and palette | Engine module interface |
| [town](work/town.md) | Square, tree, station frontage and street kit | Footprints and exclusions | Engine interface and terrain elevations |
| [railway](work/railway.md) | Train, viaduct and track sampler | Motion and carriage tests | Engine interface and station approach |
| [cast](work/cast.md) | Elves, Santa, reindeer and sleigh | Placement and animation timing | Square exclusions and engine clock |
| [director](work/director.md) | Tour, manual cameras and sound cues | Shot timing and control tests | Landmark positions and train sampler |

### Sequence and merge gates

1. **Preproduction (this repository).** Run the timing and capacity checks. Review the assumptions below. Turn disagreements about a shared coordinate or timing into one change to the contract before dependent branches proceed.
2. **Foundation.** Start engine plus independent data and math tasks from the other five issues. Engine lands the runnable shell first. The coordinator freezes the module interface, world seed and landmark positions in versioned source. Each worker updates from the same revision before connecting a scene.
3. **First flight.** Merge environment, then the station and square. Integrate the train and cast independently. Director connects the 30-second preview last. Check a continuous recording and the same three views at train, ridge and tree before scaling up. Keep a fallback camera if any optional module is missing.
4. **Full town.** Split subsequent issues by district and feature. Build all eight districts, the moving railway, the full crowd and sleigh departure. Expand to the twelve timed beats. Add walking, vehicle cameras, photo mode, quality settings and local sound after user activation. The coordinator tests the combined sequence after every merge.
5. **Release candidate.** Capture the 18 brief views with a fixed seed, time, viewport and quality preset. Complete five visual review passes, each documenting the three most visible problems, fixes and before/after frames. Play through two loops, interrupt and rejoin the tour, resize, toggle sound, and check for leaks, missing assets and console errors. Record outstanding limitations. Publication of a playable site is a separate decision.

## Shared starting assumptions

- Metres, seconds, Y up, X east, negative Z north. Seed `1225`. The 4 km square spans ±2,000 m on X and Z. The plaza is level at Y=0, X/Z ±80 m. Keep the 18 m radius around the tree clear for branches and presents. Santa's stage is at (0, 0, 32). The town worker takes the remaining exclusions from [crowd planning](planning/crowd.mjs).
- Initial station anchor (-320, 0, 160), tracks heading east at arrival. Set the station stop at route metre 0. The railway worker proposes the final alignment and provides the viaduct position to environment and director. Review the **actual** spline length and grades before freezing trackside scenery.
- One shared simulation clock. The [tour](planning/tour.mjs) loops at 360 s. Show the viaduct at 65 s and arrive at 120 s. Hold until 160 s. The [train estimate](planning/railway.mjs) assumes a 3 km route. The engine owns pause, elapsed time and deterministic seeking. Feature modules must reproduce a shot from seed and time alone.
- Proposed feature interface: `create(context)` returns `update(timeSeconds)` and `dispose()`. Context supplies a scene group, seed, quality, anchor lookup and event registration. The engine owner publishes the exact types. Workers own their geometry, animation, fixtures and cleanup. One renderer and one animation loop serve the whole scene.
- Every asset needs documented provenance and redistribution rights. Keep original designs, generated assets and licensed sources distinguishable. Keep credentials, personal files and unlicensed references out of public commits, logs and artifacts.

## Cloud execution and cost controls

**Live now:** [Preflight](.github/workflows/preflight.yml) runs on main pushes, pull requests and manual dispatch. Three standard Linux runners independently test the story timing, railway model and square capacity, each publishing a JSON report for seven days. A separate job checks work ownership and timing agreement. These jobs need only read access. A newer run for the same change cancels stale work.

**Coding sessions:** launch OpenCode subagents with the prompt below, or select the matching [GitHub custom agent](.github/agents) for a single issue in an authorized cloud session. Use one worker per issue and one branch per cloud session. Never run both options on the same assignment. A profile or issue alone does not start a paid session. Check account eligibility and approve a usage budget before cloud coding. Limit the first batch to three concurrent cloud sessions. No scheduled agent loop, model keys in CI or automatic merge.

**After the app boots:** engine adds lockfile install, type checks, unit tests and production build on PRs. Upload one built bundle per commit. Director splits 18 browser captures into three jobs of six views, with short-lived artifacts named by revision and view. Smoke-test loading, seeking, camera changes and error logs using software rendering. The reviewer compares the frames before merging.

**Performance:** use a physical GPU for release testing. Target 60 FPS at 1080p on a capable desktop and 30 FPS on a moderate system at reduced quality. Report GPU, browser, resolution, preset, median and p95 frame time, draw calls and memory over the same tour. If renting a GPU becomes necessary, obtain a price cap and shutdown deadline first. Keep privileged runners isolated from public PR code.

## Persistent OpenCode session prompt

```text
Coordinate Northstar. Read AGENTS.md, PLAN.md and docs/WORLD.md. Inspect the
current branch, issue queue, open PRs and latest checks before assigning work.
Resume from verified results. Skip any assignment already active in the cloud.

Use the engine, environment, town, railway, cast and director subagents for
their matching work files. Start independent tasks in parallel. On a shared
checkout, workers stay in their own paths; only the coordinator uses git or
edits shared files. Hold integration at the merge gates in PLAN.md. Do not
claim success from a planning check alone. Run the app once available,
inspect fixed views and fix concrete regressions before expanding scope.

At each checkpoint record the revision, tests, evidence, blockers and next
action on the corresponding issue or in a local handoff if offline. Continue
ready local work until the milestone passes or a real blocker remains.
Ask before publishing, spending money, starting metered agents or deploying.
```
