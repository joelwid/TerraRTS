import { UNITS, type UnitType } from '../src/data/units';
import { Military } from '../src/sim/military';
import { AlienNests } from '../src/sim/nests';
import { RESOURCES, STARTING_STOCK, type Resource } from '../src/sim/inventory';
import { World, type Command } from '../src/sim/world';
import { frontierMap } from './economic-run';
import { createRunner } from './runner';

function armyCost(types: readonly UnitType[]) {
  return Object.fromEntries(RESOURCES.flatMap((resource) => {
    const total = types.reduce((sum, type) => sum + (UNITS[type].cost[resource] ?? 0), 0);
    return total ? [[resource, total]] : [];
  })) as Partial<Record<Resource, number>>;
}

export function compareArmies() {
  const lineups: Record<string, UnitType[]> = {
    armored: ['armored', 'armored'],
    antiArmored: ['antiArmored', 'antiArmored'],
    infantry: ['infantry', 'infantry', 'infantry', 'infantry', 'infantry', 'infantry'],
    mixed: ['armored', 'antiArmored', 'infantry'],
  };
  const results = [];
  for (const [name, types] of Object.entries(lineups)) {
    for (const [opponent, opposingTypes] of Object.entries(lineups)) {
      if (name === opponent) continue;
      const military = new Military({ width: 40, height: 30 }, () => true);
      const left = types.map((type, index) => military.add(type, 'player', { x: 15, y: 12 + index })!);
      const right = opposingTypes.map((type, index) => military.add(type, 'opponent', { x: 22, y: 12 + index })!);
      military.issue(left, { type: 'attackMove', tile: { x: 22, y: 14 } }, 0, 0);
      let tick = 0;
      while (tick < 900 && left.some((id) => military.has(id)) && right.some((id) => military.has(id))) {
        military.step(++tick, 0);
      }
      const playerRemaining = left.filter((id) => military.has(id)).length;
      const opponentRemaining = right.filter((id) => military.has(id)).length;
      results.push({
        name, opponent, tick, playerRemaining, opponentRemaining,
        cost: armyCost(types), opponentCost: armyCost(opposingTypes),
        losses: armyCost(types.filter((_, index) => !military.has(left[index]!))),
        opponentLosses: armyCost(opposingTypes.filter((_, index) => !military.has(right[index]!))),
        pathSearches: military.pathSearches,
      });
    }
  }
  return results;
}

export function compareNests() {
  return frontierMap.nestSites.map((definition) => {
    // Use a common approach to isolate the effect of the authored garrison.
    const site = { ...definition, x: 23, y: 12 };
    const field = { width: 40, height: 30 };
    const military = new Military(field, ({ x, y }) =>
      x >= 0 && y >= 0 && x < field.width && y < field.height &&
      (x < site.x || x >= site.x + site.width || y < site.y || y >= site.y + site.height));
    const nests = new AlienNests([site], military);
    const types = ['armored', 'antiArmored', 'infantry'] as const;
    nests.step(0);
    const army = types.map((type, index) => military.add(type, 'player', { x: 16, y: 12 + index })!);
    military.issue(army, { type: 'attackMove', tile: { x: 24, y: 12 } }, 0, 0, nests.targets());
    let tick = 0;
    while (tick < 900 && army.some((id) => military.has(id)) && nests.targets().length) {
      const { structureDamage } = military.step(++tick, 0, nests.targets());
      for (const [id, damage] of structureDamage) nests.damage(id, damage);
      nests.step(tick);
    }
    return {
      size: site.size, defenders: site.defenders, tick, cleared: !nests.targets().length, cost: armyCost(types),
      losses: armyCost(types.filter((_, index) => !military.has(army[index]!))),
      nestHealth: nests.views()[0]?.health ?? 0,
    };
  });
}

export function stressBattle() {
  const world = new World(frontierMap, {
    ...STARTING_STOCK, wood: 3000, iron: 3000, tools: 3000, chips: 3000, weapons: 3000, water: 3000, rations: 3000,
  });
  const run = createRunner(world);
  const build = (building: Extract<Command, { type: 'place' }>['building'], x: number, y: number) =>
    run.submit({ type: 'place', building, anchor: { x, y } });
  const complete = (id: number) => run.until(() => world.building(id)?.complete === true, 'completing stress infrastructure', 600);
  const barracks = [build('barracks', 43, 43), build('barracks', 49, 42), build('barracks', 43, 51)];
  const expansion = build('hub', 52, 47);
  const residences: number[] = [];
  for (let y = 40; y < 57 && residences.length < 10; y++) {
    for (let x = 39; x < 56 && residences.length < 10; x++) {
      if (!world.preview('residence', { x, y }).issue) residences.push(build('residence', x, y));
    }
  }
  complete(expansion);
  complete(build('scanner', 55, 45));
  complete(build('hub', 58, 45));
  const towers = [build('defenceTower', 66, 47), build('defenceTower', 66, 49)];
  const mine = build('ironMine', 64, 50);
  for (const id of barracks) {
    for (let i = 0; i < 6; i++) run.submit({ type: 'recruit', id, unit: (['infantry', 'armored', 'antiArmored'] as const)[i % 3]! });
    run.submit({ type: 'upgrade', id, level: 2 });
  }
  for (const id of residences.slice(0, 5)) run.submit({ type: 'upgrade', id, level: 2 });
  towers.forEach(complete);
  complete(mine);
  const moved = new Set<number>();
  run.until(() => {
    if (world.tick % 30 === 0) {
      const recruits = world.units().filter(({ owner, id }) => owner === 'player' && !moved.has(id));
      if (recruits.length) {
        for (const { id } of recruits) moved.add(id);
        const tile = { x: 55 + moved.size % 3, y: 42 + moved.size % 7 };
        run.submit({ type: 'orderUnits', ids: recruits.map(({ id }) => id), order: { type: 'move', tile } });
      }
    }
    return world.statistics().military.recruited === 18;
  }, 'training all three queues', 4000);
  const army = world.units().filter(({ owner }) => owner === 'player').map(({ id }) => id);
  run.submit({ type: 'orderUnits', ids: army, order: { type: 'attackMove', tile: { x: 64, y: 52 } } });
  const end = world.tick + 450;
  run.until(() => world.tick === end);
  return run.report();
}
