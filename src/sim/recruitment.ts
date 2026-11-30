import { recruitmentRate, UNITS, type UnitType } from '../data/units';
import type { Level } from '../data/progression';
import type { Inventory } from './inventory';

interface Recruit {
  readonly id: number;
  readonly unit: UnitType;
  remainingWork: number;
}

export class Recruitment {
  private nextId = 1;
  private readonly queues = new Map<number, Recruit[]>();

  constructor(private readonly inventory: Inventory) {}

  enqueue(barracks: number, unit: UnitType): number | undefined {
    if (!this.inventory.pay(UNITS[unit].cost)) return;
    const queue = this.queues.get(barracks) ?? [];
    const id = this.nextId++;
    queue.push({ id, unit, remainingWork: UNITS[unit].work });
    this.queues.set(barracks, queue);
    return id;
  }

  cancel(barracks: number, id: number): boolean {
    const queue = this.queues.get(barracks);
    const item = queue?.find((entry) => entry.id === id);
    if (!queue || !item) return false;
    this.inventory.refund(UNITS[item.unit].cost, 1);
    queue.splice(queue.indexOf(item), 1);
    if (queue.length === 0) this.queues.delete(barracks);
    return true;
  }

  remove(barracks: number, refund = true): void {
    if (refund) for (const item of this.queues.get(barracks) ?? []) this.inventory.refund(UNITS[item.unit].cost, 1);
    this.queues.delete(barracks);
  }

  view(barracks: number) {
    return (this.queues.get(barracks) ?? []).map((item) => ({ ...item, work: UNITS[item.unit].work }));
  }

  step(levelOf: (id: number) => Level | undefined, spawn: (id: number, unit: UnitType) => boolean): void {
    for (const [id, queue] of this.queues) {
      const level = levelOf(id);
      const head = queue[0];
      if (!level || !head) continue;
      head.remainingWork = Math.max(0, head.remainingWork - recruitmentRate(level));
      if (head.remainingWork === 0 && spawn(id, head.unit)) {
        queue.shift();
        if (!queue.length) this.queues.delete(id);
      }
    }
  }
}
