import { BUILDINGS } from '../data/buildings';
import { ROCKET, ROCKET_STAGES } from '../data/rocket';
import { TICK_MS } from '../sim/clock';
import { RESOURCES } from '../sim/inventory';
import type { Match } from '../sim/match';
import type { RocketAction } from '../sim/rocket';
import { describeAmounts, titleCase } from './hud';

const ACTION_LABEL: Record<RocketAction, string> = {
  assembly: 'Begin assembly',
  preparation: 'Begin launch preparation',
  launch: 'Launch rocket',
};

const STAGE_NAME = { assembly: 'Rocket assembly', preparation: 'Launch preparation' };

function time(ticks: number): string {
  const seconds = Math.floor(ticks * TICK_MS / 1000);
  return [Math.floor(seconds / 60), seconds % 60].map((value) => String(value).padStart(2, '0')).join(':');
}

export class MatchHud {
  private readonly timer = document.querySelector('#match-time')!;
  private readonly menu = document.querySelector<HTMLDialogElement>('#menu')!;
  private readonly results = document.querySelector<HTMLDialogElement>('#results')!;
  private readonly start = document.querySelector<HTMLButtonElement>('#menu-start')!;
  private readonly sandbox = document.querySelector<HTMLButtonElement>('#menu-debug')!;
  private readonly resume = document.querySelector<HTMLButtonElement>('#menu-continue')!;
  private readonly pause = document.querySelector<HTMLButtonElement>('#match-pause')!;
  private readonly normal = document.querySelector<HTMLButtonElement>('#speed-normal')!;
  private readonly fast = document.querySelector<HTMLButtonElement>('#speed-fast')!;
  private readonly status = document.querySelector('#rocket-status')!;
  private readonly progress = document.querySelector<HTMLProgressElement>('#rocket-progress')!;
  private readonly action = document.querySelector<HTMLButtonElement>('#rocket-action')!;
  private readonly stages: HTMLElement[] = [];
  private started = false;

  constructor(private readonly match: Match, onRestart: (debug: boolean) => void, onRocket: (action: RocketAction) => void) {
    const list = document.querySelector('#rocket-requirements')!;
    const port = BUILDINGS.spaceport;
    const requirements = [
      port,
      ...ROCKET_STAGES.map((stage) => ({ name: STAGE_NAME[stage], ...ROCKET[stage] })),
    ];
    for (const { name, cost, duration } of requirements) {
      const row = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = name;
      const detail = document.createElement('small');
      detail.textContent = `${describeAmounts(cost)} · ${duration * TICK_MS / 1000}s`;
      row.append(title, detail);
      list.append(row);
      this.stages.push(row);
    }
    const startMatch = (debug = false) => {
      this.started = true;
      this.menu.close();
      this.results.close();
      onRestart(debug);
    };
    this.start.addEventListener('click', () => startMatch());
    this.sandbox.addEventListener('click', () => startMatch(true));
    this.resume.addEventListener('click', () => this.menu.close());
    document.querySelector('#results-restart')!.addEventListener('click', () => startMatch(this.match.world.debug));
    document.querySelector('#open-menu')!.addEventListener('click', () => this.openMenu());
    document.querySelector('#results-menu')!.addEventListener('click', () => {
      this.results.close();
      this.openMenu();
    });
    this.menu.addEventListener('cancel', (event) => { if (!this.started || this.match.world.ended) event.preventDefault(); });
    this.results.addEventListener('cancel', (event) => event.preventDefault());
    this.pause.addEventListener('click', () => this.togglePause());
    this.normal.addEventListener('click', () => { this.match.speed = 1; this.showControls(); });
    this.fast.addEventListener('click', () => { this.match.speed = 2; this.showControls(); });
    this.action.addEventListener('click', () => onRocket(this.match.world.rocketView().next));
    this.openMenu();
  }

  get playing(): boolean {
    return this.started && !this.menu.open && !this.results.open && !this.match.world.ended;
  }

  togglePause(): void {
    if (!this.playing) return;
    this.match.paused = !this.match.paused;
    this.showControls();
  }

