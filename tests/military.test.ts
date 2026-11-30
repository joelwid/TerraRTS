import { describe, expect, it } from 'vitest';
import { BUILDINGS } from '../src/data/buildings';
import { loadMap } from '../src/data/map';
import { ROCKET } from '../src/data/rocket';
import { UNITS, type UnitType } from '../src/data/units';
import { boxSelection, pickUnit } from '../src/input/selection';
import { SimulationClock } from '../src/sim/clock';
import type { Point } from '../src/sim/grid';
import { STARTING_STOCK, type Stock } from '../src/sim/inventory';
import { Match } from '../src/sim/match';
import { damageMultiplier, Military } from '../src/sim/military';
import { cellAt, centerOf, distance, findPath } from '../src/sim/navigation';
import { World, type Command } from '../src/sim/world';
import { frontierMap } from './fixtures/economic-run';

const map = loadMap({
  name: 'Training field', width: 40, height: 32,
  start: { x: 15, y: 15, width: 3, height: 3 }, rock: [], nestSites: [], deposits: [],
});
const stock: Stock = { ...STARTING_STOCK, wood: 2000, iron: 1000, tools: 1000, rations: 1000, water: 1000, weapons: 200, chips: 300 };
const barracks = { x: 12, y: 11 };

function submit(world: World, command: Command): number {
  const result = world.execute(command);
  if (!result.ok) throw new Error(result.issue);
  return result.id;
}

function step(world: World, ticks: number) {
  for (let i = 0; i < ticks; i++) world.step();
}

function training(world: World, anchor = barracks): number {
  const id = submit(world, { type: 'place', building: 'barracks', anchor });
  step(world, BUILDINGS.barracks.duration);
  return id;
}

