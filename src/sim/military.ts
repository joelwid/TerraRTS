import { UNITS, UNIT_TYPES, type UnitType } from '../data/units';
import { TICK_MS } from './clock';
import { contains, footprintTiles, tileIndex, type Footprint, type Point, type Size } from './grid';
import { cellAt, centerOf, distance, equalCell, findPath, type Walkable } from './navigation';

export type UnitOrder =
  | { readonly type: 'move' | 'attackMove'; readonly tile: Point }
  | { readonly type: 'attack'; readonly target: number };

export interface CombatTarget {
  readonly id: number;
  readonly type: UnitType;
  readonly owner: string;
  readonly position: Point;
  health: number;
}

export interface Tower extends CombatTarget {
  readonly range: number;
  readonly damage: number;
  readonly cooldown: number;
}

interface Guard {
  readonly nest: number;
  readonly center: Point;
  readonly home: Point;
  readonly aggression: number;
  readonly leash: number;
}

interface Unit extends CombatTarget {
  readonly id: number;
  readonly type: UnitType;
  readonly owner: string;
  readonly stationary: boolean;
  readonly guard?: Guard;
  alerted?: number;
  returning?: boolean;
  position: Point;
  health: number;
  readyAt: number;
  hitAt: number;
  order?: UnitOrder;
  target?: number;
  hold: boolean;
  unreachable?: { id: number; until: number; revision: number };
  path: Point[];
  pathKey?: string;
  lastPlan: number;
}

export interface UnitView {
  readonly id: number;
  readonly type: UnitType;
  readonly owner: string;
  readonly position: Point;
  readonly health: number;
  readonly hitAt: number;
  readonly order?: UnitOrder;
}

export function damageMultiplier(attacker: UnitType, defender: UnitType): number {
  if (attacker === defender) return 1;
  return UNITS[attacker].counters === defender ? 2 : 0.5;
}

// Mobile units can notice any opponent capable of firing before they enter weapon range.
const DETECTION_RANGE = Math.max(...UNIT_TYPES.map((type) => UNITS[type].range)) + 2;
const SEPARATION = 0.55;
const REPLAN_TICKS = 8;
const CARDINAL = [{ x: 0, y: -1 }, { x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }];

export class Military {
  private nextId = 1;
  private readonly units = new Map<number, Unit>();
  private recruited = 0;
  private destroyed = 0;
  private lost = 0;
  private damage = 0;
  private searchCount = 0;

  get pathSearches() { return this.searchCount; }
  private readonly towerReady = new Map<number, number>();

  constructor(private readonly size: Size, private readonly walkable: Walkable) {}

  add(type: UnitType, owner: string, tile: Point, stationary = false, guard?: Guard): number | undefined {
    if (!this.available(tile)) return;
    const id = this.nextId++;
    this.units.set(id, {
      id, type, owner, stationary, guard, position: centerOf(tile), health: UNITS[type].health,
      readyAt: 0, hitAt: -Infinity, hold: false, path: [], lastPlan: -Infinity,
    });
    return id;
  }

  has(id: number): boolean { return this.units.has(id); }

  alertNest(nest: number, attacker: number): void {
    for (const unit of this.units.values()) if (unit.guard?.nest === nest) unit.alerted = attacker;
  }

  removeTower(id: number): void { this.towerReady.delete(id); }

  occupied(tile: Point): boolean {
    return Array.from(this.units.values()).some((unit) => equalCell(cellAt(unit.position), tile));
  }

  occupies(footprint: Footprint): boolean {
    return Array.from(this.units.values()).some(({ position }) => {
      const { x, y } = cellAt(position);
      return x >= footprint.x && x < footprint.x + footprint.width && y >= footprint.y && y < footprint.y + footprint.height;
    });
  }

  private available(tile: Point): boolean {
    return contains(this.size, tile) && this.walkable(tile) && !this.occupied(tile);
  }

