import { BUILDINGS, BUILDING_TYPES, type BuildingType } from '../data/buildings';
import { UPGRADE_GROUPS } from '../data/progression';
import { recruitmentRate, UNITS } from '../data/units';
import { towerAt } from '../data/defence';
import { TICK_MS } from '../sim/clock';
import type { Point } from '../sim/grid';
import { RESOURCES, type Cost, type Resource, type Stock } from '../sim/inventory';
import type { BuildingView, PlacementIssue, World } from '../sim/world';

const ISSUE_TEXT: Record<PlacementIssue, string> = {
  'units-in-footprint': 'Move units off the footprint before building.',
  'spaceport-exists': 'The colony already has a Spaceport or a Spaceport site.',
  'outside-map': 'The footprint extends beyond the map.',
  unbuildable: 'The footprint crosses unbuildable terrain.',
  occupied: 'The footprint overlaps a building or construction site.',
  unclaimed: 'The entire footprint must be in claimed territory.',
  'requires-fertile-soil': 'Every tile in the footprint needs fertile soil.',
  'requires-matching-deposit': 'Align the footprint exactly over a matching 2×2 deposit.',
  'insufficient-stock': 'Insufficient stock. Pause processors if you need to save their inputs for construction.',
};

const BUILD_DESCRIPTION: Partial<Record<BuildingType, string>> = {
  defenceTower: 'Automatically defends against nearby aliens.',
  barracks: 'Recruit infantry, armored, and anti-armored units.',
  residence: 'Adds population on completion. Population milestones unlock upgrades.',
  spaceport: 'Build the Spaceport to assemble and launch the rocket.',
  hub: 'Claims and scans nearby tiles when connected to the original Hub.',
  scanner: 'Scans nearby tiles on completion, including unclaimed terrain.',
  terraformer: 'Fertilizes nearby claimed soil while operational.',
};

const ticksToSeconds = (ticks: number) => ticks * TICK_MS / 1000;

export function titleCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const PRODUCTION_LABEL = {
  running: 'Producing',
  shortage: 'Waiting for inputs',
  paused: 'Production paused',
  inactive: 'Outside territory',
};

const STARTER_BUILDINGS = ['terraformer', 'forestry', 'ironMine', 'blacksmith'] as const;

export function describeAmounts(cost: Cost): string {
  return RESOURCES.flatMap((resource) => {
    const amount = cost[resource];
    return amount ? [`${amount} ${resource}`] : [];
  }).join(' + ');
}

function buildDescription(type: BuildingType): string {
  const def = BUILDINGS[type];
  if (!def.production) return BUILD_DESCRIPTION[type] ?? '';
  const { inputs, outputs, batchesPerMinute } = def.production;
  const recipe = describeAmounts(inputs);
  const output = describeAmounts(outputs);
  let requirement = '';
  if (def.fertile) requirement = ' Requires a fully fertile footprint.';
  if (def.deposit) requirement = ` Requires one exact 2×2 ${def.deposit} deposit.`;
  return `${recipe ? recipe + ' → ' : ''}${output} per batch · ${batchesPerMinute} batches/min.${requirement}`;
}

export class ColonyHud {
  private readonly stock = document.querySelector('#stock')!;
  private readonly placement = document.querySelector<HTMLOutputElement>('#placement')!;
  private readonly selection = document.querySelector<HTMLOutputElement>('#selection')!;
  private readonly progress = document.querySelector<HTMLProgressElement>('#construction-progress')!;
  private readonly population = document.querySelector('#population')!;
  private readonly upgradeControls = document.querySelector<HTMLElement>('#upgrade-controls')!;
  private readonly upgradeDescription = document.querySelector('#upgrade-description')!;
  private readonly upgradeProgress = document.querySelector<HTMLProgressElement>('#upgrade-progress')!;
  private readonly upgradeAction = document.querySelector<HTMLButtonElement>('#upgrade-action')!;
  private readonly repairCost = document.querySelector<HTMLElement>('#repair-cost')!;
  private readonly repairAction = document.querySelector<HTMLButtonElement>('#repair-action')!;
  private readonly combatNotice = document.querySelector('#combat-notice')!;
  private readonly rates = document.querySelector('#production-rates')!;
  private readonly productionPanel = document.querySelector<HTMLDetailsElement>('.production-panel')!;
  private readonly productionAction = document.querySelector<HTMLButtonElement>('#production-action')!;
  private readonly action = document.querySelector<HTMLButtonElement>('#building-action')!;
  private readonly feedback = document.querySelector<HTMLOutputElement>('#feedback')!;
  private readonly tick = document.querySelector('#tick')!;
  private readonly buildButtons = new Map<BuildingType, HTMLButtonElement>();

