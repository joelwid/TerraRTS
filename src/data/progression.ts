import { ECONOMY_SPEED, economicDuration } from '../sim/economy-speed';
import { TICKS_PER_MINUTE } from '../sim/clock';
import type { Cost } from '../sim/inventory';
import { BUILDINGS, type BuildingType, type Recipe } from './buildings';
import raw from './progression.json';
import { amounts, positiveInteger, record } from './validation';

export type Level = 1 | 2 | 3;
export type UpgradeLevel = 2 | 3;

interface Upgrade {
  readonly level: UpgradeLevel;
  readonly requiredPopulation: number;
  readonly duration: number;
  readonly cost: Cost;
  readonly rate?: number;
}

function increasing(value: unknown, count: number, label: string): readonly number[] {
  if (!Array.isArray(value) || value.length !== count) throw new Error(`Invalid ${label}`);
  const result = value.map((entry) => positiveInteger(entry, label));
  if (result.some((entry, i) => i > 0 && entry <= result[i - 1]!)) throw new Error(`Unordered ${label}`);
  return Object.freeze(result);
}

export const MILESTONES = increasing(raw.milestones, 4, 'population milestones');
const capacity = increasing(raw.residenceCapacity, 3, 'residence capacities');
const durations = increasing(raw.upgradeSeconds, 2, 'upgrade durations');
const byBuilding = new Map<string, readonly Upgrade[]>();

export const UPGRADE_GROUPS = Object.freeze(Object.entries(raw.groups).map(([id, value]) => {
  const group = record(value, id);
  const { label, buildings, costs } = group;
  if (typeof label !== 'string' || !Array.isArray(buildings) || !Array.isArray(costs) || costs.length !== 2) {
    throw new Error(`Invalid upgrade group ${id}`);
  }
  const requirements = increasing(group.requirements, 2, id + ' requirements');
  const rates = group.rates === undefined ? undefined : increasing(group.rates, 2, id + ' rates');
  const upgrades = Object.freeze(([2, 3] as const).map((level, index): Upgrade => {
    const requiredPopulation = requirements[index]!;
    const rate = rates?.[index];
    if (!MILESTONES.includes(requiredPopulation) || (rate && TICKS_PER_MINUTE % rate !== 0)) {
      throw new Error(`Invalid level ${level} for ${id}`);
    }
    return Object.freeze({
      level, requiredPopulation, rate: rate && rate * ECONOMY_SPEED,
      duration: economicDuration(durations[index]!),
      cost: amounts(costs[index], id + ' upgrade cost'),
    });
  }));
  for (const building of buildings) {
    if (typeof building !== 'string' || byBuilding.has(building)) throw new Error(`Invalid group member in ${id}`);
    byBuilding.set(building, upgrades);
  }
  return Object.freeze({ label, upgrades, available: buildings.some((building) => Object.hasOwn(BUILDINGS, building)) });
}));

export function nextUpgrade(type: BuildingType, level: Level): Upgrade | undefined {
  return byBuilding.get(type)?.[level - 1];
}

export function capacityAt(type: BuildingType, level: Level): number {
  return type === 'residence' ? capacity[level - 1]! : 0;
}

export function recipeAt(type: BuildingType, level: Level): Recipe | undefined {
  const base = BUILDINGS[type].production;
  const rate = level > 1 ? byBuilding.get(type)?.[level - 2]?.rate : undefined;
  if (!base || !rate) return base;
  return { ...base, batchesPerMinute: rate, interval: TICKS_PER_MINUTE * ECONOMY_SPEED / rate };
}
