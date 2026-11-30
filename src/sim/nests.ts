import { ALIENS, NESTS } from '../data/defence';
import type { NestSite } from '../data/map';
import type { UnitType } from '../data/units';
import { footprintTiles, type Point } from './grid';
import type { CombatTarget, Military } from './military';
import { centerOf, distance } from './navigation';

interface DefenderSlot {
  type: UnitType;
  unit?: number;
  respawnAt: number;
}

interface Nest {
  readonly id: number;
  readonly site: NestSite;
  readonly center: Point;
  readonly slots: DefenderSlot[];
  health: number;
}

export class AlienNests {
  private readonly nests: Nest[];

  constructor(sites: readonly NestSite[], private readonly military: Military) {
    this.nests = sites.map((site, index) => ({
      id: -1_000_000 - index, site,
      center: { x: site.x + site.width / 2, y: site.y + site.height / 2 },
      health: NESTS[site.size].health,
      slots: site.defenders.map((type) => ({ type, respawnAt: 0 })),
    }));
  }

  occupied(tile: Point): boolean {
    return this.nests.some(({ site, health }) => health > 0 && tile.x >= site.x && tile.x < site.x + site.width &&
      tile.y >= site.y && tile.y < site.y + site.height);
  }

  targets(): CombatTarget[] {
    return this.nests.filter(({ health }) => health > 0).map(({ id, center, health }) =>
      ({ id, owner: 'alien', type: 'armored', position: center, health }));
  }

  views() {
    return this.nests.filter(({ health }) => health > 0).map(({ id, site, center, health, slots }) => ({
      id, site, center, health, maxHealth: NESTS[site.size].health,
      aggression: ALIENS.aggression, reward: NESTS[site.size].reward,
      defenders: slots.filter(({ unit }) => unit !== undefined && this.military.has(unit)).length,
    }));
  }

  damage(id: number, amount: number): NestSite | undefined {
    const nest = this.nests.find((entry) => entry.id === id);
    if (!nest || nest.health <= 0) return;
    nest.health = Math.max(0, nest.health - amount);
    if (nest.health === 0) return nest.site;
  }

  step(tick: number): void {
    for (const nest of this.nests) {
      if (nest.health <= 0) continue;
      for (const slot of nest.slots) {
        if (slot.unit !== undefined) {
          if (this.military.has(slot.unit)) continue;
          slot.unit = undefined;
          slot.respawnAt = tick + ALIENS.respawn;
        }
        if (tick < slot.respawnAt) continue;
        const { center, site } = nest;
        const tiles = footprintTiles({
          x: site.x - 3, y: site.y - 3, width: site.width + 6, height: site.height + 6,
        }).sort((a, b) => distance(centerOf(a), center) - distance(centerOf(b), center));
        for (const tile of tiles) {
          slot.unit = this.military.add(slot.type, 'alien', tile, false, {
            nest: nest.id, home: centerOf(tile), center, aggression: ALIENS.aggression, leash: ALIENS.leash,
          });
          if (slot.unit !== undefined) break;
        }
      }
    }
  }
}
