import { recruitmentRate, UNITS, UNIT_TYPES, type UnitType } from '../data/units';
import { TICK_MS } from '../sim/clock';
import type { UnitView } from '../sim/military';
import type { BuildingView, World } from '../sim/world';
import { describeAmounts } from './hud';

export class MilitaryHud {
  private readonly panel = document.querySelector<HTMLElement>('#military-hud')!;
  private readonly orders = document.querySelector<HTMLElement>('#unit-orders')!;
  private readonly selection = document.querySelector('#unit-selection')!;
  private readonly mode = document.querySelector('#attack-move')!;
  private readonly recruitment = document.querySelector<HTMLElement>('#recruitment')!;
  private readonly queue = document.querySelector('#recruit-queue')!;
  private readonly buttons = new Map<UnitType, HTMLButtonElement>();
  private queueIds: number[] = [];

  constructor(onRecruit: (type: UnitType) => void, private readonly onCancel: (id: number) => void, onMode: () => void) {
    this.mode.addEventListener('click', onMode);
    const options = document.querySelector('#recruit-options')!;
    for (const type of UNIT_TYPES) {
      const button = document.createElement('button');
      button.type = 'button';
      button.addEventListener('click', () => onRecruit(type));
      options.append(button);
      this.buttons.set(type, button);
    }
  }

  show(world: World, building: BuildingView | undefined, units: readonly UnitView[], attackMove: boolean): void {
    const barracks = building?.type === 'barracks' && building.complete ? building : undefined;
    this.panel.hidden = !barracks && units.length === 0;
    this.orders.hidden = units.length === 0;
    this.recruitment.hidden = !barracks;
    this.mode.setAttribute('aria-pressed', String(attackMove));
    const [single] = units;
    if (units.length === 1 && single) {
      const def = UNITS[single.type];
      this.selection.textContent = `${def.name} ${single.health}/${def.health} HP · ${def.damage} damage / ${def.cooldown * TICK_MS / 1000}s · range ${def.range} · speed ${def.speed}`;
    } else if (units.length > 1) {
      const groups = UNIT_TYPES.flatMap((type) => {
        const members = units.filter((unit) => unit.type === type);
        if (!members.length) return [];
        const health = members.reduce((total, unit) => total + unit.health, 0);
        return [`${UNITS[type].name} ×${members.length} · ${health}/${UNITS[type].health * members.length} HP`];
      });
      this.selection.textContent = groups.join(' | ');
    }
    if (!barracks) return;

    for (const [type, button] of this.buttons) {
      const def = UNITS[type];
      const rate = recruitmentRate(barracks.level);
      const duration = Math.ceil(def.work / rate) * TICK_MS / 1000;
      button.textContent = `Recruit ${def.name} · ${duration}s · ${describeAmounts(def.cost)}`;
      const issue = world.recruitmentIssue(barracks.id, type);
      button.disabled = issue !== undefined;
      button.title = issue === 'insufficient-stock' ? 'Insufficient stock' : issue ? 'Barracks inactive or upgrading' : '';
    }
    const items = world.recruitmentQueue(barracks.id);
    if (items.length !== this.queueIds.length || items.some(({ id }, i) => id !== this.queueIds[i])) {
      this.queueIds = items.map(({ id }) => id);
      this.queue.replaceChildren(...items.map(({ id, unit }) => {
        const row = document.createElement('li');
        const status = document.createElement('span');
        const progress = document.createElement('progress');
        progress.setAttribute('aria-label', UNITS[unit].name + ' training progress');
        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.textContent = 'Cancel ' + UNITS[unit].name;
        cancel.addEventListener('click', () => this.onCancel(id));
        row.append(status, progress, cancel);
        return row;
      }));
    }
    items.forEach(({ unit, remainingWork, work }, index) => {
      const row = this.queue.children[index]!;
      let status = 'Queued';
      if (index === 0) {
        if (!barracks.active || barracks.upgrade) status = 'Training paused';
        else status = remainingWork === 0 ? 'Waiting for spawn' : 'Training';
      }
      row.querySelector('span')!.textContent = `${UNITS[unit].name} · ${status}`;
      const progress = row.querySelector('progress')!;
      progress.max = work;
      progress.value = work - remainingWork;
    });
  }
}
