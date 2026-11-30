import { TICK_MS } from '../sim/clock';
import type { BuildingType } from './buildings';
import type { Level } from './progression';
import raw from './defence.json';
import { amounts, positiveInteger } from './validation';

export const NEST_SIZES = ['small', 'medium', 'large'] as const;
export type NestSize = typeof NEST_SIZES[number];
const positive = positiveInteger;
export const NESTS = Object.freeze(Object.fromEntries(NEST_SIZES.map((size) => {
  const entry = raw.aliens.sizes[size];
  const min = positive(entry.min, 'minimum defenders');
  const max = positive(entry.max, 'maximum defenders');
  if (max < min) throw new Error('Invalid defender cap');
  return [size, Object.freeze({ min, max, health: positive(entry.health, 'nest health'), reward: amounts(entry.reward, 'nest reward') })];
}))) as Readonly<Record<NestSize, { min: number; max: number; health: number; reward: ReturnType<typeof amounts> }>>;
const toTicks = (seconds: number) => positive(seconds, 'combat duration') * 1000 / TICK_MS;
export const ALIENS = Object.freeze({
  aggression: positive(raw.aliens.aggression, 'aggression radius'),
  leash: positive(raw.aliens.leash, 'pursuit limit'),
  respawn: toTicks(raw.aliens.respawnSeconds),
});
if (ALIENS.leash <= ALIENS.aggression) throw new Error('Pursuit limit must exceed aggression radius');
const towerLevels = raw.tower.levels.map(({ health, damage, range }) => Object.freeze({
  health: positive(health, 'tower health'), damage: positive(damage, 'tower damage'),
  range: positive(range, 'tower range'), cooldown: toTicks(raw.tower.intervalSeconds),
}));
if (towerLevels.length !== 3) throw new Error('Expected three tower levels');
export const towerAt = (level: Level) => towerLevels[level - 1]!;
const health = Object.fromEntries(Object.entries(raw.buildingHealth).map(([id, value]) => [id, positive(value, 'building health')]));
export function buildingHealth(type: BuildingType, level: Level): number {
  if (type === 'defenceTower') return towerAt(level).health;
  return health[type] ?? health.ordinary!;
}
const { ironPerHealth, toolsPerHealth } = raw.repair;
if (![ironPerHealth, toolsPerHealth].every((value) => Number.isFinite(value) && value > 0)) throw new Error('Invalid repair costs');
export const REPAIR = Object.freeze({ quietTicks: toTicks(raw.repair.quietSeconds), ironPerHealth, toolsPerHealth });
