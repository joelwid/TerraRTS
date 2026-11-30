import { ECONOMY_SPEED } from '../sim/economy-speed';
import { TICK_MS } from '../sim/clock';
import type { Cost } from '../sim/inventory';
import type { Level } from './progression';
import raw from './units.json';
import { amounts, positiveInteger, record } from './validation';

export const UNIT_TYPES = ['infantry', 'armored', 'antiArmored'] as const;
export type UnitType = typeof UNIT_TYPES[number];

interface UnitDefinition {
  readonly name: string;
  readonly cost: Cost;
  readonly seconds: number;
  readonly work: number;
  readonly health: number;
  readonly damage: number;
  readonly cooldown: number;
  readonly range: number;
  readonly speed: number;
  readonly counters: UnitType;
}

const training = raw.recruitmentWorkPerTick.map((value) => positiveInteger(value, 'recruitment rate'));
if (training.length !== 3) throw new Error('Invalid recruitment rates');

export function recruitmentRate(level: Level): number {
  return training[level - 1]! * ECONOMY_SPEED;
}

function definition(type: UnitType): UnitDefinition {
  const data = record(raw.units[type], type);
  const { name, range, speed, interval, counters } = data;
  if (typeof name !== 'string' || !name || typeof speed !== 'number' || !Number.isFinite(speed) || speed <= 0 ||
      typeof interval !== 'number' || !Number.isSafeInteger(interval * 1000 / TICK_MS) || interval <= 0 ||
      typeof range !== 'number' || !Number.isFinite(range) || range <= 0 ||
      !UNIT_TYPES.some((other) => other === counters && other !== type)) throw new Error(`Invalid unit ${type}`);
  const seconds = positiveInteger(data.seconds, type + ' recruitment time');
  return Object.freeze({
    name, cost: amounts(data.cost, type + ' cost'), seconds: seconds / ECONOMY_SPEED, work: seconds * 1000 / TICK_MS * training[0]!,
    health: positiveInteger(data.health, type + ' health'), damage: positiveInteger(data.damage, type + ' damage'),
    speed, range, cooldown: interval * 1000 / TICK_MS, counters: counters as UnitType,
  });
}

export const UNITS = Object.freeze(Object.fromEntries(
  UNIT_TYPES.map((type) => [type, definition(type)]),
)) as Readonly<Record<UnitType, UnitDefinition>>;
