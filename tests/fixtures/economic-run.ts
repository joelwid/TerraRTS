import { BUILDINGS, type BuildingType } from '../../src/data/buildings';
import frontier from '../../src/data/frontier.json';
import { loadMap, type TerrainMap } from '../../src/data/map';
import { ROCKET } from '../../src/data/rocket';
import { TICKS_PER_MINUTE } from '../../src/sim/clock';
import type { Point } from '../../src/sim/grid';
import { RESOURCES, type Cost, type Resource, type Stock } from '../../src/sim/inventory';
import { World, type Command } from '../../src/sim/world';

export const frontierMap = loadMap(frontier);

export interface RunAction {
  tick: number;
  command: Command;
  stock: Stock;
}

export type Strategy = 'horizontal' | 'compact' | 'mixed' | 'optimized';

export function playEconomicMatch(strategy: Strategy = 'horizontal', map: TerrainMap = frontierMap) {
  const world = new World(map);
  const actions: RunAction[] = [];
  const smiths: number[] = [];
  const factories: number[] = [];
  const paybacks: {
    id: number; goal: string; start: number; initialBatches: number; baselineRate: number; units: number; ticks?: number;
  }[] = [];
  const waits: { goal: string; ticks: number; limiting: Resource[] }[] = [];

  function submit(command: Command): number {
    const stock = world.stock();
    const result = world.execute(command);
    if (!result.ok) throw new Error(`At tick ${world.tick}, ${JSON.stringify(command)} failed: ${result.issue}`);
    actions.push({ tick: world.tick, command, stock });
    return result.id;
  }

  function watchPayback(id: number, goal: string, units: number, baselineRate = 0) {
    paybacks.push({
      id, goal, units, baselineRate, start: world.tick, initialBatches: world.building(id)?.production?.batches ?? 0,
    });
  }

  function until(condition: () => boolean) {
    const deadline = world.tick + 90 * TICKS_PER_MINUTE;
    while (!condition()) {
      if (world.tick >= deadline) throw new Error(`Economy stalled at tick ${world.tick}`);
      world.step();
      for (const payback of paybacks) {
        if (payback.ticks !== undefined) continue;
        const batches = world.building(payback.id)?.production?.batches ?? 0;
        const elapsed = world.tick - payback.start;
        const baseline = Math.floor(elapsed * payback.baselineRate / TICKS_PER_MINUTE);
        if (batches - payback.initialBatches - baseline >= payback.units) payback.ticks = elapsed;
      }
    }
  }

  function setPaused(ids: readonly number[], paused: boolean) {
    for (const id of ids) {
      if (world.building(id)?.production?.paused === !paused) submit({ type: 'pauseProduction', id, paused });
    }
  }

  function gather(goal: string, cost: Cost, manageProduction: boolean) {
    const start = world.tick;
    const limiting = new Set<Resource>();
    until(() => {
      const stock = world.stock();
      const missing = RESOURCES.filter((resource) => stock[resource] < (cost[resource] ?? 0));
      if (missing.length === 1) limiting.add(missing[0]!);
      if (missing.length === 0) return true;
      if (manageProduction) {
        setPaused(smiths, stock.tools >= (cost.tools ?? 0));
        setPaused(factories, stock.chips >= (cost.chips ?? 0));
      }
      return false;
    });
    waits.push({ goal, ticks: world.tick - start, limiting: [...limiting] });
  }

  function build(building: BuildingType, x: number, y: number, manageProduction = true): number {
    const anchor: Point = { x, y };
    gather(building, BUILDINGS[building].cost, manageProduction);
    const id = submit({ type: 'place', building, anchor });
    if (building === 'ironMine' && (x !== 42 || y !== 47)) {
      watchPayback(id, 'Second iron mine · iron equivalent of construction tools', BUILDINGS.ironMine.cost.tools!);
    }
    return id;
  }

  function finish(id: number) {
    until(() => world.building(id)?.complete === true);
  }

  function upgrade(id: number) {
    const preview = world.upgradePreview(id);
    if (!preview || (preview.issue && preview.issue !== 'insufficient-stock')) {
      throw new Error(`Cannot upgrade ${id} at tick ${world.tick}: ${preview?.issue}`);
    }
    gather(`upgrade ${world.building(id)!.type}`, preview.cost, true);
    const type = world.building(id)!.type;
    if (type === 'forestry') watchPayback(id, 'Forestry upgrade · marginal wood', preview.cost.wood!, 10);
    if (type === 'ironMine') watchPayback(id, 'Iron mine upgrade · marginal iron equivalent of tools', preview.cost.tools!, 10);
    submit({ type: 'upgrade', id, level: preview.level });
    until(() => world.building(id)?.level === preview.level);
  }

  function housing(woodId: number) {
    const homes = [[44, 47], [46, 45], [52, 48], [49, 47], [48, 44]].map(([x, y]) => build('residence', x!, y!));
    homes.forEach(finish);
    upgrade(woodId);
    return homes;
  }

  let spaceportAnchor: Point = { x: 49, y: 33 };
  if (strategy === 'horizontal' || strategy === 'optimized') {
    build('ironMine', 42, 47);
    const terra = [build('terraformer', 45, 46), build('terraformer', 49, 51), build('terraformer', 51, 47)];
    smiths.push(build('blacksmith', 43, 50));
    terra.forEach(finish);
    build('forestry', 42, 42);
    build('forestry', 45, 50);
    build('forestry', 50, 43);
    smiths.push(build('blacksmith', 49, 41, false));
    smiths.forEach(finish);

    if (strategy === 'optimized') {
      build('ironMine', 41, 50);
      smiths.push(build('blacksmith', 53, 50));
      finish(smiths.at(-1)!);
      finish(build('hub', 46, 41));
      finish(build('siliconMine', 52, 39));
      factories.push(build('factory', 50, 36), build('factory', 49, 52));
      spaceportAnchor = { x: 44, y: 35 };
    } else {
      finish(build('hub', 46, 41));
      finish(build('hub', 46, 35));
      build('ironMine', 51, 31);
      finish(build('hub', 48, 29));
      finish(build('siliconMine', 46, 28));
      factories.push(build('factory', 52, 47), build('factory', 43, 38));
    }
    factories.forEach(finish);
  } else {
    const iron = build('ironMine', 42, 47);
    build('waterTower', 50, 49);
    const terra = [build('terraformer', 45, 46), build('terraformer', 49, 50)];
    smiths.push(build('blacksmith', 43, 50));
    terra.forEach(finish);
    const wood = build('forestry', 42, 42);
    build('forestry', 49, 51);
    const farm = build('farm', 45, 50);
    smiths.push(strategy === 'compact' ? build('blacksmith', 49, 41) : build('blacksmith', 53, 50));
    finish(build('terraformer', 51, 47));
    build('forestry', 50, 43);
    if (strategy === 'compact' && map.deposits.some((deposit) => deposit.id === 'south-basin-water')) {
      build('waterTower', 45, 54);
    }
    smiths.forEach(finish);

    if (strategy === 'compact') {
      if (map.deposits.some((deposit) => deposit.id === 'inner-basin-iron')) {
        build('ironMine', 41, 50);
        smiths.push(build('blacksmith', 53, 50));
        finish(smiths.at(-1)!);
      }
      const homes = housing(wood);
      upgrade(farm);
      for (const id of homes.slice(0, 4)) upgrade(id);
      upgrade(iron);
      finish(build('hub', 46, 41));
      if (map.deposits.some((deposit) => deposit.id === 'inner-ridge-silicon')) {
        finish(build('siliconMine', 52, 39));
        spaceportAnchor = { x: 44, y: 35 };
      } else {
        finish(build('hub', 46, 35));
        finish(build('hub', 48, 29));
        finish(build('siliconMine', 46, 28));
      }
    } else {
      finish(build('hub', 46, 41));
      finish(build('hub', 46, 35));
      const northIron = build('ironMine', 51, 31);
      housing(wood);
      finish(northIron);
      if (map.deposits.some((deposit) => deposit.id === 'inner-ridge-silicon')) {
        finish(build('siliconMine', 52, 39));
      } else {
        finish(build('hub', 48, 29));
        finish(build('siliconMine', 46, 28));
      }
    }
    if (spaceportAnchor.x === 44) {
      factories.push(build('factory', 50, 36));
      finish(factories[0]!);
      upgrade(factories[0]!);
    } else {
      factories.push(build('factory', strategy === 'compact' ? 52 : 49, 39), build('factory', 43, 38));
    }
    factories.forEach(finish);
  }

  const spaceport = build('spaceport', spaceportAnchor.x, spaceportAnchor.y);
  finish(spaceport);
  gather('assembly', ROCKET.assembly.cost, true);
  submit({ type: 'rocketStage', action: 'assembly' });
  gather('preparation', ROCKET.preparation.cost, true);
  until(() => world.rocketView().next === 'preparation');
  submit({ type: 'rocketStage', action: 'preparation' });
  until(() => world.rocketView().next === 'launch');
  submit({ type: 'rocketStage', action: 'launch' });
  return { world, actions, waits, paybacks };
}