  spawn(type: UnitType, footprint: Footprint): boolean {
    const points = footprintTiles({
      x: footprint.x - 1, y: footprint.y - 1, width: footprint.width + 2, height: footprint.height + 2,
    }).filter(({ x, y }) => {
      const alongX = x >= footprint.x && x < footprint.x + footprint.width;
      const alongY = y >= footprint.y && y < footprint.y + footprint.height;
      return alongX !== alongY;
    });
    const tile = points.find((point) => this.available(point) && CARDINAL.some(({ x, y }) =>
      this.available({ x: point.x + x, y: point.y + y })));
    if (!tile || this.add(type, 'player', tile) === undefined) return false;
    this.recruited++;
    return true;
  }

  views(): UnitView[] {
    return Array.from(this.units.values(), (unit) => ({
      id: unit.id, type: unit.type, owner: unit.owner, position: { ...unit.position },
      health: unit.health, order: unit.order ? structuredClone(unit.order) : undefined, hitAt: unit.hitAt,
    }));
  }

  statistics() {
    return { recruited: this.recruited, enemiesDefeated: this.destroyed, unitsLost: this.lost, damageDealt: this.damage };
  }

  issue(ids: readonly number[], order: UnitOrder, revision: number, tick: number, structures: readonly CombatTarget[] = []): boolean {
    const group = [...new Set(ids)].sort((a, b) => a - b)
      .map((id) => this.units.get(id)).filter((unit): unit is Unit => unit?.owner === 'player' && !unit.stationary);
    if (!group.length) return false;
    if (order.type === 'attack') {
      const target = this.units.get(order.target) ?? structures.find(({ id }) => id === order.target);
      if (!target || target.owner === 'player') return false;
      for (const unit of group) this.assign(unit, order);
      return true;
    }
    if (!Number.isInteger(order.tile.x) || !Number.isInteger(order.tile.y) || !contains(this.size, order.tile)) return false;

    const groupIds = new Set(group.map(({ id }) => id));
    const reserved: Point[] = [];
    const candidates = footprintTiles({
      x: order.tile.x - 4, y: order.tile.y - 4, width: 9, height: 9,
    }).filter((tile) => contains(this.size, tile) && this.walkable(tile))
      .sort((a, b) => distance(a, order.tile) - distance(b, order.tile));
    let assigned = false;
    for (const unit of group) {
      this.assign(unit);
      const goal = candidates.find((tile) => {
        if (reserved.some((used) => equalCell(tile, used))) return false;
        if (Array.from(this.units.values()).some((other) =>
          !groupIds.has(other.id) && equalCell(cellAt(other.position), tile))) return false;
        this.searchCount++;
        const path = findPath(this.size, cellAt(unit.position), centerOf(tile), this.walkable);
        if (!path) return false;
        this.setPath(unit, path, this.key(revision, tile, 0), tick);
        return true;
      });
      if (goal) {
        unit.order = { type: order.type, tile: goal };
        reserved.push(goal);
        assigned = true;
      } else {
        // A failed retreat still stops the previous engagement.
        unit.hold = true;
      }
    }
    return assigned;
  }

