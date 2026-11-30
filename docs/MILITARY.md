# Military and aliens
All units from Barracks; fixed costs, queue, pay upfront, cancel refunds, no upkeep/population usage. Proposed stats:
| Unit | Rations | Weapons | Chips | Recruit s | HP | Damage | Interval s | Range tiles | Speed tiles/s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Infantry |10|5|0|10|100|10|1|3|2|
| Armored |5|15|5|25|300|25|1.5|4|1.2|
| Anti-armored |5|10|10|20|140|20|2|6|1.5|
Infantry beats anti-armored, armored beats infantry, anti-armored beats armored: 2x favorable, 0.5x unfavorable, 1x same. Test actual cost-adjusted outcomes. Buildings armored by default (proposed). Barracks upgrades speed recruitment (proposed 1/1.5/2x). A* logical grid, continuous waypoint movement, no diagonal corner cutting, simple separation, reachable spawn location; queue waits if blocked. Selection, move, attack, attack-move, auto target; explicit retreat overrides auto engagement.
Aliens guard nest, attack nearby player buildings/units, return when target lost or leash exceeded. No distant random raids. Respawn up to cap while nest alive. Small 3–5 defenders reward 30 rations+20 iron; medium 6–10 reward 60 iron+30 silicon; large 12–20 reward 120 iron+80 silicon. Fixed map composition; use same three combat classes. Nest destruction stops respawns and grants reward exactly once; surviving defenders remain hostile (proposed). No kill rewards. Show known nest radius, composition and reward. Proposed aggression 6 tiles, leash 10, respawn 30s, nest HP 300/600/1000; tune. Towers auto attack, armored targets, HP 400/650/1000, damage 20/35/55, range 5/6/7, interval 1s. Towers can attack nests but avoid dominant tower creep. No ammo. Ordinary buildings need configurable HP; proposed 300, Hub 800, Spaceport 1000. Manual repair proposed fixed iron/tools cost proportional to missing HP, disabled under attack. Destruction removes occupancy and output; no refund. Starting Hub destroyed loses match.

## Milestone 6 implementation

Build a Barracks on a claimed 3×3 footprint for 25 wood, 20 iron and 15 tools. Construction takes 25 seconds. Recruitment charges the full cost when a request enters the FIFO queue. Canceling returns the full cost of any unit that has yet to spawn. Demolition automatically refunds outstanding requests. Training pauses while the Barracks is disconnected or upgrading. Levels 2 and 3 apply the documented 1.5× and 2× speed multipliers to remaining training work. Recruits use no population capacity or recurring stock.

A completed unit uses the first free, walkable cardinal exit with an open adjacent tile leading away from the Barracks. Exits are checked in stable map order. When all exits are blocked the finished request stays at the head of the queue and retries on later ticks.

Click a friendly unit or drag a selection box. Right-click the map to move or an enemy to attack. Choose Attack-move or press **A**, then click a destination. The left arrow pans west while units are selected. Explicit movement suspends automatic targeting until arrival. A failed retreat clears the old attack and holds position. The camera and construction controls continue to work while the simulation is paused.

Headless A* finds paths on the logical grid. Continuous movement follows tile-center waypoints, rejects diagonal corner cutting, and stays outside blocked terrain, foundations, and other footprints. Units receive distinct nearby destinations and keep a minimum separation. Placement and demolition invalidate paths. Units travel through both claimed and unclaimed land. The shared depth sort uses unit feet alongside building footprint depth. Unit shapes, health bars, destination rings, and brief hit highlights provide feedback.

Mobile units detect hostiles at eight tiles and fire at their individual Euclidean ranges. This shared detection distance lets shorter-range defenders react before longer-range weapons can damage them indefinitely. Acquired targets have a one-tile retention margin to prevent pursuit from restarting at the detection boundary. Debug sentries shoot within weapon range and stay stationary. Mobile units approach moving targets, retry blocked explicit attacks, and skip unreachable automatic targets temporarily. Shots resolved in the same tick can trade kills. Weapon rules use distance and cooldown. Terrain affects movement and does not block shots. Combat tracks ownership independently of visuals and counts recruits, enemies defeated, units lost and damage dealt.

Choose **Combat sandbox** from the main menu to load an isolated training match with three friendly units, three stationary hostile units, and extra recruitment stock. **Start peaceful match** starts the normal Frontier Basin game with standard stock and distant nests. Rocket launch is the victory condition in both modes. See [Aliens and defence](ALIENS.md) for building combat and local threats.

## Combat trials

The seeded matchup tests use a flat grid with the two opponents initially eight tiles apart. Each pair runs with the explicit attack order on both sides in separate trials. The defender uses mobile automatic engagement. Times include approach at the configured movement speeds.

| Favored class | Opponent | Win time with explicit order / with auto-response | Winner HP | Recruitment trade-off |
|---|---|---:|---:|---|
| Infantry | Anti-armored | 8.4s / 8.6s | 60/100 both | Infantry costs 5 weapons and zero chips versus 10 weapons and 10 chips. |
| Armored | Infantry | 3.6s / 3.4s | 290/300 and 295/300 | Armored costs 15 weapons and 5 chips versus 5 weapons and zero chips. |
| Anti-armored | Armored | 15.4s / 15.4s | 27.5/140 both | Anti-armored saves 5 weapons and costs 5 extra chips. |

Infantry's speed closes the anti-armored range advantage, but it takes damage on approach. Armored wins its favorable duel with a large health margin and costs substantially more weapons. Anti-armored's six-tile range gives it a head start against armored, and its narrow win is sensitive to starting distance and support. In a same-class infantry exchange starting at range, both units died on the tenth volley. Mixed tests exercised attack-move, retreat, and shared targeting. Spawn and movement tests exercised resource shortfalls, blocked exits and rerouting around a construction site.

The unit seed stats, prices, and multipliers were retained. An earlier per-class detection rule let an anti-armored attacker defeat infantry without drawing a response. The shared detection range corrected that behavior in the measured mobile trials. These are controlled unit comparisons. Army-size efficiency, terrain-dependent fights, and cost-adjusted balance against alien threats still need playtesting.

## Verification

- `npm ci`, `npm run typecheck`, `npm test` (74 tests), and `npm run build` passed. Vite reported its Phaser bundle-size warning, about 353 kB gzipped.
- The production UI passed recruitment, queue cancellation, single and drag-box selection, right-click movement, attack-move, retreat, and a return to a peaceful match in Chromium 156. A separate full browser run won without constructing a Barracks at 28:03. The harness used normal input and accelerated frame timestamps. Chromium reported zero browser errors.
- All four Milestone 5 simulation benchmarks retained their victory times and recruited zero units. The horizontal route took 28:03, compact 28:14, mixed 29:32, and optimized level 1 took 17:57.
