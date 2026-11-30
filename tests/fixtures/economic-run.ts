import { BUILDINGS, type BuildingType } from '../../src/data/buildings';
import frontier from '../../src/data/frontier.json';
import { loadMap } from '../../src/data/map';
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

export function playEconomicMatch() {
  const world = new World(frontierMap);
  const actions: RunAction[] = [];
  const smiths: number[] = [];
  const factories: number[] = [];
  const waits: { goal: string; ticks: number; limiting: Resource[] }[] = [];

  function submit(command: Command): number {
    const stock = world.stock();
    const result = world.execute(command);
    if (!result.ok) throw new Error(`At tick ${world.tick}, ${JSON.stringify(command)} failed: ${result.issue}`);
    actions.push({ tick: world.tick, command, stock });
    return result.id;
  }

  function until(condition: () => boolean) {
    const deadline = world.tick + 90 * TICKS_PER_MINUTE;
    while (!condition()) {
      if (world.tick >= deadline) throw new Error(`Economy stalled at tick ${world.tick}`);
      world.step();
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
    return submit({ type: 'place', building, anchor });
  }

  function finish(id: number) {
    until(() => world.building(id)?.complete === true);
  }

  build('ironMine', 42, 47);
  const terra = [build('terraformer', 45, 46), build('terraformer', 49, 51), build('terraformer', 51, 47)];
  smiths.push(build('blacksmith', 43, 50));
  terra.forEach(finish);
  build('forestry', 42, 42);
  build('forestry', 45, 50);
  build('forestry', 50, 43);
  smiths.push(build('blacksmith', 49, 41, false));
  smiths.forEach(finish);

  finish(build('hub', 46, 41));
  finish(build('hub', 46, 35));
  build('ironMine', 51, 31);
  finish(build('hub', 48, 29));
  finish(build('siliconMine', 46, 28));
  factories.push(build('factory', 52, 47), build('factory', 43, 38));
  factories.forEach(finish);

  const spaceport = build('spaceport', 49, 33);
  finish(spaceport);
  gather('assembly', ROCKET.assembly.cost, true);
  submit({ type: 'rocketStage', action: 'assembly' });
  gather('preparation', ROCKET.preparation.cost, true);
  until(() => world.rocketView().next === 'preparation');
  submit({ type: 'rocketStage', action: 'preparation' });
  until(() => world.rocketView().next === 'launch');
  submit({ type: 'rocketStage', action: 'launch' });
  return { world, actions, waits };
}