  step(tick: number, revision: number, structures: readonly CombatTarget[] = [], towers: readonly Tower[] = []) {
    const targets = new Map<number, CombatTarget>(this.units);
    for (const structure of structures) targets.set(structure.id, structure);
    const hits: { attacker: CombatTarget; defender: CombatTarget; damage: number }[] = [];
    const pressured = new Set<number>();
    for (const unit of this.units.values()) {
      const stats = UNITS[unit.type];
      const enemy = this.target(unit, tick, revision, targets);
      if (enemy) {
        if (distance(unit.position, enemy.position) <= stats.range) {
          if (enemy.id < 0) pressured.add(enemy.id);
          unit.path = [];
          unit.pathKey = undefined;
          if (tick >= unit.readyAt) {
            unit.readyAt = tick + stats.cooldown;
            hits.push({ attacker: unit, defender: enemy, damage: stats.damage * damageMultiplier(unit.type, enemy.type) });
          }
        } else if (!unit.stationary) {
          // Aim slightly inside range so movement within the same target cell can still be pursued.
          const reachable = this.travel(unit, enemy.position, stats.range - 0.25, revision, tick);
          if (!reachable && unit.order?.type !== 'attack') {
            unit.unreachable = { id: enemy.id, until: tick + REPLAN_TICKS, revision };
            unit.target = undefined;
            this.travelOrder(unit, revision, tick);
          }
        }
      } else if (unit.guard) {
        this.travel(unit, unit.guard.home, this.returnRange(unit), revision, tick);
      } else this.travelOrder(unit, revision, tick);
    }
    for (const tower of towers) {
      if (tick < (this.towerReady.get(tower.id) ?? 0)) continue;
      let target: CombatTarget | undefined;
      let best = Infinity;
      for (const enemy of targets.values()) {
        if (enemy.owner === tower.owner || distance(tower.position, enemy.position) > tower.range) continue;
        const priority = distance(tower.position, enemy.position) + (enemy.id < 0 ? 100 : 0);
        if (priority < best) {
          target = enemy;
          best = priority;
        }
      }
      if (!target) continue;
      this.towerReady.set(tower.id, tick + tower.cooldown);
      hits.push({ attacker: tower, defender: target, damage: tower.damage * damageMultiplier(tower.type, target.type) });
    }
    const structureDamage = new Map<number, number>();
    for (const { attacker, defender, damage } of hits) {
      const dealt = Math.min(defender.health, damage);
      defender.health -= dealt;
      const unit = this.units.get(defender.id);
      if (unit) {
        unit.hitAt = tick;
        if (unit.guard && dealt > 0) unit.alerted = attacker.id;
      } else if (dealt > 0) {
        structureDamage.set(defender.id, (structureDamage.get(defender.id) ?? 0) + dealt);
        this.alertNest(defender.id, attacker.id);
      }
      if (attacker.owner === 'player') this.damage += dealt;
    }
    for (const unit of this.units.values()) {
      if (unit.health > 0) continue;
      this.units.delete(unit.id);
      if (unit.owner === 'player') this.lost++;
      else this.destroyed++;
    }
    return { structureDamage, pressured };
  }

  private travelOrder(unit: Unit, revision: number, tick: number) {
    if (unit.order && unit.order.type !== 'attack') {
      this.travel(unit, centerOf(unit.order.tile), 0, revision, tick);
      if (distance(unit.position, centerOf(unit.order.tile)) < 1e-7) this.assign(unit);
    }
  }

  private returnRange(unit: Unit): number {
    if (!unit.guard) return 0;
    const home = cellAt(unit.guard.home);
    return this.walkable(home) && (equalCell(cellAt(unit.position), home) || !this.occupied(home)) ? 0 : 1.5;
  }

  private target(unit: Unit, tick: number, revision: number, targets: ReadonlyMap<number, CombatTarget>): CombatTarget | undefined {
    if (unit.hold) return;
    if (unit.order?.type === 'move') return;
    if (unit.order?.type === 'attack') {
      const target = targets.get(unit.order.target);
      if (target) return target;
      this.assign(unit);
    }
    const reach = unit.stationary ? UNITS[unit.type].range : DETECTION_RANGE;
    const guard = unit.guard;
    if (guard && unit.returning) {
      if (distance(unit.position, guard.home) > this.returnRange(unit) + 0.01) {
        const attacker = unit.alerted === undefined ? undefined : targets.get(unit.alerted);
        if (attacker && distance(unit.position, attacker.position) <= UNITS[unit.type].range) return attacker;
        return;
      }
      unit.returning = false;
    }
    const withinLeash = (enemy: CombatTarget) => !guard || distance(guard.center, enemy.position) <= guard.leash;
    const ignoredTarget = (id: number) =>
      unit.unreachable?.id === id && unit.unreachable.until > tick && unit.unreachable.revision === revision;
    const existing = unit.target === undefined ? undefined : targets.get(unit.target);
    // Keep an acquired mobile target through small retreats to the current tile center during replans.
    const retentionRange = reach + (unit.stationary ? 0 : 1);
    if (existing && withinLeash(existing) && !ignoredTarget(existing.id) &&
        (guard || distance(unit.position, existing.position) <= retentionRange)) return existing;
    if (guard && existing && !withinLeash(existing)) {
      unit.target = undefined;
      unit.alerted = undefined;
      unit.returning = true;
      return;
    }
    const alerted = unit.alerted === undefined ? undefined : targets.get(unit.alerted);
    if (guard && alerted && (withinLeash(alerted) || distance(unit.position, alerted.position) <= UNITS[unit.type].range) && !ignoredTarget(alerted.id)) {
      unit.target = alerted.id;
      return alerted;
    }
    let closest: CombatTarget | undefined;
    let best = Infinity;
    for (const other of targets.values()) {
      if (other.owner === unit.owner || !withinLeash(other) || ignoredTarget(other.id)) continue;
      if (guard && distance(guard.center, other.position) > guard.aggression) continue;
      const gap = distance(unit.position, other.position);
      if ((guard || gap <= reach) && gap < best) {
        closest = other;
        best = gap;
      }
    }
    if (!closest && guard && unit.target !== undefined) unit.returning = true;
    unit.target = closest?.id;
    return closest;
  }

