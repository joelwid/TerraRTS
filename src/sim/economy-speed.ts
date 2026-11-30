import { TICK_MS } from './clock';

export const ECONOMY_SPEED = 2;

export function economicDuration(seconds: number): number {
  return Math.ceil(seconds * 1000 / TICK_MS / ECONOMY_SPEED);
}
