import { describe, expect, it, vi } from 'vitest';
import { ALIENS, NESTS } from '../src/data/defence';
import { ROCKET } from '../src/data/rocket';
import { loadMap } from '../src/data/map';
import { STARTING_STOCK } from '../src/sim/inventory';
import { Match } from '../src/sim/match';
import { Military, type Tower } from '../src/sim/military';
import { AlienNests } from '../src/sim/nests';
import { distance } from '../src/sim/navigation';
import { World, type Command } from '../src/sim/world';
import { frontierMap, playEconomicMatch } from './fixtures/economic-run';

const rich = { ...STARTING_STOCK, wood: 1000, iron: 1000, tools: 1000, rations: 500, water: 500, weapons: 100, chips: 100 };
const testMap = (x: number, y = 10) => loadMap({
  name: 'Defence drill', width: 38, height: 30, start: { x: 10, y: 10, width: 3, height: 3 },
  rock: [], deposits: [], nestSites: [
    { id: 'drill', size: 'small', x, y, width: 2, height: 2, defenders: ['infantry', 'infantry', 'infantry'] },
  ],
});

function build(world: World, building: Extract<Command, { type: 'place' }>['building'], x: number, y: number): number {
  const result = world.execute({ type: 'place', building, anchor: { x, y } });
  if (!result.ok) throw new Error(result.issue);
  return result.id;
}
const ticks = (world: World, count: number) => { for (let tick = 0; tick < count; tick++) world.step(); };