  private assign(unit: Unit, order?: UnitOrder): void {
    unit.order = order;
    unit.hold = false;
    unit.unreachable = undefined;
    unit.target = undefined;
    unit.path = [];
    unit.pathKey = undefined;
    unit.lastPlan = -Infinity;
  }

  private key(revision: number, tile: Point, range: number): string {
    return `${revision}:${tile.x}:${tile.y}:${range}`;
  }

  private setPath(unit: Unit, path: Point[], key: string, tick: number) {
    const center = centerOf(cellAt(unit.position));
    unit.path = distance(unit.position, center) > 1e-7 ? [center, ...path] : path;
    unit.pathKey = key;
    unit.lastPlan = tick;
  }

  private travel(unit: Unit, goal: Point, range: number, revision: number, tick: number): boolean {
    const key = this.key(revision, cellAt(goal), range);
    if (unit.pathKey !== key || (!unit.path.length && tick - unit.lastPlan >= REPLAN_TICKS)) {
      // Unit positions are fixed for one path search. Index them once before A* explores cells.
      const occupied = new Set([...this.units.values()].map(({ position }) => tileIndex(this.size, cellAt(position))));
      const passable = (tile: Point) => this.walkable(tile) && !occupied.has(tileIndex(this.size, tile)) &&
        (!unit.guard || distance(unit.guard.center, centerOf(tile)) <= unit.guard.leash);
      this.searchCount++;
      const path = findPath(this.size, cellAt(unit.position), goal, passable, range);
      this.setPath(unit, path ?? [], key, tick);
    }
    let budget = UNITS[unit.type].speed * TICK_MS / 1000;
    const reachable = unit.path.length > 0;
    while (budget > 1e-7 && unit.path[0]) {
      const next = unit.path[0];
      const gap = distance(unit.position, next);
      const step = Math.min(gap, budget);
      const position = gap <= step + 1e-7 ? next : {
        x: unit.position.x + (next.x - unit.position.x) * step / gap,
        y: unit.position.y + (next.y - unit.position.y) * step / gap,
      };
      if (!this.canEnter(unit, position)) {
        if (tick - unit.lastPlan >= REPLAN_TICKS) unit.pathKey = undefined;
        break;
      }
      unit.position = position;
      budget -= step;
      if (position === next) unit.path.shift();
    }
    return reachable;
  }

  private canEnter(unit: Unit, position: Point): boolean {
    const oldTile = cellAt(unit.position);
    const nextTile = cellAt(position);
    if (!this.walkable(nextTile)) return false;
    if (oldTile.x !== nextTile.x && oldTile.y !== nextTile.y &&
        (!this.walkable({ x: oldTile.x, y: nextTile.y }) || !this.walkable({ x: nextTile.x, y: oldTile.y }))) return false;
    for (const other of this.units.values()) {
      if (other.id !== unit.id && (distance(other.position, position) < SEPARATION ||
          equalCell(cellAt(other.position), nextTile))) return false;
    }
    return true;
  }
}