  showControls(): void {
    this.pause.textContent = this.match.paused ? 'Resume' : 'Pause';
    this.normal.setAttribute('aria-pressed', String(this.match.speed === 1));
    this.fast.setAttribute('aria-pressed', String(this.match.speed === 2));
  }

  showTick(): void {
    const { world } = this.match;
    this.timer.textContent = time(world.tick);
    const { spaceport, next, remainingTicks, won } = world.rocketView();
    const milestone = next === 'assembly' ? 1 : next === 'preparation' ? 2 : 3;
    this.stages.forEach((row, index) => {
      row.dataset.complete = String(spaceport?.complete === true && index < milestone);
      row.dataset.current = String(!won && index === (spaceport?.complete ? milestone : 0));
    });

    let message = 'Build a Spaceport on a claimed 6×6 footprint.';
    let ticks = 0;
    let duration = 0;
    if (spaceport && !spaceport.complete) {
      message = 'Building the Spaceport';
      duration = BUILDINGS.spaceport.duration;
      ticks = spaceport.remainingTicks;
    } else if (spaceport?.complete) {
      if (next !== 'launch' && remainingTicks > 0) {
        message = spaceport.active ? STAGE_NAME[next] : 'Spaceport outside territory · progress paused';
        duration = ROCKET[next].duration;
        ticks = remainingTicks;
      } else if (won) message = 'Rocket launched';
      else if (!spaceport.active) message = 'Reclaim the Spaceport to continue.';
      else if (world.rocketIssue(next) === 'insufficient-stock') message = 'Waiting for required resources.';
      else message = next === 'launch' ? 'Ready for launch.' : 'Ready to begin.';
    }
    this.status.textContent = ticks > 0 ? `${message} · ${Math.ceil(ticks * TICK_MS / 1000)}s left` : message;
    this.progress.hidden = ticks === 0;
    if (ticks > 0) {
      this.progress.max = duration;
      this.progress.value = duration - ticks;
    }
    this.action.hidden = !spaceport?.complete || remainingTicks > 0 || won;
    this.action.disabled = world.rocketIssue(next) !== undefined;
    this.action.textContent = ACTION_LABEL[next];
  }

  showResults(): void {
    const { tick, buildingsCompleted, claimedTiles, upgradesCompleted, population, peakPopulation, hubs, buildings, stock, produced, military, aliens } = this.match.world.statistics();
    document.querySelector('#results-title')!.textContent = this.match.world.lost ? 'Defeat · Starting Outpost destroyed' : 'Rocket launched';
    const summary = document.querySelector('#results-match')!;
    summary.replaceChildren();
    for (const [label, value] of [
      ['Match time', time(tick)], ['Buildings completed', buildingsCompleted], ['Upgrades completed', upgradesCompleted],
      ['Population', population], ['Peak population', peakPopulation],
      ['Standing buildings', buildings], ['Connected claim buildings', hubs], ['Claimed tiles', claimedTiles],
      ['Units recruited', military.recruited], ['Enemies defeated', military.enemiesDefeated],
      ['Units lost', military.unitsLost], ['Damage dealt', military.damageDealt],
      ['Nests destroyed', aliens.nestsDestroyed], ['Buildings lost', aliens.buildingsLost],
      ['Nest rewards', describeAmounts(aliens.rewards) || 'None'],
    ]) {
      const term = document.createElement('dt');
      term.textContent = String(label);
      const detail = document.createElement('dd');
      detail.textContent = String(value);
      summary.append(term, detail);
    }
    const table = document.querySelector('#results-resources')!;
    table.replaceChildren(...RESOURCES.map((resource) => {
      const row = document.createElement('tr');
      const label = document.createElement('th');
      label.scope = 'row';
      label.textContent = titleCase(resource);
      row.append(label);
      row.insertCell().textContent = String(produced[resource]);
      row.insertCell().textContent = String(stock[resource]);
      return row;
    }));
    this.results.showModal();
  }

  private openMenu(): void {
    this.start.textContent = this.started ? 'Restart match' : 'Start match';
    if (this.match.world.debug) this.start.textContent = 'Start peaceful match';
    this.sandbox.textContent = this.match.world.debug ? 'Restart combat sandbox' : 'Combat sandbox';
    this.resume.hidden = !this.started || this.match.world.ended;
    this.menu.showModal();
  }
}
