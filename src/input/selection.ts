import type { Point } from '../sim/grid';
import type { UnitView } from '../sim/military';

export function pickUnit(units: readonly UnitView[], cursor: Point, marker: (unit: UnitView) => Point): UnitView | undefined {
  return units.filter((unit) => {
    const point = marker(unit);
    return Math.abs(point.x - cursor.x) <= 14 && Math.abs(point.y - cursor.y) <= 14;
  }).sort((a, b) => b.position.x + b.position.y - a.position.x - a.position.y || b.id - a.id)[0];
}

export function boxSelection(
  units: readonly UnitView[], start: Point, end: Point, marker: (unit: UnitView) => Point,
): number[] {
  return units.filter((unit) => {
    const { x, y } = marker(unit);
    return unit.owner === 'player' && x >= Math.min(start.x, end.x) && x <= Math.max(start.x, end.x) &&
      y >= Math.min(start.y, end.y) && y <= Math.max(start.y, end.y);
  }).map(({ id }) => id);
}
