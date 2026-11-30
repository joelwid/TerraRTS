import type Phaser from 'phaser';
import { UNITS } from '../data/units';
import type { Point } from '../sim/grid';
import type { UnitView } from '../sim/military';
import { centerOf } from '../sim/navigation';
import { diamond, project } from './isometric';

export function unitMarker(unit: UnitView): Point {
  const base = project(unit.position);
  return { x: base.x, y: base.y - 10 };
}

export function drawUnit(graphics: Phaser.GameObjects.Graphics, unit: UnitView, selected: boolean, tick: number) {
  const feet = project(unit.position);
  const marker = unitMarker(unit);
  const color = unit.owner === 'alien' ? 0xd584c8 : unit.owner !== 'player' ? 0xc36963 : unit.type === 'infantry' ? 0x9bd1b0 :
    unit.type === 'armored' ? 0x91b9df : 0xddbb79;
  graphics.fillStyle(0x1b1513, 0.55).fillEllipse(feet.x, feet.y, 22, 10);
  if (selected) graphics.lineStyle(2, 0xf6e3b5).strokeEllipse(feet.x, feet.y, 26, 13);
  graphics.fillStyle(tick - unit.hitAt < 3 ? 0xffeee0 : color);
  if (unit.type === 'infantry') graphics.fillCircle(marker.x, marker.y - 2, 7);
  else if (unit.type === 'armored') {
    graphics.fillPoints(diamond({ x: unit.position.x - 0.28, y: unit.position.y - 0.28, width: 0.56, height: 0.56 })
      .map(({ x, y }) => ({ x, y: y - 8 })), true);
    graphics.fillStyle(0x22313a).fillRect(marker.x - 4, marker.y - 4, 9, 4);
  } else {
    graphics.fillTriangle(marker.x - 10, marker.y + 3, marker.x + 10, marker.y + 3, marker.x, marker.y - 12);
  }
  if (unit.owner === 'alien') graphics.lineStyle(1, 0xf6c3ed).strokeCircle(marker.x, marker.y - 3, 10);
  graphics.fillStyle(0x281c1b).fillRect(marker.x - 12, marker.y - 19, 24, 4);
  graphics.fillStyle(color).fillRect(marker.x - 11, marker.y - 18, 22 * unit.health / UNITS[unit.type].health, 2);
}

export function drawDestinations(graphics: Phaser.GameObjects.Graphics, units: readonly UnitView[], selected: ReadonlySet<number>, structures: readonly { id: number; center: Point }[] = []) {
  for (const unit of units) {
    if (!selected.has(unit.id) || !unit.order) continue;
    const order = unit.order;
    const point = order.type === 'attack'
      ? units.find(({ id }) => id === order.target)?.position ?? structures.find(({ id }) => id === order.target)?.center
      : centerOf(order.tile);
    if (!point) continue;
    const { x, y } = project(point);
    const color = order.type !== 'move' ? 0xfa9c82 : 0xc1dba8;
    graphics.lineStyle(2, color, 0.8).strokeEllipse(x, y, 20, 10);
  }
}
