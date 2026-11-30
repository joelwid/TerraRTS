import { RESOURCES, type Cost, type Resource } from '../sim/inventory';

export function record(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`Invalid ${label}`);
  return value as Record<string, unknown>;
}

export function positiveInteger(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) throw new Error(`Invalid ${label}`);
  return value;
}

export function amounts(value: unknown, label: string): Cost {
  const entry = record(value, label);
  const result: Partial<Record<Resource, number>> = {};
  for (const resource of Object.keys(entry)) {
    if (!RESOURCES.some((known) => known === resource)) throw new Error(`Unknown resource ${resource}`);
  }
  for (const resource of RESOURCES) {
    if (Object.hasOwn(entry, resource)) result[resource] = positiveInteger(entry[resource], `${label} ${resource}`);
  }
  return Object.freeze(result);
}
