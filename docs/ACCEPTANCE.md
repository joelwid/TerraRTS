# TerraRTS v0.1 acceptance

This report follows [TESTING.md](TESTING.md). Simulation evidence covers reproducible inputs on Frontier Basin plus controlled fixtures for failure states and combat. The benchmark report gives timing, economy and balance results.

| Requirement | Verification |
| --- | --- |
| Projection roundtrip and fixed-map validity | `isometric.test.ts` and `map.test.ts` |
| Exact deposit ID and footprint, fertile farm footprint, overlapping occupancy | `economy.test.ts` exact deposit and farm tests, `construction.test.ts` placement and simultaneous reservation tests |
| Claim overlap and loss, persistent scan and fertility, reclaim | `construction.test.ts` overlap, chain disconnect and permanence tests. `economy.test.ts` suspends and resumes production. Benchmark K reconnects the Silicon Mine and launches. |
| Atomic costs, refunds, no negative resources, simultaneous purchases | `construction.test.ts`, `economy.test.ts`, `vertical.test.ts`, `military.test.ts` and `rocket.test.ts` cover affordability, cancellation reuse, rounding, simultaneous reservations and deterministic scarce-input allocation. |
| Shortage, manual pause, automatic resumption and deterministic production | `economy.test.ts` and benchmark J |
| Population thresholds and persistence, sequential upgrades and timing | `vertical.test.ts` exercises all four thresholds and interrupted, cancelled and unaffordable upgrades. Compact browser replay checks level-2 upgrades, cancellation and refund. |
| Recruitment, cancellation, blocked spawning and territory loss | `military.test.ts` covers payment and queue cancellation, training suspension and reopening an exit. |
| Pathfinding, obstacle changes and selection | `military.test.ts` exercises new construction, removed footprints and group orders. Military browser replay drag-selects the recruit and sends an attack-move order. |
| Damage matrix and all three unit classes | `military.test.ts`, cost-adjusted army matchups and stress queues |
| Local alien attacks, respawns, nest reward once | `aliens.test.ts` local pursuit, leash, respawn and reward tests. Military UI and benchmark F verify clearing and reward. |
| Defence and repair | `aliens.test.ts` covers range, repair eligibility and exact debit. Benchmarks F/G compare clearing and holding the eastern site. |
| Destruction during construction, upgrading and recruitment | `aliens.test.ts` covers combat removal of construction, paid upgrade work, Barracks and queued units. |
| No discovery leak | `construction.test.ts` and `aliens.test.ts` verify deposits, nest locations and occupancy are absent from unscanned tile knowledge. The new minimap and overlays read only public tile and nest views. |
| Fresh bootstrap and all eight resources | `economy.test.ts` constructs and runs all eight producers with the normal opening stock, including the wood, iron and tools bootstrap. |
| All 15 buildings | The eight producers are covered by economy tests. Hub, Terraformer and Scanner are covered by construction tests, Residence by vertical tests, Barracks by military tests, Defence Tower by alien tests and Spaceport by rocket tests. |
| Rocket stage order, win and loss stop time | `rocket.test.ts` covers invalid stages, exact payment and launch. `military.test.ts` verifies post-launch movement freeze. `aliens.test.ts` covers original-Hub destruction, defeat precedence and restart. |
| Pause, speed equivalence and state reset | `clock.test.ts`, `rocket.test.ts`, `vertical.test.ts`, `military.test.ts`, `aliens.test.ts` and browser match controls |
| Headless runner shares rules and catches stalls | `benchmark.test.ts` exercises rejected commands, a bounded stalled objective, new strategy victories and trace data. `npm run benchmark` runs the earlier routes, new routes, army trials and stress profile. |
| Target victory times, significant waits and payback, recoverability | [Balance report](BALANCING.md). Normal mixed and compact matches are within 20–30 minutes; the economic rush is within 15–20 minutes. The finite set of recovery scenarios cannot establish that every conceivable opening can recover. |

## Production browser verification

