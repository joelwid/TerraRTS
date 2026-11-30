import type { TerrainMap } from '../data/map';
import { SimulationClock } from './clock';
import { STARTING_STOCK } from './inventory';
import { World } from './world';

export class Match {
  private clock = new SimulationClock();
  private currentWorld: World;
  speed: 1 | 2 = 1;
  paused = false;

  constructor(private readonly map: TerrainMap) {
    this.currentWorld = new World(map);
  }

  get world(): World { return this.currentWorld; }

  restart(debug = false): void {
    const stock = debug ? { ...STARTING_STOCK, rations: 100, weapons: 80, chips: 40 } : STARTING_STOCK;
    this.currentWorld = new World(this.map, stock, debug);
    this.clock = new SimulationClock();
    this.speed = 1;
    this.paused = false;
  }

  advance(deltaMs: number): void {
    if (this.world.ended || this.paused) return;
    this.clock.speed = this.speed;
    this.clock.advance(deltaMs, () => this.world.step());
  }
}
