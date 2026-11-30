import { describe, expect, it } from 'vitest';
import { BUILDINGS, type BuildingType } from '../src/data/buildings';
import { loadMap } from '../src/data/map';
import { capacityAt, nextUpgrade, recipeAt } from '../src/data/progression';
import { SimulationClock, TICKS_PER_MINUTE } from '../src/sim/clock';
import type { Point } from '../src/sim/grid';
import { RESOURCES, STARTING_STOCK, type Cost, type Stock } from '../src/sim/inventory';
import { World } from '../src/sim/world';
import { playEconomicMatch, type Strategy } from './fixtures/economic-run';

const map = loadMap({
  name: 'Test settlement', width: 40, height: 32,
  start: { x: 15, y: 15, width: 3, height: 3 }, rock: [], nestSites: [],
  deposits: [
    { id: 'near', resource: 'iron', x: 12, y: 17, width: 2, height: 2 },
    { id: 'far', resource: 'iron', x: 26, y: 17, width: 2, height: 2 },
  ],
});
const rich: Stock = { ...STARTING_STOCK, wood: 2000, iron: 2000, tools: 2000, water: 2000, rations: 2000, chips: 1000 };
const nearMine = { x: 12, y: 17 };

function advance(world: World, ticks: number) {
  for (let i = 0; i < ticks; i++) world.step();
}

function build(world: World, building: BuildingType, anchor: Point): number {
  const result = world.execute({ type: 'place', building, anchor });
  if (!result.ok) throw new Error(result.issue);
  return result.id;
}

function addHomes(world: World, count: number): number[] {
  const ids: number[] = [];
  for (let y = 8; y < 24 && ids.length < count; y++) {
    for (let x = 8; x < 24 && ids.length < count; x++) {
      const location = { x, y };
      if (!world.preview('residence', location).issue) ids.push(build(world, 'residence', location));
    }
  }
  expect(ids).toHaveLength(count);
  advance(world, BUILDINGS.residence.duration);
  return ids;
}

function checkDelta(before: Stock, after: Stock, cost: Cost, direction: number) {
  for (const resource of RESOURCES) {
    expect(after[resource] - before[resource]).toBe((cost[resource] ?? 0) * direction || 0);
  }
}

describe('residence progression', () => {
  it('pays the full stock upfront and grants 10 active population without recurring consumption', () => {
    const world = new World(map);
    const id = build(world, 'residence', { x: 12, y: 13 });
    expect(world.building(id)?.footprint).toMatchObject({ width: 2, height: 2 });
    checkDelta(STARTING_STOCK, world.stock(), { wood: 20, tools: 10, rations: 20, water: 20 }, -1);
    advance(world, 149);
    expect(world.population().current).toBe(0);
    world.step();
    expect(world.population().current).toBe(10);
    const stock = world.stock();
    advance(world, 6000);
    expect(world.stock()).toEqual(stock);
    expect(world.execute({ type: 'demolish', id }).ok).toBe(true);
    expect(world.population()).toMatchObject({ current: 0, peak: 10 });
  });

  it('unlocks 50, 100, 200 and 300 and keeps the unlocks through population loss', () => {
    const world = new World(map, rich);
    const homes = addHomes(world, 5);
    expect(world.population()).toMatchObject({ current: 50, unlocked: [50], next: 100 });
    for (const count of [5, 10, 10]) homes.push(...addHomes(world, count));
    expect(world.population()).toEqual({ current: 300, peak: 300, unlocked: [50, 100, 200, 300], next: undefined });
    for (const id of homes) world.execute({ type: 'demolish', id });
    expect(world.population()).toMatchObject({ current: 0, peak: 300, unlocked: [50, 100, 200, 300] });
    const [home] = addHomes(world, 1);
    expect(world.upgradePreview(home!)?.issue).toBeUndefined();
    expect(world.execute({ type: 'upgrade', id: home!, level: 3 })).toMatchObject({ issue: 'wrong-stage' });
    expect(world.execute({ type: 'upgrade', id: home!, level: 2 }).ok).toBe(true);
    expect(world.population().current).toBe(10);
    advance(world, nextUpgrade('residence', 1)!.duration);
    expect(world.population().current).toBe(25);
    expect(world.execute({ type: 'upgrade', id: home!, level: 3 }).ok).toBe(true);
    advance(world, nextUpgrade('residence', 2)!.duration);
    expect(world.population().current).toBe(50);
    expect(world.upgradePreview(home!)).toBeUndefined();
    expect(world.statistics().upgradesCompleted).toBe(2);
  });

  it('applies the designed milestone groups and production rates', () => {
    expect(['hub', 'terraformer', 'scanner', 'spaceport'].map((type) => nextUpgrade(type as BuildingType, 1)))
      .toEqual([undefined, undefined, undefined, undefined]);
    expect([1, 2, 3].map((level) => capacityAt('residence', level as 1 | 2 | 3))).toEqual([10, 25, 50]);
    for (const type of ['forestry', 'farm', 'ironMine', 'waterTower', 'siliconMine'] as const) {
      expect([recipeAt(type, 1)?.batchesPerMinute, recipeAt(type, 2)?.batchesPerMinute, recipeAt(type, 3)?.batchesPerMinute])
        .toEqual([10, 25, 40]);
    }
    for (const type of ['blacksmith', 'factory', 'armory'] as const) {
      expect([recipeAt(type, 1)?.batchesPerMinute, recipeAt(type, 2)?.batchesPerMinute, recipeAt(type, 3)?.batchesPerMinute])
        .toEqual([5, 12, 20]);
      expect(nextUpgrade(type, 1)?.requiredPopulation).toBe(100);
      expect(nextUpgrade(type, 2)?.requiredPopulation).toBe(300);
    }
    expect(nextUpgrade('forestry', 1)?.requiredPopulation).toBe(50);
    expect(nextUpgrade('farm', 2)?.requiredPopulation).toBe(200);
  });
});