  constructor(
    onBuild: (type: BuildingType) => void, onRemove: () => void, onPause: () => void, onUpgrade: () => void, onRepair: () => void, world: () => World,
  ) {
    const toolbar = document.querySelector('#build-options')!;
    const category = document.querySelector<HTMLSelectElement>('#build-category')!;
    const groups: Record<BuildingType, string> = {
      hub: 'territory', scanner: 'territory', terraformer: 'territory',
      forestry: 'raw', farm: 'raw', ironMine: 'raw', waterTower: 'raw', siliconMine: 'raw',
      residence: 'economy', blacksmith: 'economy', factory: 'economy', armory: 'military',
      barracks: 'military', defenceTower: 'military', spaceport: 'rocket',
    };
    category.addEventListener('change', () => {
      for (const [type, button] of this.buildButtons) {
        button.hidden = category.value !== 'all' && category.value !== groups[type];
      }
    });
    for (const type of BUILDING_TYPES) {
      const def = BUILDINGS[type];
      const button = document.createElement('button');
      const label = document.createElement('strong');
      const details = document.createElement('small');
      const cost = RESOURCES.flatMap((resource) => {
        const amount = def.cost[resource];
        return amount ? [`${amount} ${resource}`] : [];
      }).join(' · ');
      label.textContent = def.name;
      details.textContent = `${def.width}×${def.height} · ${ticksToSeconds(def.duration)}s · ${cost}`;
      button.type = 'button';
      button.title = buildDescription(type);
      button.setAttribute('aria-pressed', 'false');
      button.append(label, details);
      button.addEventListener('click', () => onBuild(type));
      toolbar.append(button);
      this.buildButtons.set(type, button);
    }
    this.action.addEventListener('click', onRemove);
    this.repairAction.addEventListener('click', onRepair);
    this.upgradeAction.addEventListener('click', onUpgrade);
    this.productionAction.addEventListener('click', onPause);
    this.productionPanel.addEventListener('toggle', () => this.showProduction(world()));
  }

  showStock(stock: Stock): void {
    this.stock.replaceChildren(...RESOURCES.map((resource) => {
      const item = document.createElement('li');
      const value = document.createElement('strong');
      value.textContent = String(stock[resource]);
      item.append(`${titleCase(resource)} `, value);
      return item;
    }));
  }

  showPopulation(world: World): void {
    const { current, next, unlocked } = world.population();
    const groups = UPGRADE_GROUPS.filter(({ available }) => available).flatMap(({ label, upgrades }) => {
      const level = upgrades.filter(({ requiredPopulation }) => unlocked.includes(requiredPopulation)).at(-1)?.level;
      return level ? [`${label} L${level}`] : [];
    });
    const count = document.createElement('strong');
    count.textContent = `Population ${current}`;
    const milestone = next === undefined ? 'All milestones reached' : `Next milestone ${next}`;
    const levels = groups.length ? groups.join(' · ') : 'Upgrades unlock at 50 population';
    this.population.replaceChildren(count, ` · ${milestone} · ${levels}`);
  }

