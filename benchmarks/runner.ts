import { TICKS_PER_MINUTE } from '../src/sim/clock';
import { RESOURCES, type Stock, type Resource } from '../src/sim/inventory';
import type { Command, World } from '../src/sim/world';

export function createRunner(world: World) {
  const actions: { tick: number; command: Command; stock: Stock; remaining: Stock }[] = [];
  const paybacks: {
    id: number; goal: string; start: number; initialBatches: number; baselineRate: number; units: number; ticks?: number;
  }[] = [];
  const tickTimes: number[] = [];
  function snapshot() {
    return {
      ...world.statistics(), populationMilestones: world.population(), production: world.productionOverview(),
      notifications: world.notifications(), units: world.units(), rocket: world.rocketView(),
      buildingStatus: world.listBuildings(),
    };
  }
  const timeline = [snapshot()];
  function submit(command: Command): number {
    const stock = world.stock();
    const result = world.execute(command);
    if (!result.ok) throw new Error(`At tick ${world.tick}, ${JSON.stringify(command)} failed: ${result.issue}`);
    actions.push({ tick: world.tick, command, stock, remaining: world.stock() });
    return result.id;
  }

  function watchPayback(id: number, goal: string, units: number, baselineRate = 0) {
    paybacks.push({
      id, goal, units, baselineRate, start: world.tick, initialBatches: world.building(id)?.production?.batches ?? 0,
    });
  }

  function until(condition: () => boolean, objective = 'next objective', budget = 90 * TICKS_PER_MINUTE) {
    const deadline = world.tick + budget;
    while (!condition()) {
      if (world.tick >= deadline) throw new Error(`Strategy stalled while ${objective} at tick ${world.tick} (stock: ${JSON.stringify(world.stock())})`);
      if (world.ended) throw new Error(`Match ended before the next objective at tick ${world.tick}`);
      const start = performance.now();
      world.step();
      tickTimes.push(performance.now() - start);
      if (world.tick % 100 === 0) timeline.push(snapshot());
      for (const payback of paybacks) {
        if (payback.ticks !== undefined) continue;
        const batches = world.building(payback.id)?.production?.batches ?? 0;
        const elapsed = world.tick - payback.start;
        const baseline = Math.floor(elapsed * payback.baselineRate / TICKS_PER_MINUTE);
        if (batches - payback.initialBatches - baseline >= payback.units) payback.ticks = elapsed;
      }
    }
  }

  function report() {
    const spent = { military: {} as Partial<Record<Resource, number>>, defence: {} as Partial<Record<Resource, number>> };
    for (const { command, stock, remaining } of actions) {
      const category = command.type === 'recruit' || (command.type === 'place' && ['armory', 'barracks'].includes(command.building))
        ? 'military' : command.type === 'repair' || (command.type === 'place' && command.building === 'defenceTower')
          ? 'defence' : undefined;
      if (!category) continue;
      for (const resource of RESOURCES) {
        const debit = stock[resource] - remaining[resource];
        if (debit > 0) spent[category][resource] = (spent[category][resource] ?? 0) + debit;
      }
    }
    const times = tickTimes.slice().sort((a, b) => a - b);
    const percentile = (fraction: number) => times[Math.floor((times.length - 1) * fraction)] ?? 0;
    return {
      pathSearches: world.pathSearches,
      outcome: world.won ? 'victory' : world.lost ? 'defeat' : 'checkpoint', final: snapshot(),
      actions, paybacks, spent, timeline,
      idleCommandGaps: actions.slice(1).flatMap((action, index) => {
        const previous = actions[index]!;
        const ticks = action.tick - previous.tick;
        return ticks < TICKS_PER_MINUTE ? [] : [{ start: previous.tick, end: action.tick, ticks }];
      }),
      tickMilliseconds: { samples: times.length, median: percentile(.5), p95: percentile(.95), p99: percentile(.99), max: times.at(-1) ?? 0 },
    };
  }

  return { submit, watchPayback, until, report };
}
