import { contains, tileIndex, type Point, type Size } from './grid';

export const cellAt = ({ x, y }: Point): Point => ({ x: Math.floor(x), y: Math.floor(y) });
export const centerOf = ({ x, y }: Point): Point => ({ x: x + 0.5, y: y + 0.5 });
export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
export const equalCell = (a: Point, b: Point): boolean => a.x === b.x && a.y === b.y;
export type Walkable = (tile: Point) => boolean;

interface Entry {
  readonly index: number;
  readonly point: Point;
  readonly cost: number;
  readonly estimate: number;
}

class OpenSet {
  private readonly entries: Entry[] = [];

  private before(a: Entry, b: Entry): boolean {
    return a.estimate < b.estimate || (a.estimate === b.estimate && a.index < b.index);
  }

  push(entry: Entry): void {
    let index = this.entries.length;
    this.entries.push(entry);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (!this.before(entry, this.entries[parent]!)) break;
      this.entries[index] = this.entries[parent]!;
      index = parent;
    }
    this.entries[index] = entry;
  }

  pop(): Entry | undefined {
    const first = this.entries[0];
    const tail = this.entries.pop();
    if (!tail || this.entries.length === 0) return first;
    let index = 0;
    while (index * 2 + 1 < this.entries.length) {
      let child = index * 2 + 1;
      if (this.entries[child + 1] && this.before(this.entries[child + 1]!, this.entries[child]!)) child++;
      if (!this.before(this.entries[child]!, tail)) break;
      this.entries[index] = this.entries[child]!;
      index = child;
    }
    this.entries[index] = tail;
    return first;
  }
}

export function findPath(size: Size, start: Point, goal: Point, walkable: Walkable, range = 0): Point[] | undefined {
  if (!contains(size, start) || !contains(size, cellAt(goal))) return;
  const goalCell = cellAt(goal);
  if (range === 0 && !walkable(goalCell) && !equalCell(start, goalCell)) return;
  const heuristic = (point: Point) => range
    ? Math.max(0, distance(centerOf(point), goal) - range)
    : distance(point, goalCell);
  const source = tileIndex(size, start);
  const open = new OpenSet();
  const costs = new Map([[source, 0]]);
  const parents = new Map<number, number>();
  open.push({ index: source, point: start, cost: 0, estimate: heuristic(start) });

  for (let current = open.pop(); current; current = open.pop()) {
    if (costs.get(current.index) !== current.cost) continue;
    if (heuristic(current.point) === 0) {
      const path: Point[] = [];
      for (let index = current.index; index !== source; index = parents.get(index)!) {
        path.push(centerOf({ x: index % size.width, y: Math.floor(index / size.width) }));
      }
      return path.reverse();
    }
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const next = { x: current.point.x + dx, y: current.point.y + dy };
        if (!contains(size, next) || !walkable(next)) continue;
        if (dx && dy && (!walkable({ x: next.x, y: current.point.y }) ||
            !walkable({ x: current.point.x, y: next.y }))) continue;
        const cost = current.cost + Math.hypot(dx, dy);
        const index = tileIndex(size, next);
        if (cost >= (costs.get(index) ?? Infinity)) continue;
        costs.set(index, cost);
        parents.set(index, current.index);
        open.push({ index, point: next, cost, estimate: cost + heuristic(next) });
      }
    }
  }
}