  showProduction(world: World): void {
    if (!this.productionPanel.open) return;
    const rates = world.productionOverview();
    this.rates.replaceChildren(...RESOURCES.map((resource) => {
      const row = document.createElement('tr');
      const label = document.createElement('th');
      label.scope = 'row';
      label.textContent = titleCase(resource);
      row.append(label);
      for (const rate of [rates.gross, rates.actual, rates.consumed, rates.net]) {
        const cell = row.insertCell();
        cell.textContent = String(rate[resource]);
        cell.dataset.negative = String(rate[resource] < 0);
      }
      return row;
    }));
  }

  starterMessage(world: World): string {
    const buildings = world.listBuildings();
    const missing = STARTER_BUILDINGS.filter((type) => !buildings.some((building) => building.type === type));
    if (missing.length === 0) return '';
    const cost: Partial<Record<Resource, number>> = {};
    for (const type of missing) {
      for (const resource of RESOURCES) {
        const amount = BUILDINGS[type].cost[resource];
        if (amount) cost[resource] = (cost[resource] ?? 0) + amount;
      }
    }
    const route = missing.map((type) => BUILDINGS[type].name).join(' → ');
    return `Starter economy · ${route} · Reserve ${describeAmounts(cost)}.`;
  }

  showPlacement(type?: BuildingType, issue?: PlacementIssue, hovering = false, idleMessage = '', threat?: string): void {
    for (const [key, button] of this.buildButtons) button.setAttribute('aria-pressed', String(key === type));
    let message = type ? buildDescription(type) : idleMessage;
    if (type && hovering) message = issue ? ISSUE_TEXT[issue] : `Click to place ${BUILDINGS[type].name}.`;
    this.placement.textContent = threat ? message + ` Warning: within ${threat} nest aggression range.` : message;
    this.placement.dataset.invalid = String(Boolean(issue));
  }

  showFeedback(message = ''): void {
    this.feedback.textContent = message;
  }

  showSelection(world: World, point?: Point): void {
    const tile = point && world.tileAt(point);
    const building = tile?.buildingId === undefined ? undefined : world.building(tile.buildingId);
    if (!point || !tile) {
      this.selection.value = 'No tile selected';
    } else {
      const survey = tile.resource ? `${titleCase(tile.resource)} deposit` : 'Scanned · No deposit';
      const details = [
        `Tile (${point.x}, ${point.y})`,
        titleCase(tile.terrain),
        tile.claimed ? 'Claimed' : 'Unclaimed',
        tile.scanned ? survey : 'Unscanned',
      ];
      if (tile.fertile) details.push('Fertile');
      const nest = world.nestAt(point);
      if (nest) {
        const composition = [...new Set(nest.site.defenders)].map((type) =>
          `${UNITS[type].name} ×${nest.site.defenders.filter((entry) => entry === type).length}`).join(', ');
        details.push(`${titleCase(nest.site.size)} nest ${nest.health}/${nest.maxHealth} HP`,
          `Aggression ${nest.aggression} tiles`, `${nest.defenders}/${nest.site.defenders.length} defenders (${composition})`,
          `Reward ${describeAmounts(nest.reward)}`);
      }
      if (building) {
        let status = building.complete ? 'Inactive' : 'Under construction';
        if (building.active) status = building.original ? 'Original' : 'Active';
        if (building.production) {
          status = building.production.status === 'inactive' && building.active && BUILDINGS[building.type].fertile
            ? 'Production paused · needs fertile soil'
            : PRODUCTION_LABEL[building.production.status];
        }
        if (building.upgrade) status = building.active ? 'Upgrading' : 'Upgrade paused · outside territory';
        details.push(`${BUILDINGS[building.type].name} (${status})`, `Level ${building.level}`,
          `${building.health}/${building.maxHealth} HP`);
        if (building.type === 'defenceTower') {
          const { range, damage } = towerAt(building.level);
          details.push(`Range ${range} tiles · ${damage} damage / s`);
        }
      }
      this.selection.value = details.join(' · ');
    }

    const repair = building && world.repairPreview(building.id);
    this.repairCost.hidden = !repair;
    this.repairAction.hidden = !repair;
    this.repairAction.disabled = repair?.issue !== undefined;
    if (repair) {
      const reason = repair.issue === 'under-attack' ? ' · Under attack or cooling down' :
        repair.issue === 'insufficient-stock' ? ' · Insufficient stock' : '';
      this.repairCost.textContent = describeAmounts(repair.cost) + reason;
    }
    const notices = world.notifications();
    const latest = notices.slice(-3).map(({ text }) => text).join(' · ');
    if (this.combatNotice.textContent !== latest) this.combatNotice.textContent = latest;
    this.productionAction.hidden = !building?.production || !!building.upgrade;
    this.productionAction.textContent = building?.production?.paused ? 'Resume production' : 'Pause production';
    this.action.hidden = !building || building.original;
    this.action.textContent = building?.complete ? 'Demolish' : 'Cancel construction';
    this.progress.hidden = !building || building.complete;
    this.updateProgress(building);
    this.showUpgrade(world, building);
  }

