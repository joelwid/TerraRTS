import { economicDuration } from '../sim/economy-speed';
import raw from './rocket.json';
import { amounts, positiveInteger, record } from './validation';

export const ROCKET_STAGES = ['assembly', 'preparation'] as const;
export type RocketStage = typeof ROCKET_STAGES[number];

function stage(value: unknown, name: RocketStage) {
  const entry = record(value, name);
  return Object.freeze({
    duration: economicDuration(positiveInteger(entry.seconds, name + ' seconds')),
    cost: amounts(entry.cost, name + ' cost'),
  });
}

export const ROCKET = Object.freeze({
  assembly: stage(raw.assembly, 'assembly'),
  preparation: stage(raw.preparation, 'preparation'),
});
