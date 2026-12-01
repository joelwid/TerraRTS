import { ECONOMY_SPEED, economicDuration } from '../sim/economy-speed';
import { TICKS_PER_MINUTE } from '../sim/clock';
import type { Size } from '../sim/grid';
import type { Cost } from '../sim/inventory';
import { amounts, positiveInteger, record } from './validation';
import type { Tile } from './map';
import raw from './buildings.json';

export const BUILDING_TYPES = [
  'outpost', 'hub', 'scanner', 'terraformer', 'forestry', 'farm', 'ironMine',
  'waterTower', 'siliconMine', 'blacksmith', 'factory', 'armory', 'spaceport', 'residence', 'barracks', 'defenceTower',
] as const;

export type BuildingType = typeof BUILDING_TYPES[number];

export function claimsTerritory(type: BuildingType): type is 'outpost' | 'hub' {
  return type === 'outpost' || type === 'hub';
}

export interface Recipe {
  readonly batchesPerMinute: number;
  readonly interval: number;
  readonly inputs: Cost;
  readonly outputs: Cost;
}

interface BuildingDefinition extends Readonly<Size> {
  readonly name: string;
  readonly duration: number;
  readonly radius?: number;
  readonly demolitionRefund: number;
  readonly cost: Cost;
  readonly fertile: boolean;
  readonly deposit?: NonNullable<Tile['deposit']>['resource'];
  readonly production?: Recipe;
}

function loadRecipe(value: unknown, kind: BuildingType): Recipe {
  const entry = record(value, `${kind} production`);
  const batchesPerMinute = positiveInteger(entry.batchesPerMinute, `${kind} batches per minute`);
  if (TICKS_PER_MINUTE % batchesPerMinute !== 0) throw new Error(`Invalid tick interval for ${kind}`);
  const inputs = amounts(entry.inputs, `${kind} inputs`);
  const outputs = amounts(entry.outputs, `${kind} outputs`);
  if (Object.keys(outputs).length === 0) throw new Error(`Missing outputs for ${kind}`);
  return Object.freeze({ batchesPerMinute: batchesPerMinute * ECONOMY_SPEED, interval: TICKS_PER_MINUTE / batchesPerMinute, inputs, outputs });
}

function loadDefinition(value: unknown, kind: BuildingType): BuildingDefinition {
  const entry = record(value, kind);
  const { name, demolitionRefund, deposit, fertile } = entry;
  if (typeof name !== 'string' || name.trim() === '') throw new Error(`Invalid ${kind} name`);
  if (typeof demolitionRefund !== 'number' || !Number.isFinite(demolitionRefund) ||
      demolitionRefund < 0 || demolitionRefund > 1) {
    throw new Error(`Invalid ${kind} demolition refund`);
  }
  const width = positiveInteger(entry.width, `${kind} width`);
  const height = positiveInteger(entry.height, `${kind} height`);
  if (deposit !== undefined &&
      ((deposit !== 'water' && deposit !== 'iron' && deposit !== 'silicon') || width !== 2 || height !== 2)) {
    throw new Error(`Invalid deposit requirement for ${kind}`);
  }
  if (fertile !== undefined && typeof fertile !== 'boolean') throw new Error(`Invalid fertility requirement for ${kind}`);
  const infrastructure = claimsTerritory(kind) || kind === 'scanner' || kind === 'terraformer';
  return Object.freeze({
    name, width, height, deposit, fertile: fertile === true, demolitionRefund,
    duration: economicDuration(positiveInteger(entry.seconds, `${kind} duration`)),
    radius: infrastructure ? positiveInteger(entry.radius, `${kind} radius`) : undefined,
    cost: amounts(entry.cost, `${kind} cost`),
    production: entry.production === undefined ? undefined : loadRecipe(entry.production, kind),
  });
}

export const BUILDINGS: Readonly<Record<BuildingType, BuildingDefinition>> = Object.freeze(
  Object.fromEntries(BUILDING_TYPES.map((kind) => [kind, loadDefinition(raw[kind], kind)])) as Record<BuildingType, BuildingDefinition>,
);