  showTick(tick: number, building?: BuildingView): void {
    this.tick.textContent = String(tick);
    this.updateProgress(building);
    this.updateUpgradeProgress(building);
  }

  private showUpgrade(world: World, building?: BuildingView): void {
    const upgrade = building?.upgrade;
    const preview = building?.complete ? world.upgradePreview(building.id) : undefined;
    this.upgradeControls.hidden = !upgrade && !preview;
    this.upgradeProgress.hidden = !upgrade;
    if (upgrade) {
      this.upgradeDescription.textContent = `Upgrading to level ${upgrade.target}`;
      this.upgradeAction.textContent = 'Cancel upgrade';
      this.upgradeAction.disabled = false;
      this.updateUpgradeProgress(building);
      return;
    }
    if (!preview || !building) return;
    this.upgradeAction.textContent = `Upgrade to level ${preview.level}`;
    this.upgradeAction.disabled = preview.issue !== undefined;
    const items = [
      describeAmounts(preview.cost), `${ticksToSeconds(preview.duration)}s`,
      `Population milestone ${preview.requiredPopulation}`,
    ];
    if (building.type === 'defenceTower') {
      const old = towerAt(building.level);
      const next = towerAt(preview.level);
      items.push(`Range ${old.range} → ${next.range} · damage ${old.damage} → ${next.damage}`);
    }
    if (building.type === 'barracks') {
      items.push(`Recruitment ${recruitmentRate(building.level) / 2}× → ${recruitmentRate(preview.level) / 2}×`);
    }
    if (preview.nextCapacity) items.push(`Capacity ${preview.currentCapacity} → ${preview.nextCapacity}`);
    if (preview.currentRecipe && preview.nextRecipe) {
      const { batchesPerMinute, outputs } = preview.nextRecipe;
      items.push(`${describeAmounts(outputs)} per batch · ${preview.currentRecipe.batchesPerMinute} → ${batchesPerMinute} batches/min`);
    }
    if (preview.issue === 'milestone-locked') items.push('Milestone locked');
    if (preview.issue === 'insufficient-stock') items.push('Insufficient stock');
    if (preview.issue === 'unclaimed') items.push('Outside territory');
    this.upgradeDescription.textContent = items.join(' · ');
  }

  private updateUpgradeProgress(building?: BuildingView): void {
    const upgrade = building?.upgrade;
    if (!upgrade) return;
    const remaining = `${ticksToSeconds(upgrade.remainingTicks).toFixed(1)} seconds remaining`;
    this.upgradeProgress.max = upgrade.duration;
    this.upgradeProgress.value = upgrade.duration - upgrade.remainingTicks;
    this.upgradeProgress.setAttribute('aria-valuetext', remaining);
    this.upgradeProgress.title = remaining;
  }

  private updateProgress(building?: BuildingView): void {
    if (!building || building.complete) return;
    const { duration } = BUILDINGS[building.type];
    this.progress.max = duration;
    this.progress.value = duration - building.remainingTicks;
    const remaining = `${ticksToSeconds(building.remainingTicks).toFixed(1)} seconds remaining`;
    this.progress.setAttribute('aria-valuetext', remaining);
    this.progress.title = remaining;
  }
}
