import { describe, expect, it } from 'vitest';
import { BUILDINGS } from '../src/data/buildings';
import { loadMap } from '../src/data/map';
import { ROCKET } from '../src/data/rocket';
import { TICKS_PER_MINUTE } from '../src/sim/clock';
import { RESOURCES, STARTING_STOCK, type Cost } from '../src/sim/inventory';
import { Match } from '../src/sim/match';
import type { RocketAction } from '../src/sim/rocket';
import { World } from '../src/sim/world';
import { frontierMap, playEconomicMatch } from './fixtures/economic-run';

const map = loadMap({
  name: 'Flat test range', width: 36, height: 24,
  start: { x: 10, y: 10, width: 3, height: 3 },
  rock: [{ x: 5, y: 11, width: 1, height: 1 }], deposits: [], nestSites: [],
});
const portAnchor = { x: 8, y: 4 };
const rich = { ...STARTING_STOCK, wood: 500, iron: 500, tools: 500, chips: 500 };

function tick(world: World, count: number) {
  for (let i = 0; i < count; i++) world.step();
}

function perform(world: World, action: RocketAction) {
  return world.execute({ type: 'rocketStage', action });
}

function placedPort(world: World, anchor = portAnchor): number {
  const result = world.execute({ type: 'place', building: 'spaceport', anchor });
  if (!result.ok) throw new Error(result.issue);
  return result.id;
}

function paid(before: typeof rich, cost: Cost) {
  return Object.fromEntries(RESOURCES.map((resource) => [resource, before[resource] - (cost[resource] ?? 0)]));
}

describe('rocket milestones', () => {
  it('validates the complete Spaceport footprint and reserves a single site upfront', () => {
    const world = new World(map, rich);
    expect(world.preview('spaceport', { x: 32, y: 20 }).issue).toBe('outside-map');
    expect(world.preview('spaceport', { x: 5, y: 11 }).issue).toBe('unbuildable');
    expect(world.preview('spaceport', { x: 10, y: 10 }).issue).toBe('occupied');
    expect(world.preview('spaceport', { x: 21, y: 17 }).issue).toBe('unclaimed');
    expect(world.preview('spaceport', portAnchor).footprint).toMatchObject({ width: 6, height: 6 });
    const id = placedPort(world);
    expect(world.stock()).toEqual(paid(rich, BUILDINGS.spaceport.cost));
    expect(world.tileAt({ x: 13, y: 9 })?.buildingId).toBe(id);
    expect(world.preview('spaceport', { x: 8, y: 13 }).issue).toBe('spaceport-exists');
    expect(world.execute({ type: 'cancel', id }).ok).toBe(true);
    expect(world.stock()).toEqual(rich);
    expect(world.rocketView().spaceport).toBeUndefined();
  });

  it('requires construction, charges each stage exactly once, and requires an explicit launch', () => {
    const world = new World(map, rich);
    expect(perform(world, 'assembly')).toMatchObject({ issue: 'spaceport-inactive' });
    placedPort(world);
    tick(world, BUILDINGS.spaceport.duration - 1);
    expect(perform(world, 'assembly')).toMatchObject({ issue: 'spaceport-inactive' });
    world.step();
    expect(perform(world, 'preparation')).toMatchObject({ issue: 'wrong-stage' });
    expect(perform(world, 'launch')).toMatchObject({ issue: 'wrong-stage' });
    const before = world.stock();
    expect(perform(world, 'assembly').ok).toBe(true);
    expect(world.stock()).toEqual(paid(before, ROCKET.assembly.cost));
    expect(perform(world, 'assembly')).toMatchObject({ issue: 'wrong-stage' });
    tick(world, ROCKET.assembly.duration - 1);
    expect(world.rocketView().remainingTicks).toBe(1);
    expect(perform(world, 'preparation')).toMatchObject({ issue: 'wrong-stage' });
    world.step();
    const afterAssembly = world.stock();
    expect(perform(world, 'preparation').ok).toBe(true);
    expect(world.stock()).toEqual(paid(afterAssembly, ROCKET.preparation.cost));
    tick(world, ROCKET.preparation.duration);
    expect(world.won).toBe(false);
    expect(perform(world, 'launch').ok).toBe(true);
    expect(world.won).toBe(true);
    expect(perform(world, 'launch')).toMatchObject({ issue: 'match-ended' });
    const stats = world.statistics();
    world.step();
    expect(world.statistics()).toEqual(stats);
  });

  it('preserves stock and progress when an upfront payment cannot be made', () => {
    const world = new World(map, { ...rich, chips: BUILDINGS.spaceport.cost.chips! });
    placedPort(world);
    tick(world, BUILDINGS.spaceport.duration);
    const before = world.stock();
    expect(perform(world, 'assembly')).toMatchObject({ issue: 'insufficient-stock' });
    expect(world.stock()).toEqual(before);
    expect(world.rocketView()).toMatchObject({ next: 'assembly', remainingTicks: 0 });
  });

  it('freezes a disconnected stage, resumes when reclaimed, and discards progress on demolition', () => {
    const world = new World(map, rich);
    const anchor = { x: 16, y: 10 };
    const command = { type: 'place', building: 'hub', anchor } as const;
    const hub = world.execute(command);
    if (!hub.ok) throw new Error(hub.issue);
    tick(world, BUILDINGS.hub.duration);
    const port = placedPort(world, { x: 19, y: 8 });
    tick(world, BUILDINGS.spaceport.duration);
    expect(perform(world, 'assembly').ok).toBe(true);
    tick(world, 10);
    world.execute({ type: 'demolish', id: hub.id });
    const progress = world.rocketView().remainingTicks;
    tick(world, 100);
    expect(world.rocketView().remainingTicks).toBe(progress);
    expect(world.execute(command).ok).toBe(true);
    tick(world, BUILDINGS.hub.duration + 1);
    expect(world.rocketView().remainingTicks).toBe(progress - 2);
    const before = world.stock();
    expect(world.execute({ type: 'demolish', id: port }).ok).toBe(true);
    expect(world.rocketView()).toMatchObject({ next: 'assembly', remainingTicks: 0, spaceport: undefined });
    for (const resource of RESOURCES) {
      expect(world.stock()[resource] - before[resource])
        .toBe(Math.floor((BUILDINGS.spaceport.cost[resource] ?? 0) * BUILDINGS.spaceport.demolitionRefund));
    }
  });
});

