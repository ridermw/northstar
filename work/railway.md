# Railway: synchronize a steam train with the station stop

Agent: `railway` · Gate: first flight · Dependencies: engine for rendering, town for station footprint

Owned: `src/railway/`

Start with [the timing model](https://github.com/ridermw/northstar/blob/main/planning/railway.mjs). Propose a closed loop, eastbound station tangent and viaduct location. Supply a distance sampler and train pose for director and environment. Validate the actual route against the timing assumptions. Build an original steam locomotive and coaches, linked wheel and rod motion, headlight and exhaust.

- [ ] Test spacing and tangents on curves and across the loop seam. Each coach samples its own distance.
- [ ] Verify the viaduct at 65 s, arrival at 120 s and departure at 160 s. Compare actual route length with the estimate.
- [ ] Show the train crossing the bridge and stopping clear of the platform. Record any grade or clearance conflicts.
