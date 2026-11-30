import { ROCKET, ROCKET_STAGES, type RocketStage } from '../data/rocket';
import type { Inventory } from './inventory';

export type RocketAction = RocketStage | 'launch';

export class Rocket {
  private completed = 0;
  private remaining = 0;
  private launched = false;

  get won(): boolean { return this.launched; }

  snapshot() {
    return {
      next: ROCKET_STAGES[this.completed] ?? 'launch' as const,
      remainingTicks: this.remaining,
      won: this.launched,
    };
  }

  accepts(action: RocketAction): boolean {
    return !this.launched && this.remaining === 0 && this.snapshot().next === action;
  }

  execute(action: RocketAction, inventory: Inventory): boolean {
    if (!this.accepts(action)) return false;
    if (action === 'launch') {
      this.launched = true;
      return true;
    }
    if (!inventory.pay(ROCKET[action].cost)) return false;
    this.remaining = ROCKET[action].duration;
    return true;
  }

  step(): void {
    if (this.remaining > 0 && --this.remaining === 0) this.completed++;
  }
}