describe('recruitment', () => {
  it('validates construction, purchases FIFO once, and cancels full unspawned costs', () => {
    const world = new World(map, stock);
    const id = submit(world, { type: 'place', building: 'barracks', anchor: barracks });
    expect(world.stock()).toMatchObject({ wood: 1975, iron: 980, tools: 985 });
    expect(world.execute({ type: 'recruit', id, unit: 'infantry' })).toMatchObject({ issue: 'barracks-inactive' });
    step(world, 250);
    submit(world, { type: 'recruit', id, unit: 'infantry' });
    const second = submit(world, { type: 'recruit', id, unit: 'armored' });
    expect(world.stock()).toMatchObject({ rations: 985, weapons: 180, chips: 295 });
    step(world, 49);
    expect(world.units()).toHaveLength(0);
    expect(world.recruitmentQueue(id).map(({ remainingWork }) => remainingWork)).toEqual([4, 500]);
    world.step();
    expect(world.units()).toMatchObject([{ type: 'infantry', health: 100 }]);
    expect(world.statistics()).toMatchObject({ population: 0, military: { recruited: 1 } });
    submit(world, { type: 'cancelRecruit', id, recruit: second });
    expect(world.execute({ type: 'cancelRecruit', id, recruit: second })).toMatchObject({ issue: 'missing-recruit' });
    expect(world.stock()).toMatchObject({ rations: 990, weapons: 195, chips: 300 });
    const last = submit(world, { type: 'recruit', id, unit: 'antiArmored' });
    submit(world, { type: 'demolish', id });
    expect(world.stock()).toMatchObject({ rations: 990, weapons: 195, chips: 300 });
    expect(world.execute({ type: 'cancelRecruit', id, recruit: last }).ok).toBe(false);
  });

  it('rejects insufficient stock without partial payment', () => {
    const world = new World(map);
    const id = training(world);
    const before = world.stock();
    expect(world.execute({ type: 'recruit', id, unit: 'infantry' })).toMatchObject({ issue: 'insufficient-stock' });
    expect(world.stock()).toEqual(before);
    expect(world.recruitmentQueue(id)).toHaveLength(0);
  });

  it('waits on a full exit ring, then releases the completed unit when a tile opens', () => {
    const world = new World(map, stock);
    const id = training(world);
    for (const y of [10, 14]) {
      for (let x = 12; x <= 14; x++) submit(world, { type: 'place', building: 'scanner', anchor: { x, y } });
    }
    for (const x of [11, 15]) {
      for (let y = 11; y <= 13; y++) {
        if (x === 15 && y === 12) continue;
        submit(world, { type: 'place', building: 'scanner', anchor: { x, y } });
      }
    }
    submit(world, { type: 'recruit', id, unit: 'infantry' });
    submit(world, { type: 'recruit', id, unit: 'infantry' });
    step(world, 220);
    const [unit] = world.units();
    expect(unit?.position).toEqual(centerOf({ x: 15, y: 12 }));
    expect(world.recruitmentQueue(id)[0]?.remainingWork).toBe(0);
    submit(world, { type: 'orderUnits', ids: [unit!.id], order: { type: 'move', tile: { x: 21, y: 10 } } });
    step(world, 50);
    expect(world.recruitmentQueue(id)).toHaveLength(0);
    expect(world.units()).toHaveLength(2);
    expect(world.units()[0]!.position.x).toBeGreaterThan(20);
  });

  it('retains training progress across territory loss and resumption', () => {
    const world = new World(map, stock);
    const anchor = { x: 21, y: 15 };
    const hub = submit(world, { type: 'place', building: 'hub', anchor });
    step(world, 300);
    const id = training(world, { x: 25, y: 15 });
    submit(world, { type: 'recruit', id, unit: 'infantry' });
    step(world, 15);
    submit(world, { type: 'demolish', id: hub });
    step(world, 300);
    expect(world.recruitmentQueue(id)[0]?.remainingWork).toBe(140);
    submit(world, { type: 'place', building: 'hub', anchor });
    step(world, 184);
    expect(world.units()).toHaveLength(1);
  });

  it('pauses work during upgrades and uses the 1.5× and 2× rates when active', () => {
    const world = new World(map, stock);
    const id = training(world);
    let homes = 0;
    for (let y = 8; y < 24 && homes < 30; y++) {
      for (let x = 8; x < 24 && homes < 30; x++) {
        const anchor = { x, y };
        if (!world.preview('residence', anchor).issue) {
          submit(world, { type: 'place', building: 'residence', anchor });
          homes++;
        }
      }
    }
    step(world, 150);
    expect(world.population().current).toBe(300);
    submit(world, { type: 'recruit', id, unit: 'infantry' });
    step(world, 5);
    submit(world, { type: 'upgrade', id, level: 2 });
    step(world, 100);
    expect(world.recruitmentQueue(id)[0]?.remainingWork).toBe(180);
    step(world, 29);
    expect(world.units()).toHaveLength(0);
    world.step();
    expect(world.units()).toHaveLength(1);
    submit(world, { type: 'upgrade', id, level: 3 });
    step(world, 300);
    submit(world, { type: 'recruit', id, unit: 'armored' });
    step(world, 62);
    expect(world.recruitmentQueue(id)[0]?.remainingWork).toBe(4);
    world.step();
    expect(world.recruitmentQueue(id)[0]?.remainingWork ?? 0).toBe(0);
  });
});

