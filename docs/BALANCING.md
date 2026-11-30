# Milestone 8 balance and benchmarks

Run `npm run benchmark` from a clean install. Pass an output path to retain the JSON, for example `npm run benchmark -- /tmp/terrarts-benchmarks.json`. The build orders are in [economic-run.ts](../benchmarks/economic-run.ts). The runner executes commands through `World.execute` and samples the shared simulation every 100 ticks. It records stock before and after each command, production, population unlocks, territory, units, losses, events and the final snapshot. A rejected command fails the scenario immediately. A bounded wait records the objective and final stock when no route to the next scripted action is found. This is a stall detector, rather than a proof of global resource reachability.

## Economy

| Route | Milestone 7 baseline | Final | Population / milestones | Claimed tiles / Hubs | Buildings / upgrades | Principal shortfalls | Longest gap between orders |
| --- | ---: | ---: | --- | ---: | ---: | --- | ---: |
| A Economic rush | 17:57 | 17:57 | 0 | 289 / 2 | 17 / 0 | Wood, tools, iron | 2:00 |
| B Mixed development | 29:32 | 29:32 | 50 / 50 | 381 / 3 | 24 / 1 | Wood, tools, iron | 3:00 |
| C Horizontal expansion | 28:03 | 28:03 | 0 | 479 / 4 | 18 / 0 | Wood, tools, iron | 3:00 |
| D Compact vertical | 28:14 | 28:14 | 110 / 50, 100 | 289 / 2 | 24 / 8 | Wood, tools, chips | 2:00 |
| E Earlier vertical timing | — | 23:14 | 50 / 50 | 289 / 2 | 25 / 1 | Wood, tools, iron | 2:00 |
| F Military expansion | 25:43.1 | 25:43.1 | 0 | 468 / 4 | 22 / 0 | Wood, tools, iron, weapons, chips | 2:00 |
| G Defended extraction | 30 iron, one repair | 30 iron, one repair at 21:06 | 0 | 468 / 4 | 22 / 0 | Wood, tools, iron | 2:06.3 |
| H Peaceful victory (same build order as D) | 28:14 | 28:14 | 110 / 50, 100 | 289 / 2 | 24 / 8 | Wood, tools, chips | 2:00 |
| I Poor opening recovery | — | 18:14 | 0 | 289 / 2 | 17 / 0 | Wood, tools, iron | 2:10 |
| J Shortage and interruption | — | 18:20 | 0 | 289 / 2 | 17 / 0 | Wood, tools, iron | 2:11 |
| K Hub loss and reclamation | — | 19:27 | 0 | 289 / 2 | 17 / 0 | Wood, tools, iron | 2:00 |

Victory rows use simulation time, and G uses the end of a three-minute producing observation. H separately checks that the compact route never recruits or buys defence. I spends on a redundant early scan, J interrupts tool production and then resumes it, and K demolishes the northern Hub and reclaims the disconnected Silicon Mine. No enemy building or unit losses occurred in these eleven runs. Voluntary demolitions appear in the command history. F destroys one nest for 20 iron and 30 rations. The other scenarios earn no nest reward.

The earlier vertical route keeps the southern agricultural opening and rushes 50 population for the Forestry upgrade. It skips four Residence upgrades and the push to 100 to buy a parallel Factory sooner. It saves five minutes and uses half the Hubs of the original horizontal run. The first Forestry upgrade pays back its 15 wood in about 1:30 of elapsed time from purchase. The first Iron Mine upgrade in the 100-population route repays the iron embodied in its 20 tools after about 1:51. A second level-1 mine repays the iron embodied in its five tools after about 0:50, excluding Hub, wood, logistics and opportunity costs. These are single-resource paybacks measured from purchase, including pauses and build time. Recruitment and recovery waits are included in the full JSON.

Five level-1 Residences alone need 100 wood, 50 tools, 100 rations and 100 water. Rations and water therefore pay for housing and force a production detour. Rations also fund recruiting, and water is a stage input. Iron competes directly with tools, weapons and the rocket. Silicon and chips are needed for launch, and chips also compete with Armored and Anti-armored recruitment. Armories, Barracks, towers and scouting earn their keep on contested routes but purchase little additional throughput when the inner deposits suffice. The connected inner iron and silicon make the early L1 rush faster than paying for early population. The 23:14 route gets the population benefit in an ordinary-duration match. The longer 100-population route is useful when having more level-2 unlocks or using less land is valuable. There is insufficient evidence that the rates or thresholds need a global adjustment.

The map, all costs, unit definitions, production rates, population thresholds and revised rocket costs retain the Milestone 7 values. See [ECONOMY.md](ECONOMY.md), [MILITARY.md](MILITARY.md), [ALIENS.md](ALIENS.md) and the checked-in JSON definitions. The before/after change in the table comes from routing only.

## Military and contested sites

The eastern nest has three Infantry defenders and is deliberately susceptible to Armored. One Armored unit earns 20 iron and 30 rations without a loss on the measured route. Its nominal kit costs 15 weapons, five chips and five rations. Including the Armory and Barracks, the route debits 40 wood, 35 iron, 25 tools, five rations, five chips and 15 weapons before refunds. Military victory takes 7:46.1 longer than the economic rush, though the expedition claims an eastern mine. A same-weapons test in `aliens.test.ts` finds that three Infantry fail to clear the little nest. They also cost more rations and use zero chips, which matters early in the economy.

