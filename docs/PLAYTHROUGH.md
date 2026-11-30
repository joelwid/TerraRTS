# Milestone 4 peaceful playthrough

Frontier Basin now supports a complete economic match. The rocket tracker displays the Spaceport, assembly, and launch preparation costs from the opening tick. Use the build menu to place one Spaceport on 36 claimed, empty, buildable tiles. Select each rocket stage from the tracker, then launch after preparation completes.

Payments happen upfront. The Spaceport must be complete and connected to advance a rocket stage. Losing coverage freezes that stage until coverage returns. Demolishing the Spaceport resets the rocket and refunds 75% of the building cost, rounded down per resource. Paid rocket stages are lost. The launch command ends the match and freezes the simulation, timer, and statistics. Results show elapsed simulation time, completed construction, claimed tiles, lifetime production, and remaining stock. Opening the menu suspends time. During manual pause, the colony accepts commands while simulation progress stays frozen.

## Balance comparison

The same build order and stock-management policy completed in **48:33** at the original costs and **28:03** after adjusting the three objective bills. The original objective tied up 625 iron counting direct spend plus the iron needed to make its tools and chips. The revised objective ties up 215 iron by that measure. Both runs kept the same map, starting inventory, building footprints, production rates, and durations. This verifies one peaceful route within the 20–30 minute target. It leaves broader strategy and timing comparisons for later milestones.

| Purchase | Original iron / tools / chips | Revised iron / tools / chips |
|---|---:|---:|
| Spaceport (plus 100 wood) | 100 / 75 / 25 | 35 / 25 / 10 |
| Rocket assembly | 150 / 100 / 50 | 45 / 30 / 20 |
| Launch preparation | 50 / 25 / 50 | 20 / 15 / 15 |

## Build order at revised costs

The fresh run uses the default starting stocks and shares the simulation and commands used in the browser. Coordinates are footprint anchors. Times are simulation time at purchase.

| Time | Command |
|---|---|
| 00:00 | Iron Mine (42, 47), Terraformers (45, 46), (49, 51), and (51, 47), Blacksmith (43, 50) |
| 00:10 | Forestry (42, 42), (45, 50), and (50, 43) |
| 00:37 | Second Blacksmith (49, 41) |
| 03:50 | First expansion Hub (46, 41) |
| 09:50 | Second expansion Hub (46, 35) |
| 10:55 | Second Iron Mine (51, 31) |
| 13:55 | Third expansion Hub (48, 29) |
| 14:55 | Silicon Mine (46, 28) |
| 15:55, 16:57 | Factories (52, 47) and (43, 38), respectively |
| 20:20 | Spaceport (49, 33) |
| 25:03 | Begin rocket assembly |
| 27:33 | Begin launch preparation |
| 28:03 | Launch rocket |

Wood delayed the second Blacksmith by 27 seconds. The first mine supplied 10 iron per minute, shared between construction and tool production. Iron held up the first two Hubs. Tools delayed the third Hub and initial factories. The second mine lifted iron supply to 20 per minute, but iron was still the final missing resource for all three rocket purchases. The two Blacksmiths were paused whenever the next purchase's tool target was met, and the two Factories were paused when its chip target was met. That redirected iron into construction or the next stage. The finished colony had 17 completed projects and 479 claimed tiles. It produced 828 wood, 445 iron, 128 silicon, 190 tools, and 45 chips over the match. It ended with 10 iron, 283 wood, and 83 silicon.

The reproducible headless route lives in `tests/fixtures/economic-run.ts`. It waits for actual production and issues the same placement, production pause, stage, and launch commands available to a player.

## Verification

- `npm ci`, `npm run typecheck`, `npm test` (47 tests), and `npm run build` passed. Tests cover Spaceport placement and cancellation, rocket stage ordering, exact payments, claim loss and recovery, pause, speed, restart, victory freeze, and the full peaceful build order.
- Replayed the full route through the production UI in headless Chromium 156. The harness advanced browser frame timestamps to shorten wall-clock waiting, used the actual 2× simulation clock, and clicked the normal controls for each command. Stocks matched the headless run at every action. Victory appeared at tick 16,830, with matching results. Also verified 1×, keyboard pause, menu suspension and continue, camera zoom, tile selection, and restart from the results. No browser errors were reported.
- Vite reported a size warning for the Phaser-containing bundle, about 345 kB gzipped.