describe('navigation and selection', () => {
  it('routes around static obstacles and prevents diagonal corner cutting', () => {
    const walkable = ({ x, y }: Point) => !(x === 2 && y >= 1 && y <= 3);
    const path = findPath({ width: 5, height: 5 }, { x: 1, y: 2 }, { x: 3.5, y: 2.5 }, walkable);
    expect(path).toBeDefined();
    expect(path?.map(cellAt).some(({ y }) => y === 0 || y === 4)).toBe(true);
    expect(findPath({ width: 2, height: 2 }, { x: 0, y: 0 }, { x: 1.5, y: 1.5 },
      ({ x, y }) => x === y)).toBeUndefined();
  });

  it('replans around a new construction site, distributes group positions, and clears a removed obstacle', () => {
    const world = new World(map, stock);
    const id = training(world);
    submit(world, { type: 'recruit', id, unit: 'infantry' });
    submit(world, { type: 'recruit', id, unit: 'armored' });
    step(world, 350);
    const units = world.units();
    const marker = ({ position }: typeof units[number]) => position;
    expect(pickUnit([], units[0]!.position, marker)).toBeUndefined();
    expect(boxSelection(units, { x: 0, y: 0 }, { x: 40, y: 32 }, marker)).toEqual(units.map(({ id }) => id));
    const goal = { x: 20, y: 9 };
    submit(world, { type: 'orderUnits', ids: units.map(({ id }) => id), order: { type: 'move', tile: goal } });
    const obstacle = submit(world, { type: 'place', building: 'scanner', anchor: { x: 15, y: 10 } });
    for (let t = 0; t < 140; t++) {
      world.step();
      expect(world.units().every(({ position }) => world.tileAt(cellAt(position))?.walkable)).toBe(true);
    }
    expect(world.units().map(({ position }) => cellAt(position))).toEqual([goal, { x: 20, y: 8 }]);
    submit(world, { type: 'demolish', id: obstacle });
    expect(world.tileAt({ x: 15, y: 10 })?.walkable).toBe(true);
  });
});

const field = { width: 28, height: 22 };
const open = (tile: Point) => tile.x >= 0 && tile.y >= 0 && tile.x < field.width && tile.y < field.height;

function duel(attacker: UnitType, defender: UnitType) {
  const battle = new Military(field, open);
  const player = battle.add(attacker, 'player', { x: 5, y: 10 })!;
  battle.add(defender, 'debug', { x: 13, y: 10 });
  battle.issue([player], { type: 'attack', target: 2 }, 0, 0);
  let elapsed = 0;
  while (battle.views().length === 2 && elapsed < 500) battle.step(++elapsed, 0);
  return { elapsed, survivors: battle.views() };
}