describe('building upgrade transactions', () => {
  it('rejects locked or skipped levels and refunds cancellation exactly once', () => {
    const world = new World(map, rich);
    const id = build(world, 'ironMine', nearMine);
    advance(world, BUILDINGS.ironMine.duration);
    expect(world.execute({ type: 'upgrade', id, level: 2 })).toMatchObject({ issue: 'milestone-locked' });
    addHomes(world, 10);
    const before = world.stock();
    expect(world.execute({ type: 'upgrade', id, level: 3 })).toMatchObject({ issue: 'wrong-stage' });
    expect(world.execute({ type: 'upgrade', id, level: 2 }).ok).toBe(true);
    checkDelta(before, world.stock(), nextUpgrade('ironMine', 1)!.cost, -1);
    expect(world.execute({ type: 'upgrade', id, level: 2 })).toMatchObject({ issue: 'wrong-stage' });
    advance(world, 100);
    expect(world.stock().iron).toBe(before.iron);
    expect(world.productionOverview().gross.iron).toBe(0);
    expect(world.execute({ type: 'cancelUpgrade', id }).ok).toBe(true);
    expect(world.stock()).toEqual(before);
    expect(world.execute({ type: 'cancelUpgrade', id })).toMatchObject({ issue: 'wrong-stage' });
    expect(world.stock()).toEqual(before);
    expect(world.productionOverview().gross.iron).toBe(10);
    advance(world, 29);
    expect(world.stock()).toEqual(before);
    world.step();
    expect(world.stock().iron).toBe(before.iron + 1);
  });

  it('advances upgraded output on fixed ticks and preserves its footprint and manual pause', () => {
    const world = new World(map, rich);
    const id = build(world, 'ironMine', nearMine);
    addHomes(world, 10);
    const clock = new SimulationClock();
    clock.advance(5000, () => world.step());
    const footprint = world.building(id)!.footprint;
    world.execute({ type: 'pauseProduction', id, paused: true });
    expect(world.execute({ type: 'upgrade', id, level: 2 }).ok).toBe(true);
    const before = world.stock().iron;
    clock.speed = 0;
    clock.advance(20000, () => world.step());
    expect(world.building(id)?.upgrade?.remainingTicks).toBe(200);
    clock.speed = 2;
    clock.advance(9950, () => world.step());
    expect(world.building(id)?.upgrade?.remainingTicks).toBe(1);
    clock.advance(50, () => world.step());
    expect(world.building(id)).toMatchObject({ level: 2, footprint, production: { paused: true } });
    expect(world.tileAt(nearMine)).toMatchObject({ buildingId: id, resource: 'iron' });
    expect(world.stock().iron).toBe(before);
    world.execute({ type: 'pauseProduction', id, paused: false });
    advance(world, TICKS_PER_MINUTE);
    expect(world.stock().iron - before).toBe(25);
    expect(world.productionOverview()).toMatchObject({ gross: { iron: 25 }, actual: { iron: 25 } });
  });

  it('freezes disconnected upgrades, restores residence capacity on reclamation and never credits population twice', () => {
    const world = new World(map, rich);
    const anchor = { x: 21, y: 15 };
    const link = build(world, 'hub', anchor);
    addHomes(world, 5);
    advance(world, BUILDINGS.hub.duration);
    const home = build(world, 'residence', { x: 26, y: 15 });
    advance(world, BUILDINGS.residence.duration);
    expect(world.population().current).toBe(60);
    expect(world.execute({ type: 'upgrade', id: home, level: 2 }).ok).toBe(true);
    advance(world, 50);
    world.execute({ type: 'demolish', id: link });
    advance(world, 300);
    expect(world.population().current).toBe(50);
    expect(world.building(home)?.upgrade?.remainingTicks).toBe(150);
    build(world, 'hub', anchor);
    advance(world, BUILDINGS.hub.duration + 149);
    expect(world.population().current).toBe(75);
    advance(world, 200);
    expect(world.population().current).toBe(75);
  });

  it('refunds a pending upgrade fully plus the rounded share of completed investments on demolition', () => {
    const world = new World(map, rich);
    const id = build(world, 'ironMine', nearMine);
    addHomes(world, 30);
    advance(world, 50);
    expect(world.execute({ type: 'upgrade', id, level: 2 }).ok).toBe(true);
    advance(world, 200);
    expect(world.execute({ type: 'upgrade', id, level: 3 }).ok).toBe(true);
    const before = world.stock();
    expect(world.execute({ type: 'demolish', id }).ok).toBe(true);
    for (const r of RESOURCES) {
      const completed = (BUILDINGS.ironMine.cost[r] ?? 0) + (nextUpgrade('ironMine', 1)!.cost[r] ?? 0);
      const refund = Math.floor(completed * 0.75) + (nextUpgrade('ironMine', 2)!.cost[r] ?? 0);
      expect(world.stock()[r] - before[r]).toBe(refund);
    }
    const stock = world.stock();
    expect(world.execute({ type: 'cancelUpgrade', id })).toMatchObject({ issue: 'missing-building' });
    expect(world.stock()).toEqual(stock);
  });

  it('rejects an unaffordable upgrade without partial payment', () => {
    const world = new World(map, { ...rich, tools: 50 });
    const homes = addHomes(world, 5);
    const before = world.stock();
    expect(world.execute({ type: 'upgrade', id: homes[0]!, level: 2 })).toMatchObject({ issue: 'insufficient-stock' });
    expect(world.stock()).toEqual(before);
    expect(world.building(homes[0]!)?.upgrade).toBeUndefined();
  });
});

describe('economic routes', () => {
  it.each(['horizontal', 'compact', 'mixed', 'optimized'] as const)('launches with the %s build order', (strategy: Strategy) => {
    const { world, paybacks } = playEconomicMatch(strategy);
    expect(paybacks.every(({ ticks }) => ticks !== undefined)).toBe(true);
    expect(world.won).toBe(true);
    expect(world.tick).toBeLessThanOrEqual(30 * TICKS_PER_MINUTE);
    const { population, hubs, upgradesCompleted } = world.statistics();
    if (strategy === 'horizontal') {
      expect(world.tick).toBe(16830);
      expect([population, hubs, upgradesCompleted]).toEqual([0, 4, 0]);
    } else if (strategy === 'optimized') {
      expect(world.tick).toBeGreaterThanOrEqual(15 * TICKS_PER_MINUTE);
      expect(world.tick).toBeLessThanOrEqual(20 * TICKS_PER_MINUTE);
      expect([population, hubs, upgradesCompleted]).toEqual([0, 2, 0]);
    } else {
      expect(population).toBeGreaterThanOrEqual(50);
      expect(upgradesCompleted).toBeGreaterThan(0);
    }
    if (strategy === 'compact') expect(hubs).toBe(2);
  });
});
