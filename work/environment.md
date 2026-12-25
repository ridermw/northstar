# Environment: shape the snowy ridge and the reveal

Agent: `environment` · Gate: first flight · Dependencies: engine for rendering, railway for final clearance

Owned: `src/environment/`

Read [the world brief](https://github.com/ridermw/northstar/blob/main/docs/WORLD.md). Start with seeded terrain sampling. Keep the plaza level and reserve a corridor for the station. Supply a height lookup and a ridge location to the coordinator. Once the engine contract lands, add moonlit pines, distant peaks, drifting snow and an aurora. Keep quality controls independent of the seed.

- [ ] Sample fixed landmarks twice and verify matching heights. Check plaza and station anchors against the plan.
- [ ] Show the approach with the town hidden, then visible after cresting the ridge. Check edge seams and tree intersections.
- [ ] Record visible tree and snow counts on two quality settings. Dispose and reload without duplicate emitters.
