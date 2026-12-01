import { writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

const strategies = {
  'A Economic rush': 'optimized',
  'B Mixed development': 'mixed',
  'C Horizontal expansion': 'horizontal',
  'D Compact vertical': 'compact',
  'E Optimized vertical': 'vertical',
  'F Military expansion': 'military',
  'G Defended extraction': 'contested',
  'H Peaceful victory': 'compact',
  'I Poor opening recovery': 'poor-opening',
  'J Shortage recovery': 'shortage',
  'K Territory recovery': 'reclaim',
};
const server = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom' });
try {
  const { playEconomicMatch } = await server.ssrLoadModule('/benchmarks/economic-run.ts');
  const reports = [];
  for (const [scenario, strategy] of Object.entries(strategies)) {
    const { world, extraction, ...report } = playEconomicMatch(strategy);
    if (strategy !== 'contested' && !world.won) throw new Error(`${scenario} failed to launch`);
    if (scenario.startsWith('H') && (report.final.military.recruited ||
        report.final.aliens.nestsDestroyed || Object.keys(report.spent.defence).length)) {
      throw new Error('The peaceful route used combat or defence');
    }
    if (strategy === 'contested' && (extraction?.production?.batches !== 60 ||
        report.actions.filter(({ command }) => command.type === 'repair').length !== 1 ||
        report.final.aliens.nestsDestroyed)) {
      throw new Error('Contested extraction did not reach 60 iron with one repair and the nest still active');
    }
    const { tick, population, hubs, buildings, upgradesCompleted } = report.final;
    const seconds = tick / 10;
    const time = `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;
    const limits = [...new Set(report.waits.flatMap((wait) => wait.limiting))];
    console.log(`${scenario} · ${time} · pop ${population} · ${hubs} connected claim buildings · ${buildings} buildings · ${upgradesCompleted} upgrades · ${limits.join(', ')}`);
    reports.push({ scenario, strategy, extraction, ...report });
  }
  const { compareArmies, compareNests, stressBattle } = await server.ssrLoadModule('/benchmarks/combat.ts');
  const armies = compareArmies();
  const nests = compareNests();
  const stress = stressBattle();
  console.log(`Stress · ${stress.final.military.recruited} recruited · ${stress.pathSearches} path searches · p95 ${stress.tickMilliseconds.p95.toFixed(3)} ms/tick`);
  for (const { name, opponent, playerRemaining, opponentRemaining } of armies) {
    console.log(`Combat · ${name} vs ${opponent} · survivors ${playerRemaining}:${opponentRemaining}`);
  }
  for (const { size, cleared, nestHealth } of nests) {
    console.log(`Nest · ${size} · ${cleared ? 'cleared' : `${nestHealth} HP remaining`}`);
  }
  if (process.argv[2]) {
    await writeFile(process.argv[2], JSON.stringify({ strategies: reports, armies, nests, stress }) + '\n');
  }
} finally {
  await server.close();
}
