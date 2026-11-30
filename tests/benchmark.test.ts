import { describe, expect, it } from 'vitest';
import { createRunner } from '../benchmarks/runner';
import { frontierMap, playEconomicMatch } from '../benchmarks/economic-run';
import { World } from '../src/sim/world';

describe('headless benchmark runner', () => {
  it('rejects bad commands and bounds waits that cannot reach their goal', () => {
    const world = new World(frontierMap);
    const runner = createRunner(world);
    expect(() => runner.submit({ type: 'place', building: 'forestry', anchor: { x: -1, y: 0 } }))
      .toThrow('outside-map');
    expect(() => runner.until(() => world.stock().chips > 0, 'saving chips', 2))
      .toThrow('Strategy stalled while saving chips at tick 2');
    expect(runner.report().actions).toHaveLength(0);
  });

  it.each([
    ['vertical', 13540, 50],
    ['poor-opening', 10750, 0],
    ['shortage', 10880, 0],
    ['reclaim', 11480, 0],
  ] as const)('wins with the %s build order and records the route', (strategy, tick, population) => {
    const run = playEconomicMatch(strategy);
    expect(run.outcome).toBe('victory');
    expect(run.final).toMatchObject({ tick, population });
    expect(run.timeline[0]!.tick).toBe(0);
    expect(run.actions.at(-1)?.command).toEqual({ type: 'rocketStage', action: 'launch' });
    expect(run.tickMilliseconds.samples).toBe(tick);
    expect(run.waits.some(({ missingTicks }) => Object.keys(missingTicks).length > 0)).toBe(true);
  }, 15_000);
});