Playwright drove the actual Chromium 156.0.8078.79 mouse, keyboard and DOM controls. Replays accelerated frame timestamps and compared simulation ticks and stocks against the headless orders. Timing below is in simulation time.

| Check | Result |
| --- | --- |
| Peaceful original horizontal victory | Rocket launched at 28:03. Checked camera, tile selection, placement messages, each rocket stage, frozen post-win clock, results and restart. |
| Compact upgraded victory | Rocket launched at 28:14 with 110 population and eight upgrades. Checked upgrade preview, pause, cancellation refund, stocks and results. |
| Military expansion victory | Rocket launched at 25:43.1 after recruiting Armored through the Barracks UI, drag-selection, attack-move and small nest destruction. |
| Defensive extraction | Mine remained operational at tick 12,660 with two towers, one repair and a surviving eastern nest. UI stocks matched the three-minute headless observation. |
| Defeat and restart | Separate test build of the production app used a nearby-nest drill map to destroy the original Hub. Defeat dialog rendered and **Play again** reset the clock to zero. The shipped map remains Frontier Basin. |
| Map tools and layout | Version, opening guidance, minimap click and keyboard navigation, building categories and tooltips, and all six overlay toggles passed. Checked 780×600 in a replay and 1024×768, 1280×720, 1366×768, 1660×1000 and 1920×1080 across browser checks. Map-tool clicks left the game selection unchanged. |
| Errors | Passing runs captured no page exceptions or console errors. An initial drill navigation ran before its preview server started and was rerun against the running server. |

`npm ci` succeeded with a writable npm cache under `/tmp`. Type checking, all 95 tests and the production build passed. Vite produced 1,291.13 kB JavaScript (359.62 kB gzip), 5.91 kB CSS (1.86 kB gzip), and 7.24 kB HTML (2.30 kB gzip). The Phaser dependency is about 1.2 MB minified on its own. Splitting required engine code into an additional startup request would not remove the transfer or initialization cost. The existing Vite chunk-size warning remains.

## Browser performance

Environment was Debian 13, Chromium 156.0.8078.79, virtual AMD EPYC 9V74, two-CPU quota and 8 GiB memory limit. Chromium used software WebGL through SwiftShader. This setup provides a reproducible smoke environment; results do not establish typical desktop GPU performance.

A concurrent run sampled 120 actual animation-frame intervals per configuration. At 1366×768 it measured 4.94 FPS with a 483 ms p95 frame interval. At 1920×1080 with all overlays visible it measured 1.36 FPS with a 1,900 ms p95. After five restarts at that resolution it measured 1.49 FPS with a 1,300 ms p95, and 11.6 MB of used JavaScript heap. Time from navigation through starting the first match was 8.61 s during that loaded run. These measurements exposed software-rendered frame pacing under contention. Smooth performance on representative desktop hardware remains open.

Chromium's Canvas fallback was also measured with WebGL disabled. For 35 actual frame intervals per configuration it held about 60 FPS and a 16.7 ms p95 at 1366×768, at 1920×1080 with all overlays, and after five restarts. Startup through first match was 1.52 s and the final used JavaScript heap was 12.2 MB. A second Canvas run captured 45 actual frame intervals at tick 15,740 in the compact upgraded match. It measured 60 FPS, a 16.7 ms p95 and 9.4 MB used JavaScript heap. The match then launched successfully. These results apply to the fallback on the virtual host. See [BALANCING.md](BALANCING.md#simulation-performance) for headless tick and pathfinding measurements.

A separate SwiftShader run without other browser sessions measured 7.29 FPS at 1366×768 and 3.49 FPS at 1920×1080 with all overlays enabled. The p95 frame intervals were 300 ms and 483.2 ms respectively. The five-restart sample held 3.49 FPS with a 516.6 ms p95 and 13.9 MB used JavaScript heap. Startup took 5.79 s. An experimental terrain chunk cull moved a second A/B run from 6.75 to 7.09 FPS at the opening resolution and from 3.93 to 3.58 FPS with overlays. That result showed no consistent benefit, so the production renderer keeps its existing cached terrain chunks. Hardware-accelerated desktop profiling remains the open release gate.