The two-tower defence and repair debit 20 wood, 55 iron and 33 tools before the mine's setup cost. Thirty iron at the checkpoint leaves the direct iron cost underpaid by 25. Continuous protected production would need at least another 2:30 to cover that iron alone, plus the tool cost and any additional repairs. Defence is a way to hold ground, with a clear trade-off against clearing the nest or reaching peaceful iron. The medium nest's six defenders destroy a lone tower in direct range in the reproducible tower test. A controlled trial with one unit of each class, the same approach and each authored garrison cleared the small nest, left 405 HP on the medium nest and left the large nest at its original 1,000 HP. The large nest's 12 defenders prevented that small mixed party from doing any structure damage. A risk-free tower advance across every nest was not established. L2 tower tests confirm increased range and health, at the cost of upfront materials and a shutdown during the upgrade. Compact geometry can let the same coverage protect more buildings.

Army comparisons use the real projectile-free combat rules in a bounded open-field drill. Costs are reported as resource vectors because rations, weapons and chips are not interchangeable inventory. The stress fixture uses the real map and generous starting stock to concentrate combat, queue, pathfinding, build and upgrade activity. Its timing is a performance measurement independent of economic viability.

The open-field trials ran each lineup from both sides. Two Armored cost 30 weapons, 10 chips and 10 rations. Two Anti-armored cost 20 weapons, 20 chips and 10 rations. Six Infantry cost 30 weapons and 60 rations. One of each costs 30 weapons, 15 chips and 20 rations. Armored beat Infantry, Anti-armored beat Armored and Infantry beat Anti-armored from either side. The mixed lineup beat all three in this drill, losing two units against Infantry and losing none against the other lineups. Anti-armored remain valuable against Armored despite the high chip opportunity cost. Infantry provide a chip-free counter and inexpensive reinforcement in weapons, but six Infantry have a large ration bill. The matchup evidence supports keeping the current counter matrix.

## Simulation performance

The saved [benchmark results](../benchmarks/results.json) contain the exact baseline ticks and final measurements. Normal strategy p95 tick times in the measured release run were 0.068–0.107 ms. The routes performed roughly 28,000–47,000 path searches each, including local alien guard activity on peaceful runs.

The 18-unit stress case used three simultaneous recruitment queues, eight concurrent upgrades, dense housing, connected Hubs, overlapping towers and combat on the fixed map. It reached tick 2,036 with 5,175 path searches, one cleared nest and one lost building. Indexing occupied unit cells once per path search replaced a unit traversal for every expanded tile. A/B runs of the same stress case on the same host retained the exact tick, path count, military statistics and rewards.

| Run | Wall time | Median tick | p95 tick | p99 tick | Slowest tick |
| --- | ---: | ---: | ---: | ---: | ---: |
| Per-tile occupancy traversal | 19.06 s | 0.069 ms | 1.398 ms | 277.072 ms | 684.732 ms |
| Indexed occupancy per search | 3.05 s | 0.066 ms | 0.896 ms | 45.302 ms | 91.412 ms |

The p99 spikes still matter when several units replan in the same tick. The benchmark reports search counts and tick time separately because commands can also run path searches.

## F-002 Forestry construction cost

With Forestry priced at five tools, the existing build orders produced these timings. The milestone tables above record the v0.1 runs.

| Scenario | v0.1 | F-002 |
|---|---:|---:|
| A Economic rush | 17:57 | 17:38 |
| B Mixed development | 29:32 | 29:32 |
| C Horizontal expansion | 28:03 | 28:02 |
| D Compact vertical | 28:14 | 27:56.8 |
| E Earlier vertical timing | 23:14 | 22:34 |
| F Military expansion | 25:43.1 | 24:45.1 |
| G Defended extraction checkpoint | 21:06 | 20:34 |
| H Peaceful victory | 28:14 | 27:56.8 |
| I Poor opening recovery | 18:14 | 17:55 |
| J Shortage recovery | 18:20 | 18:08 |
| K Territory recovery | 19:27 | 19:08 |

Ten routes launched successfully. Defended extraction produced 30 iron with one repair and the nest still active.
## F-001 v0.2 benchmark

The figures above record v0.1. After F-001, all ten launch scenarios still reached victory. The defended extraction scenario retained its three-minute observation window and yielded 60 iron with one repair and an active nest. The military expansion took 13:19.1, including movement, combat and an extraction observation window measured in ordinary simulation ticks.

| Route | v0.1 | F-001 at 1× |
| --- | ---: | ---: |
| Economic rush | 17:57 | 8:58.5 |
| Mixed development | 29:32 | 14:46 |
| Horizontal expansion | 28:03 | 14:01.5 |
| Compact vertical and peaceful victory | 28:14 | 14:07 |
| Optimized vertical | 23:14 | 11:37 |
| Military expansion | 25:43.1 | 13:19.1 |
| Defended extraction checkpoint | 21:06 | 12:03 |
| Poor opening recovery | 18:14 | 9:07 |
| Shortage recovery | 18:20 | 9:25 |
| Territory recovery | 19:27 | 9:43.5 |

The inner Iron Mine paid back five embodied iron in 25 seconds. The compact route's Forestry and Iron Mine upgrades produced their marginal payback in 44.8 and 55.6 seconds. The army and nest comparisons retained their previous outcomes. The stress scenario recruited 18 units. See the `f001` entry in [benchmark results](../benchmarks/results.json) for the recorded run.
