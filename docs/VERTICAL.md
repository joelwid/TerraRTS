# Milestone 5 vertical growth

A Residence takes 15 seconds to build on a claimed 2×2 footprint. It costs 20 wood, 10 tools, 20 rations, and 20 water. Finished Residences contribute 10, 25, or 50 population at levels 1, 2, and 3 while claimed. The current level provides its full capacity until the next upgrade finishes. Claim loss removes that capacity immediately. There is no recurring population consumption.

| Peak population | Unlocks |
|---:|---|
| 50 | Level 2 Residences, Farms, and Forestry |
| 100 | Level 2 mines, Water Towers, and refiners |
| 200 | Level 3 Residences, Farms, and Forestry |
| 300 | Level 3 mines, Water Towers, and refiners |

Unlocks use the highest active population reached in the match. Progression data defines membership, thresholds, costs, durations, and rates. It reserves the documented military upgrade groups for future buildings. Hubs, Terraformers, Geo Scanners, and Spaceports have fixed levels.

Upgrade previews use the same checks as purchase commands. They show the next level's price, duration, milestone, and output or capacity gain. Payment is upfront. Disconnected upgrades wait for the footprint to be reclaimed. Producers suspend their batch during an upgrade. Cancellation refunds the full pending payment and resumes the old batch. Completion starts a fresh batch at the new rate and preserves a manual production pause. Demolition refunds 75% of the combined construction and completed upgrade costs, rounded down per resource, plus any pending upgrade payment in full. The footprint and any deposit association stay fixed. Completed levels change the height of the static building visuals.

## Measured economic routes

All four routes start from the standard inventory and use real placement, pause, upgrade, and launch commands. Building and Hub totals include the original Hub. The tests use the shared route fixture in `tests/fixtures/economic-run.ts`.

| Route | Victory | Population | Hubs | Buildings | Upgrades | Main bottlenecks |
|---|---:|---:|---:|---:|---:|---|
| Original horizontal benchmark | 28:03 | 0 | 4 | 18 | 0 | Iron for expansion and the rocket |
| Compact vertical | 28:14 | 110 | 2 | 24 | 8 | Tools for the first upgrades and Hub, then chips for assembly |
| Mixed | 29:32 | 50 | 3 | 24 | 1 | Wood for the first Hub, iron for the second, tools for housing and the Spaceport |
| Optimized level 1 | 17:57 | 0 | 2 | 17 | 0 | Wood for the Spaceport, then iron for both stages |

- **Original horizontal.** Follow the Milestone 4 northward route. The build order and victory tick are unchanged. [Milestone 4 playthrough](PLAYTHROUGH.md)
- **Compact.** Open with the starting mine and Water Tower, two Terraformers, a Blacksmith, two Forestry plots, and a Farm. Add a second Blacksmith at 00:43, third Forestry at 02:01, second Water Tower at 02:34, second Iron Mine at 03:16, and third Blacksmith at 03:55. Place five Residences between 05:03 and 08:55. Upgrade Forestry at 10:34 and the Farm at 11:46, then upgrade four Residences from 12:46 to 15:46. Upgrade the original mine at 17:10. Build one expansion Hub at 19:10, claim the inner Silicon Mine, and upgrade the single Factory at 21:46. Place the Spaceport at 23:34, assemble at 26:14, and prepare at 27:44.
- **Mixed.** Use the same opening farmland and Forestry, with two Blacksmiths and one Water Tower. Build the two northward Hubs at 05:07 and 10:56, then the north Iron Mine at 11:50. Add five Residences by 16:50, upgrade Forestry at 18:50, and use the inner silicon and two level-1 Factories. Place the Spaceport at 24:26.
- **Optimized level 1.** Use the benchmark opening, build the second inner Iron Mine at 01:13 and third Blacksmith at 01:49. One expansion Hub at 04:49 reaches the inner silicon. Start two Factories by 07:37 and place the Spaceport at 11:49. Keeping the economy focused on the rocket leaves population at zero.

The compact route used 289 claimed tiles versus 479 for the benchmark. Its upgraded mine and Forestry each add 15 units per minute at the same footprint. One level-2 Factory has a rated capacity of 12 chips/min versus 10 for two level-1 Factories, with the compact route's level-1 Silicon Mine supplying at most 10 silicon/min over the long run. This favors upgrades when land is constrained or the economy will run longer. The shorter level-1 route still wins the focused rocket race.

### Investment payback

The table times actual output from the purchase tick, including construction or upgrade downtime. For an upgrade, the comparison subtracts the output of a full-rate level-1 building starting a fresh batch at the purchase tick. A tool counts as one embodied iron for the iron comparisons. These are individual material recovery times. Wood used to make those tools and other costs remain separate.

| Route | Second mine produces 5 iron | Forestry upgrade produces 15 extra wood | Mine upgrade produces 20 extra iron |
|---|---:|---:|---:|
| Original horizontal | 0:50 | — | — |
| Compact vertical | 0:50 | 1:29.6 | 1:51.2 |
| Mixed | 0:50 | 1:29.6 | — |
| Optimized level 1 | 0:50 | — | — |

In the compact route the Residence investment first opens level 2 agriculture at 09:10 and level 2 extraction and refining at 16:06. Housing pays back through the capacity of the unlocked buildings while the population itself produces no materials.

## Balance changes

Three 2×2 deposits were added. Starting territory now contains another iron seam at (41, 50) and a water deposit at (45, 54). One northward Hub can claim the new silicon deposit at (52, 39). Every previous deposit remains available.

Using the documented upgrade prices, the compact and mixed plans took 42:05 and 32:32 on the original map with northern expansion as the fallback. Removing only the added water from the final map increased compact victory from 28:14 to 32:51. Several Residence upgrades then waited on water. Testing cheaper level-2 housing shortened the compact route to 26:35, but the documented prices already met the target with the map changes, so the cheaper housing was discarded. Construction prices, upgrade costs and rates, starting inventory, and the revised Milestone 4 rocket costs were retained.

## Verification

- `npm ci`, `npm run typecheck`, `npm test` (59 tests), and `npm run build` passed. Coverage includes capacity and threshold persistence, sequential levels, payment and refund paths, territory transitions, pause and speed, production rates, and rocket victory with and without housing.
- The production UI completed the compact route in Chromium 156 at tick 16,940. The replay used normal controls at 2× with accelerated frame timestamps. It matched resource stock before each command and the simulation's final results. Also verified milestone gating, pause during upgrading, an exact cancellation refund, progress indicators, and restart. The browser reported zero errors.
- Vite reported a bundle-size warning for Phaser, about 347 kB gzipped.