describe('nests and defence', () => {
  it('validates fixed compositions, obscures information until scanned, and preserves all economic benchmarks', () => {
    expect(frontierMap.nestSites.map(({ defenders }) => defenders.length)).toEqual([3, 6, 12]);
    const world = new World(testMap(21), rich);
    expect(world.knownNests()).toEqual([]);
    expect(world.tileAt({ x: 21, y: 10 })).toMatchObject({ scanned: false, walkable: true });
    expect(world.units()).toEqual([]);
    build(world, 'scanner', 8, 11);
    ticks(world, 50);
    expect(world.nestAt({ x: 21, y: 10 })).toMatchObject({ health: 300, defenders: 3, aggression: 6 });
    expect(world.tileAt({ x: 21, y: 10 })?.walkable).toBe(false);
  });

  it('respawns each fixed defender after 30 seconds and permanently stops after destruction', () => {
    const map = testMap(18);
    const military = new Military(map, ({ x, y }) => x >= 0 && y >= 0 && x < map.width && y < map.height &&
      !(x >= 18 && x <= 19 && y >= 10 && y <= 11));
    const nests = new AlienNests(map.nestSites, military);
    nests.step(0);
    expect(nests.views()[0]?.defenders).toBe(3);
    const tower: Tower = {
      id: -10, owner: 'player', type: 'armored', position: { x: 15.5, y: 10.5 },
      health: 400, range: 8, damage: 100, cooldown: 10,
    };
    military.step(1, 0, [tower, ...nests.targets()], [tower]);
    nests.step(1);
    expect(nests.views()[0]?.defenders).toBe(2);
    nests.step(ALIENS.respawn);
    expect(nests.views()[0]?.defenders).toBe(2);
    nests.step(ALIENS.respawn + 1);
    expect(nests.views()[0]?.defenders).toBe(3);
    const id = nests.views()[0]!.id;
    expect(nests.damage(id, NESTS.small.health)).toBeDefined();
    expect(nests.damage(id, NESTS.small.health)).toBeUndefined();
    expect(nests.occupied({ x: 18, y: 10 })).toBe(false);
    nests.step(1000);
    expect(military.views()).toHaveLength(3);
  });

  it('warns on contested construction, defends automatically, and pays and repairs exactly once', () => {
    const world = new World(testMap(17), rich);
    const preview = world.preview('defenceTower', { x: 14, y: 11 });
    expect(preview.issue).toBeUndefined();
    expect(preview.threat).toBe('small');
    const tower = build(world, 'defenceTower', 14, 11);
    expect(world.stock()).toMatchObject({ wood: 990, iron: 975, tools: 985 });
    ticks(world, 205);
    expect(world.building(tower)?.health).toBeLessThan(400);
    expect(world.execute({ type: 'repair', id: tower })).toMatchObject({ issue: 'under-attack' });
    ticks(world, 500);
    expect(world.statistics().aliens).toMatchObject({ nestsDestroyed: 1, rewards: { iron: 20, rations: 30 } });
    expect(world.stock()).toMatchObject({ iron: 995, rations: 530 });
    const repair = world.repairPreview(tower)!;
    expect(repair.issue).toBeUndefined();
    expect(world.execute({ type: 'repair', id: tower }).ok).toBe(true);
    expect(world.building(tower)?.health).toBe(400);
    expect(world.stock().iron).toBe(995 - repair.cost.iron);
    expect(world.execute({ type: 'repair', id: tower }).ok).toBe(false);
    ticks(world, 500);
    expect(world.statistics().aliens.nestsDestroyed).toBe(1);
    expect(world.won).toBe(false);
  });

  it('removes fertility immediately when aliens destroy the Terraformer', () => {
    const world = new World(testMap(17), rich);
    const terraformer = build(world, 'terraformer', 14, 11);
    const soil = { x: 14, y: 12 };
    ticks(world, 50);
    expect(world.tileAt(soil)).toMatchObject({ claimed: true, fertile: true });
    for (let elapsed = 0; elapsed < 600 && world.building(terraformer); elapsed++) world.step();
    expect(world.building(terraformer)).toBeUndefined();
    expect(world.tileAt(soil)).toMatchObject({ claimed: true, fertile: false, scanned: true });
    expect(world.notifications().some(({ text }) => text === 'Terraformer destroyed.')).toBe(true);
  });

  it('cancels destroyed footprints and disconnects population without clearing permanent knowledge', () => {
    const world = new World(testMap(22, 9), rich);
    const link = build(world, 'hub', 16, 9);
    ticks(world, 300);
    const terra = build(world, 'terraformer', 16, 14);
    const home = build(world, 'residence', 17, 14);
    const armory = build(world, 'armory', 17, 16);
    ticks(world, 200);
    expect(world.building(terra)?.complete).toBe(true);
    expect(world.tileAt({ x: 18, y: 15 })?.fertile).toBe(true);
    expect(world.building(home)?.complete).toBe(true);
    expect(world.population().current).toBe(10);
    expect(world.productionOverview().gross.weapons).toBe(10);
    ticks(world, 600);
    expect(world.building(link)).toBeUndefined();
    expect(world.building(armory)?.active).toBe(false);
    expect(world.population().current).toBe(0);
    expect(world.productionOverview().gross.weapons).toBe(0);
    expect(world.tileAt({ x: 18, y: 15 })).toMatchObject({ claimed: false, fertile: false, scanned: true });
    expect(world.statistics().aliens.buildingsLost).toBeGreaterThanOrEqual(1);
    expect(world.notifications().some(({ text }) => text.includes('Territory lost'))).toBe(true);
  });

  it('local defenders acquire an intruder, obey their leash and return', () => {
    const military = new Military({ width: 40, height: 30 }, ({ x, y }) => x >= 0 && y >= 0 && x < 40 && y < 30);
    const center = { x: 18.5, y: 11.5 };
    const alien = military.add('infantry', 'alien', { x: 17, y: 11 }, false, {
      nest: -100, center, home: { x: 17.5, y: 11.5 }, aggression: 6, leash: 10,
    })!;
    const intruder = military.add('infantry', 'player', { x: 13, y: 11 })!;
    military.issue([intruder], { type: 'move', tile: { x: 4, y: 11 } }, 0, 0);
    let traveled = false;
    for (let tick = 1; tick < 150; tick++) {
      military.step(tick, 0);
      const defender = military.views().find(({ id }) => id === alien)!;
      traveled ||= defender.position.x < 16;
      expect(distance(defender.position, center)).toBeLessThanOrEqual(10);
    }
    expect(traveled).toBe(true);
    expect(military.views().find(({ id }) => id === alien)?.position).toEqual({ x: 17.5, y: 11.5 });
  });

  it('disables towers while upgrading, retains current HP and discards paid work on enemy destruction', () => {
    const world = new World(testMap(33), rich);
    const tower = build(world, 'defenceTower', 15, 11);
    const barracks = build(world, 'barracks', 14, 13);
    let homes = 0;
    for (let y = 4; y < 20 && homes < 10; y++) {
      for (let x = 4; x < 20 && homes < 10; x++) {
        if (!world.preview('residence', { x, y }).issue) {
          build(world, 'residence', x, y);
          homes++;
        }
      }
    }
    ticks(world, 250);
    expect(world.population().current).toBe(100);
    const combat = vi.spyOn(Military.prototype, 'step');
    try {
      combat.mockReturnValueOnce({ structureDamage: new Map([[-tower, 40]]), pressured: new Set() });
      world.step();
      expect(world.building(tower)?.health).toBe(360);
      expect(world.execute({ type: 'upgrade', id: tower, level: 2 }).ok).toBe(true);
      world.step();
      expect(combat.mock.lastCall?.[3]).toEqual([]);
      ticks(world, 99);
      expect(world.building(tower)).toMatchObject({ level: 2, health: 360, maxHealth: 650 });
      world.step();
      expect(combat.mock.lastCall?.[3]).toMatchObject([{ range: 6, damage: 35 }]);
      expect(world.execute({ type: 'recruit', id: barracks, unit: 'infantry' }).ok).toBe(true);
      expect(world.execute({ type: 'upgrade', id: barracks, level: 2 }).ok).toBe(true);
      const before = world.stock();
      combat.mockReturnValueOnce({ structureDamage: new Map([[-barracks, 400]]), pressured: new Set() });
      world.step();
      expect(world.recruitmentQueue(barracks)).toEqual([]);
      expect(world.building(barracks)).toBeUndefined();
      expect(world.stock()).toEqual(before);
    } finally {
      combat.mockRestore();
    }
  });

  it('measures concentrated defence and the limits of building towers directly in nest range', () => {
    const spread = new World(testMap(17), rich);
    build(spread, 'defenceTower', 7, 11);
    const exposed = build(spread, 'scanner', 14, 11);
    ticks(spread, 700);
    expect(spread.building(exposed)).toBeUndefined();
    expect(spread.statistics().aliens.nestsDestroyed).toBe(0);

    const stronger = loadMap({
      name: 'Medium defence drill', width: 38, height: 30, start: { x: 10, y: 10, width: 3, height: 3 },
      rock: [], deposits: [], nestSites: [{
        id: 'medium', size: 'medium', x: 17, y: 10, width: 2, height: 2,
        defenders: ['infantry', 'infantry', 'infantry', 'armored', 'armored', 'antiArmored'],
      }],
    });
    const world = new World(stronger, rich);
    const tower = build(world, 'defenceTower', 14, 11);
    ticks(world, 200);
    expect(world.building(tower)).toBeUndefined();
    expect(world.statistics().aliens.nestsDestroyed).toBe(0);
  });

  it('compares one Armored unit with three Infantry at the same weapons cost', () => {
    function expedition(types: ('armored' | 'infantry')[]) {
      const map = testMap(18);
      const military = new Military(map, ({ x, y }) => x >= 0 && y >= 0 && x < map.width && y < map.height &&
        !(x >= 18 && x <= 19 && y >= 10 && y <= 11));
      const nests = new AlienNests(map.nestSites, military);
      nests.step(0);
      const army = types.map((type, index) => military.add(type, 'player', { x: 12, y: 10 + index })!);
      military.issue(army, { type: 'attackMove', tile: { x: 18, y: 10 } }, 0, 0);
      for (let tick = 1; tick <= 700; tick++) {
        const result = military.step(tick, 0, nests.targets());
        for (const [id, amount] of result.structureDamage) nests.damage(id, amount);
        nests.step(tick);
      }
      return { remaining: nests.views().length, ...military.statistics() };
    }
    expect(expedition(['armored'])).toMatchObject({ remaining: 0, unitsLost: 0 });
    expect(expedition(['infantry', 'infantry', 'infantry'])).toMatchObject({ remaining: 1 });
  });

  it('stops a ready rocket if lethal damage resolves before the launch command', () => {
    const world = new World(testMap(33), rich);
    build(world, 'spaceport', 8, 4);
    ticks(world, 600);
    expect(world.execute({ type: 'rocketStage', action: 'assembly' }).ok).toBe(true);
    ticks(world, ROCKET.assembly.duration);
    expect(world.execute({ type: 'rocketStage', action: 'preparation' }).ok).toBe(true);
    ticks(world, ROCKET.preparation.duration);
    expect(world.rocketView().next).toBe('launch');
    const combat = vi.spyOn(Military.prototype, 'step');
    try {
      combat.mockReturnValueOnce({ structureDamage: new Map([[-1, 800]]), pressured: new Set() });
      world.step();
      expect(world.lost).toBe(true);
      expect(world.execute({ type: 'rocketStage', action: 'launch' })).toMatchObject({ issue: 'match-ended' });
    } finally {
      combat.mockRestore();
    }
  });

  it('gives original Hub defeat precedence and resets it across restart', () => {
    const match = new Match(testMap(15, 9));
    match.paused = true;
    match.advance(100_000);
    expect(match.world.tick).toBe(0);
    match.paused = false;
    match.speed = 2;
    match.advance(80_000);
    expect(match.world.lost).toBe(true);
    expect(match.world.won).toBe(false);
    expect(match.world.execute({ type: 'rocketStage', action: 'launch' })).toMatchObject({ issue: 'match-ended' });
    const defeatedAt = match.world.tick;
    match.advance(10_000);
    expect(match.world.tick).toBe(defeatedAt);
    match.restart();
    expect(match.world.ended).toBe(false);
    expect(match.world.statistics().aliens).toMatchObject({ nestsDestroyed: 0, buildingsLost: 0 });
  });
});

