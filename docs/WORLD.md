# Northstar: world direction and visual acceptance

Design an explorable Christmas world in Three.js around one question: how does the last parcel reach Santa before takeoff? Follow its red cord from a steam train through the North Pole workshops to the sleigh. Let visitors leave the camera tour anywhere and find their own way back by the light of the town tree.

Use original art throughout. Carve a distinctive eight-point compass rose into station beams, toy wheels and sleigh runners. Give it one long north point so visitors can spot it even in silhouette.

## Arctic midnight

Frame a **4 × 4 km** basin with dark ridges. Leave a broad stretch of untouched snow between the first pines and town. Drift a pale green aurora slowly behind the peaks. Keep blue shadows under the eaves and let amber window light fall across boot tracks. Preserve wood grain in the brightest doorways and separate flakes against both sky and snow.

Aim for 300 to 500 buildings. Vary roof pitch, footprint, timber stain, chimney placement and snow load along each block. Plant at least 5,000 pines in uneven stands with windward gaps. Hang at least 30,000 individual lights, leaving dark stretches between strings. On High, target at least 100,000 active snowflakes. Check scene counts separately from what any single camera can see.

## Eight districts

| District | Direction and acceptance check |
| --- | --- |
| Town square | Anchor the square with an evergreen about 80 m tall. Keep its crown visible above the roofs. Up close, show needle sprays, sagging boughs, wire hooks and blown-glass ornaments. |
| Station | Set a brass clock over a broad timber canopy. Keep the clock readable through passing steam. |
| Toy factories | Give each shed a different roofline. Through a low window, follow a wooden bird from assembly to wrapping. |
| Residential lanes | Stagger cottages around shared courtyards. Walk a block without seeing adjacent identical facades. |
| Market | Hang striped awnings over lantern stalls. Leave a clear walking route between queues and delivery sleds. |
| Reindeer valley | Cut a launch run through low paddock fences. Keep the antlers clear of the ridge in profile. |
| Frozen lake | Scatter frost along shore and skate cuts across the center. Break the tree reflection wherever rough ice interrupts it. |
| Wilderness | Thin the forest toward exposed rock. From the outer ridge, hide the map edge behind overlapping peaks. |

## Life and motion

Plan for 5,000 to 10,000 elves. Give nearby workers articulated hands, stitched clothes and distinct tasks. Simplify distant figures in stages using level of detail (LOD). Approach a crowd twice and check that hat colors, stride phase and parcel positions survive each transition.

Design Santa as a polar navigator with a copper compass clasp, split beard and patched wool mittens. Frame his eyes as he checks the parcel tag. Give each reindeer a distinct antler spread and stagger breaths and hoof strikes. Show the leather traces tightening before the bentwood sleigh moves.

Run the steam train on a continuous railway. Watch a full circuit: wheels should follow the rails, side rods turn with the drivers, coaches clear each curve and exhaust drift with the snowfall.

## Looping tour

Target 5 to 8 minutes. This six-minute cut gives each beat a start time.

| Start | Beat | Camera direction |
| --- | --- | --- |
| 0:00 | Arctic | Descend through the aurora toward a distant whistle. |
| 0:30 | Train | Match the locomotive’s pace, then find the red cord in the mail car. |
| 1:00 | Viaduct | Drop below the arches as the train crosses overhead. |
| 1:25 | Town reveal | Clear the ridge and hold the whole basin in view. |
| 1:55 | Station | Follow the parcel into a porter’s hands. |
| 2:25 | Streets | Track the porter past cottages and through the market. |
| 3:00 | Workshops | Watch an elf tuck the wooden bird under the cord. |
| 3:35 | Lake | Skim the ice beside the delivery sled. |
| 4:00 | Tree | Rise from the reflected lights to the crown. |
| 4:30 | Santa | Settle beside the sleigh for the handoff. |
| 5:00 | Departure | Pull alongside the team as the runners lift. |
| 5:30 | Finale | Let the sleigh vanish into the opening stretch of sky by 6:00. |

## Exploration and spatial audio

Proposed controls: `T` switches between tour and exploration, `WASD` moves, mouse drag looks around, `Q` descends, `E` climbs, `Shift` speeds up and `M` toggles sound. Leave the tour mid-shot without moving the camera. On return, ease back to the paused route.

Place the whistle on the locomotive, mallet taps inside the sheds and bells on the harnesses. Turn away from a passing train and check that the whistle changes sides. Cross the lake and listen for the workshops to fade into wind.

## 18 review viewpoints

Save each camera pose, field of view and scene time. Compare matching stills and short moving clips after each pass.

| Views | Camera positions | Inspect |
| --- | --- | --- |
| 01, 02, 03 | Outer ridge, pine clearing, town overlook | Horizon seams, tree spacing, skyline |
| 04, 05, 06 | Trackside bend, viaduct floor, platform end | Wheel contact, coach clearance, steam |
| 07, 08, 09 | Cottage porch, market aisle, factory window | Snow depth, crowd overlap, hand motion |
| 10, 11, 12 | Lake shore, mid-ice, square entrance | Frost, reflections, tree scale |
| 13, 14, 15 | Lower bough, crown, parcel handoff | Ornament mounts, light clipping, Santa’s gaze |
| 16, 17, 18 | Paddock gate, runner height, departure ridge | Hoof contact, harness tension, flight silhouette |

## Five polish iterations

1. **Composition:** Review thumbnails in grayscale. Keep the train, tree and sleigh distinct from their backgrounds.
2. **Lighting:** Recover lost shadow detail and separate any bulbs that merge into white bands.
3. **Craft:** Replace obvious repeats, seat props in snow and close gaps at roof edges.
4. **Motion:** Correct sliding feet, missed handoffs, camera collisions and visible LOD jumps.
5. **Continuity:** Replay two loops and explore all eight districts. Reject a visible camera jump, audible seam or broken parcel sequence. Recheck all 18 views after fixes.
