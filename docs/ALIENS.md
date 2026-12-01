# Milestone 7 aliens and defence

Frontier Basin has three fixed nests. The east nest guards iron, the west nest contests water, and the southern nest guards silicon. Their footprints block movement and construction while intact. A connected Hub or Geo Scanner discovers a nest by scanning at least one of its footprint tiles. Select a known nest to see health, aggression radius, the fixed garrison composition, live defender count, and reward. A purple ring shows the selected aggression zone. Build previews warn about known threat overlap. Troops make nearby hostile units visible while underground geology remains subject to scanning.

| Nest | Garrison | HP | One-time reward |
|---|---|---:|---|
| East, small | 3 infantry | 300 | 30 rations and 20 iron |
| West, medium | 3 infantry, 2 armored, 1 anti-armored | 600 | 60 iron and 30 silicon |
| South, large | 5 infantry, 4 armored, 3 anti-armored | 1,000 | 120 iron and 80 silicon |

Defenders acquire intruders within six tiles of the nest. A defender can retaliate against a ranged attacker, and a hit on the nest alerts its garrison. Movement paths stay within ten tiles of the nest. Defenders return to their spawn positions after losing their target, with a nearby fallback when the original tile is blocked. Each fallen defender has a 30-second respawn slot tied to its original class. Destroying a nest removes its footprint and grants the reward once. Surviving defenders keep guarding their old positions with the same leash. Their slots never respawn. Individual unit kills yield no stock.

Defence Towers cost 10 wood, 25 iron, and 15 tools and take 20 seconds on a 1×1 footprint. Their three levels have 400, 650, and 1,000 maximum HP, 20, 35, and 55 damage every second, and ranges of five, six, and seven tiles. They are armored and use the existing counter system on attack and defence. Towers prioritize hostile units in range before nests, and stop firing while inactive or upgrading. They have no running costs.

Ordinary buildings and foundations have 300 HP, Hubs have 800, and the Spaceport has 1,000. Upgrading preserves current HP while changing the cap when applicable. Repair restores a completed structure for one iron per 25 missing HP and one tool per 50 missing HP, rounded up separately. A building must spend five seconds without damage and have no hostile currently engaging it in weapon range. Destruction cancels construction, upgrades and queued recruitment without refunds, invalidates paths, and removes production and population. Claim loss preserves scans and unlocked milestones and removes fertility from lost tiles.

Destroying the original Hub ends the match. Every tick resolves combat before construction, training, and rocket progress. A launch command accepted before the next tick ends the match immediately. If lethal damage has already resolved, the command is rejected and the defeat results remain final. Nests can survive a rocket victory. The Combat sandbox retains its separate sentry exercise and stock.

## Measured routes

All routes use the default economy and actual simulation commands via `tests/fixtures/economic-run.ts`. Building and Hub counts include the original Hub. The extraction checkpoint is three minutes after the mine completed.

| Route | Victory or checkpoint | Population | Claimed tiles | Hubs / buildings / upgrades | Military or defence | Units / buildings lost | Nests cleared / rewards |
|---|---:|---:|---:|---|---|---|---|
| Peaceful horizontal | 28:03 victory | 0 | 479 | 4 / 18 / 0 | None | 0 / 0 | None |
| Compact vertical | 28:14 victory | 110 | 289 | 2 / 24 / 8 | None needed | 0 / 0 | None |
| Military expansion | 25:43.1 victory | 0 | 468 | 4 / 22 / 0 | One Armored, one Armory, one Barracks later demolished | 0 / 0 | East / 20 iron and 30 rations |
| Defended extraction | 21:06 checkpoint | 0 | 468 | 4 / 22 / 0 | Two level-1 towers and one mine repair | 0 / 0 | None |

- **Horizontal.** Follow the northern benchmark. Iron remains the main bottleneck. The second mine produces five iron 50 seconds after purchase. [Original build order](PLAYTHROUGH.md)
- **Compact.** Stay clear of nests and use the local silicon seam. Tools and chips gated the late purchases. The Forestry upgrade produced 15 extra wood in 1:29.6 and the Iron Mine upgrade produced 20 extra iron in 1:51.2. [Vertical benchmarks](VERTICAL.md)
- **Military.** The optimized opening funded an eastern foothold and Armory. The expedition waited on iron for the Barracks and weapons for the Armored unit. The Armored unit deployed at 15:39, cleared the nest by 16:29.1, and the contested mine was placed at 18:23.1. The reward offsets part of the expedition, and the contested mine banks its five embodied tool iron in 50 seconds. Tools and chips gated the later rocket stages. The reward alone does not cover infrastructure or the unit's 15 weapons and five chips.
- **Defended extraction.** Claim the mine from the northern flank. Build towers at (66, 47) and (66, 49), just outside nest range. The mine produced 30 iron across three minutes, with 26 hostile casualties recorded through the checkpoint, one mine repair, and the nest still at full health. Wood delayed the approach Hubs, then tools and iron delayed the towers. The pair costs 50 direct iron plus 30 iron embodied in tools. At ten iron per minute the mine needs at least eight producing minutes to recover that defence investment, before counting repair, wood, or the Hubs.

The mixed benchmark still wins at 29:32 and optimized level 1 at 17:57. The compact route covers 190 fewer claimed tiles than the original horizontal route. A controlled trial showed that one nearby tower could clear the small drill nest while an equal-cost tower outside coverage left an exposed scanner to be destroyed. Concentrated coverage helps, but placement matters. Three distant towers failed to keep the contested mine alive. Two overlapping towers succeeded.

Against the small infantry garrison, one Armored unit cleared the nest without losses while three Infantry failed to clear it in the same 70-second trial. Both armies cost 15 weapons. The Armored unit also costs five chips, and consumes five rations versus 30 for the Infantry group. A tower built within reach of the exposed small drill nest cleared it, while a tower rushed into the mixed medium garrison died before completing. These trials show where tower creep works and where it fails. Broader wave and army balance remains Milestone 8 work.

## Balance adjustments

The east nest moved from (70, 49) to (61, 51), and its iron deposit from (74, 48) to (64, 50). The original eastern trial needed four eastward Hubs and won in 39:22 with four recruits. The revised approach uses two eastward Hubs. An early anti-armored defender also killed the exposed mine before the north-side towers could protect it. The east now uses an infantry garrison, leaving mixed and anti-armored garrisons in the west and south. The changes preserve the northern opening and all previously recorded economic times. Tower and unit statistics, economic prices, and rocket costs remain as documented.

## Verification

- `npm ci`, type checking, all 90 tests, and the production build passed. Vite reported its Phaser bundle-size warning, about 357 kB gzipped.
- Chromium 156 replayed fresh peaceful and military routes through the production UI using accelerated frame timestamps. Stocks matched the headless commands. The runs reached rocket victory at 28:03 and tick 15,431 (25:43.1), respectively. The military replay scouted the nest, recruited and commanded the Armored unit, and received the one-time reward before launching.
- Chromium defence test maps exercised discovery, threat warnings, tower placement and upgrades, building damage and destruction, repair eligibility and payment, defeat, and restart. These fixtures use closer hostile nests and extra starting stock to reach those states through ordinary UI controls. The production map and defaults are separate. No browser errors were reported.