describe('match flow', () => {
  it('preserves partial ticks through pause, doubles speed, and restarts from a clean match', () => {
    const match = new Match(frontierMap);
    match.advance(50);
    match.paused = true;
    match.advance(1000);
    expect(match.world.tick).toBe(0);
    match.paused = false;
    match.speed = 2;
    match.advance(25);
    expect(match.world.tick).toBe(1);
    match.advance(500);
    expect(match.world.tick).toBe(11);
    expect(match.world.execute({ type: 'place', building: 'ironMine', anchor: { x: 42, y: 47 } }).ok).toBe(true);
    match.advance(60_000);
    expect(match.world.statistics().produced.iron).toBeGreaterThan(0);
    match.advance(25);
    match.paused = true;
    match.restart();
    expect(match.paused).toBe(false);
    expect(match.speed).toBe(1);
    expect(match.world.listBuildings()).toHaveLength(1);
    expect(match.world.stock()).toEqual(STARTING_STOCK);
    expect(match.world.statistics()).toMatchObject({ tick: 0, buildingsCompleted: 0, produced: { iron: 0 } });
    expect(match.world.rocketView()).toMatchObject({ next: 'assembly', remainingTicks: 0, won: false });
    match.advance(50);
    expect(match.world.tick).toBe(0);
  });

  it('wins a fresh peaceful match within 10–15 minutes using the real economy', () => {
    const { world, actions, waits } = playEconomicMatch();
    expect(world.won).toBe(true);
    expect(world.tick).toBeGreaterThanOrEqual(10 * TICKS_PER_MINUTE);
    expect(world.tick).toBeLessThanOrEqual(15 * TICKS_PER_MINUTE);
    expect(world.statistics()).toMatchObject({ buildingsCompleted: 17, produced: { chips: 45 } });
    expect(actions.every(({ stock }) => RESOURCES.every((resource) => stock[resource] >= 0))).toBe(true);
    expect(waits.find(({ goal }) => goal === 'assembly')?.limiting).toContain('iron');
    const results = world.statistics();
    expect(world.execute({ type: 'demolish', id: world.rocketView().spaceport!.id })).toMatchObject({ issue: 'match-ended' });
    tick(world, TICKS_PER_MINUTE);
    expect(world.statistics()).toEqual(results);
  });
});
