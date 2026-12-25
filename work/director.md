# Director: connect the train reveal to free flight

Agent: `director` · Gate: first flight · Dependencies: engine clock, train sampler and district anchors for integration

Owned: `src/director/`

Start with [the twelve beats](https://github.com/ridermw/northstar/wiki/World-Design#looping-tour) and `planning/tour.json`. Author independent camera and look-target curves. Use the 30 seconds from 60 to 90 s for the preview. Take the train from the forest across the bridge and reveal the town over the ridge. Preserve the live pose when entering free flight and ease back on return. Define sound cues for whistle, wheels, wind and bells. Start audio only after user input.

- [ ] Test monotonic shot times, seek, pause and a smooth transition between preview and manual control.
- [ ] Record the preview, checking collisions and the tree silhouette. Check mute, focus and escape controls.
- [ ] Provide reproducible camera poses and times for train, ridge and tree. Expand the same format to all 18 review views in the next phase.