describe('combat', () => {
  it.each([['infantry', 'antiArmored'], ['armored', 'infantry'], ['antiArmored', 'armored']] as const)(
    'measures %s against %s in both opening roles', (favored, disadvantaged) => {
      expect(damageMultiplier(favored, disadvantaged)).toBe(2);
      expect(damageMultiplier(disadvantaged, favored)).toBe(0.5);
      const offense = duel(favored, disadvantaged);
      const defense = duel(disadvantaged, favored);
      expect(offense.survivors.map(({ type }) => type)).toEqual([favored]);
      expect(defense.survivors.map(({ type }) => type)).toEqual([favored]);
    },
  );

  it('enforces range and cooldown and applies same-class simultaneous hits', () => {
    const battle = new Military(field, open);
    battle.add('infantry', 'player', { x: 6, y: 10 }, true);
    battle.add('infantry', 'debug', { x: 9, y: 10 }, true);
    battle.add('infantry', 'debug', { x: 10, y: 11 }, true);
    battle.step(1, 0);
    expect(battle.views().map(({ health }) => health)).toEqual([90, 90, 100]);
    for (let t = 2; t <= 10; t++) battle.step(t, 0);
    expect(battle.views().map(({ health }) => health)).toEqual([90, 90, 100]);
    battle.step(11, 0);
    expect(battle.views().map(({ health }) => health)).toEqual([80, 80, 100]);
    for (let t = 12; t <= 91; t++) battle.step(t, 0);
    expect(battle.views()).toMatchObject([{ id: 3, health: 100 }]);
  });

  it('sends mixed units on attack-move and suppresses acquisition during explicit retreat', () => {
    const battle = new Military(field, open);
    const player = battle.add('infantry', 'player', { x: 5, y: 10 })!;
    const armored = battle.add('armored', 'player', { x: 6, y: 12 })!;
    const enemy = battle.add('antiArmored', 'debug', { x: 12, y: 10 }, true)!;
    battle.issue([player, armored], { type: 'attackMove', tile: { x: 17, y: 10 } }, 0, 0);
    for (let t = 1; t <= 200; t++) battle.step(t, 0);
    expect(battle.views().some(({ id }) => id === enemy)).toBe(false);
    expect(battle.views().every(({ position }) => position.x >= 16)).toBe(true);
    const target = battle.add('infantry', 'debug', { x: 15, y: 10 }, true)!;
    battle.issue([player, armored], { type: 'move', tile: { x: 25, y: 10 } }, 0, 200);
    for (let t = 201; t <= 280; t++) battle.step(t, 0);
    expect(battle.views().find(({ id }) => id === target)?.health).toBe(100);
    expect(battle.views().filter(({ owner }) => owner === 'player').every(({ position }) => position.x >= 24)).toBe(true);
  });

  it('reacquires after a shared target dies and handles a target that moves', () => {
    const battle = new Military(field, open);
    const ids = [
      battle.add('infantry', 'player', { x: 3, y: 8 })!,
      battle.add('infantry', 'player', { x: 3, y: 10 })!,
    ];
    const target = battle.add('antiArmored', 'debug', { x: 12, y: 9 })!;
    battle.add('antiArmored', 'debug', { x: 14, y: 9 })!;
    battle.issue(ids, { type: 'attack', target }, 0, 0);
    for (let t = 1; t <= 220; t++) battle.step(t, 0);
    expect(battle.statistics()).toMatchObject({ enemiesDefeated: 2, damageDealt: 280 });
  });

  it('keeps battle state equivalent across frame rates, pause, and 2× speed', () => {
    function run(frames: number, delta: number, speed: 1 | 2) {
      const world = new World(frontierMap, STARTING_STOCK, true);
      const ids = world.units().filter(({ owner }) => owner === 'player').map(({ id }) => id);
      submit(world, { type: 'orderUnits', ids, order: { type: 'attackMove', tile: { x: 63, y: 48 } } });
      const clock = new SimulationClock();
      clock.speed = 0;
      clock.advance(1500, () => world.step());
      expect(world.tick).toBe(0);
      clock.speed = speed;
      for (let i = 0; i < frames; i++) clock.advance(delta, () => world.step());
      const stats = world.statistics();
      return { units: world.units(), stats };
    }
    const normal = run(120, 50, 1);
    const fast = run(60, 50, 2);
    const sameWallTime = run(60, 50, 1);
    expect(normal.stats.military.damageDealt).toBeGreaterThan(sameWallTime.stats.military.damageDealt);
    expect(fast.units).not.toEqual(sameWallTime.units);
    expect(fast).toEqual(normal);
    expect(run(600, 10, 1)).toEqual(normal);
  });

  it('keeps military debug opt-in, resets it on normal restart, and freezes units after launch', () => {
    const match = new Match(frontierMap);
    expect(match.world.units()).toHaveLength(0);
    match.restart(true);
    expect(match.world.units()).toHaveLength(6);
    match.restart();
    expect(match.world.units()).toHaveLength(0);
    expect(match.world.statistics().military.recruited).toBe(0);

    const world = new World(map, stock);
    const id = training(world, { x: 10, y: 14 });
    submit(world, { type: 'recruit', id, unit: 'armored' });
    submit(world, { type: 'place', building: 'spaceport', anchor: { x: 13, y: 9 } });
    step(world, BUILDINGS.spaceport.duration);
    submit(world, { type: 'rocketStage', action: 'assembly' });
    step(world, ROCKET.assembly.duration);
    submit(world, { type: 'rocketStage', action: 'preparation' });
    step(world, ROCKET.preparation.duration);
    const [unit] = world.units();
    expect(unit).toBeDefined();
    const order = { type: 'orderUnits', ids: [unit!.id], order: { type: 'move', tile: { x: 20, y: 20 } } } as const;
    submit(world, order);
    submit(world, { type: 'rocketStage', action: 'launch' });
    const snap = world.units();
    expect(world.execute(order)).toMatchObject({ issue: 'match-ended' });
    step(world, 100);
    expect(world.units()).toEqual(snap);
  });
});
