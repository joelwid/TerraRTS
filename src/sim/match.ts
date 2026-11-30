import type { TerrainMap } from '../data/map';
import { SimulationClock } from './clock';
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

  restart(): void {
    this.currentWorld = new World(this.map);
    this.clock = new SimulationClock();
    this.speed = 1;
    this.paused = false;
  }

  advance(deltaMs: number): void {
    if (this.world.won || this.paused) return;
    this.clock.speed = this.speed;
    this.clock.advance(deltaMs, () => this.world.step());
  }
}