describe('Frontier Basin routes', () => {
  it.each([['horizontal', 16230], ['compact', 16728], ['mixed', 17120], ['optimized', 10340]] as const)(
    '%s still launches without defences at tick %i', (plan, tick) => {
      const { world, actions } = playEconomicMatch(plan);
      expect(world.won).toBe(true);
      expect(world.tick).toBe(tick);
      expect(world.statistics().aliens).toEqual({ nestsDestroyed: 0, buildingsLost: 0, rewards: {} });
      expect(actions.some(({ command }) => command.type === 'recruit' || command.type === 'place' && command.building === 'defenceTower')).toBe(false);
    },
  );

  it('wins after clearing the east nest and producing iron on the contested deposit', () => {
    const { world, actions } = playEconomicMatch('military');
    expect(world.won).toBe(true);
    expect(world.tick).toBeLessThanOrEqual(18_000);
    expect(world.statistics()).toMatchObject({ aliens: { nestsDestroyed: 1, rewards: { iron: 20, rations: 30 } }, military: { recruited: 1 } });
    expect(actions.every(({ stock }) => Object.values(stock).every((amount) => amount >= 0))).toBe(true);
    expect(world.listBuildings().find(({ type, footprint }) => type === 'ironMine' && footprint.x === 64)
      ?.production?.batches).toBeGreaterThan(0);
  });

  it('holds defended extraction across multiple respawn waves while the nest remains alive', () => {
    const result = playEconomicMatch('contested');
    expect(result.world.statistics()).toMatchObject({ aliens: { nestsDestroyed: 0, buildingsLost: 0 }, military: { recruited: 0 } });
    expect(result.world.knownNests().find(({ site }) => site.id === 'east')?.health).toBe(300);
    expect('extraction' in result && result.extraction?.production?.batches).toBe(60);
    expect(result.actions.some(({ command }) => command.type === 'repair')).toBe(true);
  });
});
