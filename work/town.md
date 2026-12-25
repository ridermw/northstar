# Town: build the square, station frontage and great tree

Agent: `town` · Gate: first flight · Dependencies: engine types and terrain samples for rendering

Owned: `src/town/`

Read [the world brief](https://github.com/ridermw/northstar/wiki/World-Design). Start with a footprint map. Reserve the stage, tree, crowd lanes and train approach from the [production plan](https://github.com/ridermw/northstar/wiki/Production-Plan#shared-starting-assumptions) and planning/crowd.mjs. Supply station and square entrances to the director. Build one walkable street of distinct homes, the station facade and an 80 m evergreen with irregular boughs and ornaments.

- [ ] Test footprints for overlaps and blocked routes. Share the exclusion data with cast and railway.
- [ ] Show the star from the ridge, the station from the track and individual ornaments from below.
- [ ] Demonstrate batched lights and report draw calls. Record each imported asset's license.
