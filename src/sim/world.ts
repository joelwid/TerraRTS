import { ECONOMY_SPEED } from './economy-speed';
import { ALIENS, buildingHealth, NESTS, REPAIR, towerAt } from '../data/defence';
import { BUILDINGS, type BuildingType } from '../data/buildings';
import { capacityAt, MILESTONES, nextUpgrade, recipeAt, type Level, type UpgradeLevel } from '../data/progression';
import { UNITS, type UnitType } from '../data/units';
import { ROCKET } from '../data/rocket';
import type { TerrainMap, Tile } from '../data/map';
import { contains, footprintTiles, tileIndex, type Footprint, type Point } from './grid';
import { Inventory, RESOURCES, STARTING_STOCK, type Stock } from './inventory';
import { AlienNests } from './nests';
import { cellAt, centerOf, distance } from './navigation';
import { Military, type CombatTarget, type Tower, type UnitOrder } from './military';
import { Recruitment } from './recruitment';
import { Production, type ProductionOverview, type ProductionStatus } from './production';
import { Rocket, type RocketAction } from './rocket';
import { isClaimed, resolveClaims, tilesInRadius } from './territory';

interface UpgradeProgress {
  readonly target: UpgradeLevel;
  readonly duration: number;
  readonly remainingTicks: number;
}

interface Building {
  readonly id: number;
  readonly type: BuildingType;
  readonly footprint: Readonly<Footprint>;
  readonly original: boolean;
  readonly finishTick: number;
  readonly complete: boolean;
  readonly level: Level;
  readonly health: number;
  readonly hitAt: number;
  readonly upgrade?: UpgradeProgress;
}

export interface BuildingView extends Building {
  readonly active: boolean;
  readonly maxHealth: number;
  readonly remainingTicks: number;
  readonly production?: { status: ProductionStatus; paused: boolean; batches: number };
}

interface TileView extends Omit<Tile, 'deposit'> {
  readonly claimed: boolean;
  readonly scanned: boolean;
  readonly fertile: boolean;
  readonly resource?: NonNullable<Tile['deposit']>['resource'];
  readonly buildingId?: number;
}

export type PlacementIssue =
  | 'outside-map' | 'unbuildable' | 'occupied' | 'unclaimed'
  | 'requires-fertile-soil' | 'requires-matching-deposit' | 'insufficient-stock' | 'spaceport-exists' | 'units-in-footprint';
export type Placement = { footprint: Footprint; issue?: PlacementIssue; threat?: string };

export type Command =
  | { type: 'place'; building: BuildingType; anchor: Point }
  | { type: 'cancel' | 'demolish'; id: number }
  | { type: 'pauseProduction'; id: number; paused: boolean }
  | { type: 'rocketStage'; action: RocketAction }
  | { type: 'upgrade'; id: number; level: UpgradeLevel }
  | { type: 'cancelUpgrade'; id: number }
  | { type: 'repair'; id: number }
  | { type: 'recruit'; id: number; unit: UnitType }
  | { type: 'cancelRecruit'; id: number; recruit: number }
  | { type: 'orderUnits'; ids: readonly number[]; order: UnitOrder };

type RocketIssue = 'wrong-stage' | 'spaceport-inactive' | 'insufficient-stock';

type UpgradeIssue = 'wrong-stage' | 'unclaimed' | 'insufficient-stock' | 'milestone-locked';

type CommandResult =
  | { ok: true; id: number }
  | { ok: false; issue: PlacementIssue | 'missing-building' | 'original-hub' | 'wrong-stage' | 'not-a-producer' | 'match-ended' | 'spaceport-inactive' | UpgradeIssue | 'barracks-inactive' | 'missing-recruit' | 'invalid-order' | 'under-attack' };

export class World {
  private readonly inventory: Inventory;
  private readonly production: Production;
  private readonly recruitment: Recruitment;
  private readonly military: Military;
  private readonly aliens: AlienNests;
  private lastPressure = new Set<number>();
  private defeated = false;
  private cleared = 0;
  private lostBuildings = 0;
  private readonly spoils: Partial<Record<typeof RESOURCES[number], number>> = {};
  private readonly notices: { tick: number; text: string }[] = [];
  private navigationRevision = 0;
  private rocket = new Rocket();
  private spaceportId?: number;
  private buildingsCompleted = 0;
  private upgradesCompleted = 0;
  private activePopulation = 0;
  private peakPopulation = 0;
  private readonly buildings = new Map<number, Building>();
  private readonly occupancy = new Map<number, number>();
  private readonly scanned: Uint8Array;
  private readonly fertile: Uint8Array;
  private claims: Uint8Array;
  private connected = new Set<number>();
  private nextId = 1;
  private currentTick = 0;
  private stateRevision = 0;
  private productionRevision = 0;

  private readonly original: Building;

  constructor(private readonly map: TerrainMap, initialStock: Stock = STARTING_STOCK, readonly debug = false) {
    this.inventory = new Inventory(initialStock);
    this.production = new Production(this.inventory);
    this.recruitment = new Recruitment(this.inventory);
    this.military = new Military(map, this.isWalkable);
    this.aliens = new AlienNests(debug ? [] : map.nestSites, this.military);
    this.scanned = new Uint8Array(map.tiles.length);
    this.fertile = new Uint8Array(map.tiles.length);
    this.claims = new Uint8Array(map.tiles.length);
    if (map.start.width !== BUILDINGS.hub.width || map.start.height !== BUILDINGS.hub.height) {
      throw new Error('Starting footprint must match the Hub definition');
    }
    this.original = this.addBuilding('hub', { ...map.start }, true);
    this.updateClaims();
    if (debug) {
      this.military.add('infantry', 'player', { x: 51, y: 46 });
      this.military.add('armored', 'player', { x: 51, y: 48 });
      this.military.add('antiArmored', 'player', { x: 51, y: 50 });
      this.military.add('infantry', 'debug', { x: 60, y: 47 }, true);
      this.military.add('armored', 'debug', { x: 61, y: 49 }, true);
      this.military.add('antiArmored', 'debug', { x: 60, y: 52 }, true);
    }
    this.aliens.step(0);
  }

  get tick(): number { return this.currentTick; }
  get revision(): number { return this.stateRevision; }
  get economyRevision(): number { return this.productionRevision; }

  get won(): boolean { return this.rocket.won; }
  get lost(): boolean { return this.defeated; }
  get ended(): boolean { return this.won || this.lost; }

  knownNests() {
    return this.aliens.views().filter(({ site }) => footprintTiles(site).some((tile) => this.isScanned(tile)));
  }

  nestAt(tile: Point) {
    return this.knownNests().find(({ site }) =>
      tile.x >= site.x && tile.x < site.x + site.width && tile.y >= site.y && tile.y < site.y + site.height);
  }

  notifications() { return this.notices.map((notice) => ({ ...notice })); }

  repairPreview(id: number) {
    const building = this.buildings.get(id);
    if (!building?.complete) return;
    const missing = buildingHealth(building.type, building.level) - building.health;
    if (missing <= 0) return;
    const cost = { iron: Math.ceil(missing * REPAIR.ironPerHealth), tools: Math.ceil(missing * REPAIR.toolsPerHealth) };
    const attacked = this.lastPressure.has(-id) || this.tick - building.hitAt < REPAIR.quietTicks;
    return { cost, issue: attacked ? 'under-attack' as const : !this.inventory.canPay(cost) ? 'insufficient-stock' as const : undefined };
  }

  private isScanned(tile: Point): boolean {
    return contains(this.map, tile) && this.scanned[tileIndex(this.map, tile)] === 1;
  }

  private notify(text: string) {
    this.notices.push({ tick: this.tick, text });
    if (this.notices.length > 8) this.notices.shift();
  }

  rocketView() {
    const spaceport = this.spaceportId === undefined ? undefined : this.building(this.spaceportId);
    return { ...this.rocket.snapshot(), spaceport };
  }

  rocketIssue(action: RocketAction): RocketIssue | undefined {
    if (!this.rocket.accepts(action)) return 'wrong-stage';
    if (!this.rocketView().spaceport?.active) return 'spaceport-inactive';
    if (action !== 'launch' && !this.inventory.canPay(ROCKET[action].cost)) return 'insufficient-stock';
  }

  population() {
    return {
      current: this.activePopulation,
      peak: this.peakPopulation,
      unlocked: MILESTONES.filter((threshold) => threshold <= this.peakPopulation),
      next: MILESTONES.find((threshold) => threshold > this.peakPopulation),
    };
  }

  upgradePreview(id: number) {
    const building = this.buildings.get(id);
    if (!building) return;
    const next = nextUpgrade(building.type, building.level);
    if (!next) return;
    let issue: UpgradeIssue | undefined;
    if (!building.complete || building.upgrade) issue = 'wrong-stage';
    else if (!this.active(building)) issue = 'unclaimed';
    else if (this.peakPopulation < next.requiredPopulation) issue = 'milestone-locked';
    else if (!this.inventory.canPay(next.cost)) issue = 'insufficient-stock';
    return {
      ...next, issue,
      currentCapacity: capacityAt(building.type, building.level),
      nextCapacity: capacityAt(building.type, next.level),
      currentRecipe: recipeAt(building.type, building.level),
      nextRecipe: recipeAt(building.type, next.level),
    };
  }

  units() {
    const units = this.military.views();
    const friendly = units.filter(({ owner }) => owner === 'player');
    return units.filter((unit) => unit.owner !== 'alien' || this.isScanned(cellAt(unit.position)) ||
      friendly.some((observer) => distance(observer.position, unit.position) <= 8));
  }

  recruitmentQueue(id: number) { return this.recruitment.view(id); }

  recruitmentIssue(id: number, type: UnitType) {
    if (this.barracksLevel(id) === undefined) return 'barracks-inactive';
    if (!this.inventory.canPay(UNITS[type].cost)) return 'insufficient-stock';
  }

  get pathSearches() { return this.military.pathSearches; }

  statistics() {
    return {
      tick: this.tick,
      buildingsCompleted: this.buildingsCompleted,
      upgradesCompleted: this.upgradesCompleted,
      population: this.activePopulation,
      peakPopulation: this.peakPopulation,
      hubs: this.connected.size,
      buildings: this.buildings.size,
      claimedTiles: this.claims.reduce((total, claimed) => total + claimed, 0),
      produced: this.production.totals(),
      stock: this.stock(),
      military: this.military.statistics(),
      aliens: { nestsDestroyed: this.cleared, buildingsLost: this.lostBuildings, rewards: { ...this.spoils } },
    };
  }

  stock(): Stock {
    return this.inventory.snapshot();
  }

  productionOverview(): ProductionOverview {
    return this.production.overview(this.isProducerActive);
  }

  tileAt(point: Point): TileView | undefined {
    if (!Number.isInteger(point.x) || !Number.isInteger(point.y) || !contains(this.map, point)) return;
    const index = tileIndex(this.map, point);
    const { terrain, buildable, walkable, deposit } = this.map.tiles[index]!;
    const buildingId = this.occupancy.get(index);
    const scanned = this.scanned[index] === 1;
    return {
      terrain, buildable, walkable: walkable && buildingId === undefined && (!scanned || !this.aliens.occupied(point)), buildingId,
      scanned, claimed: this.claims[index] === 1, fertile: this.fertile[index] === 1,
      resource: scanned ? deposit?.resource : undefined,
    };
  }

  building(id: number): BuildingView | undefined {
    const building = this.buildings.get(id);
    return building && this.view(building);
  }

  listBuildings(): BuildingView[] {
    return Array.from(this.buildings.values(), (building) => this.view(building));
  }

  preview(type: BuildingType, anchor: Point): Placement {
    const { x, y } = anchor;
    const { width, height, cost, fertile, deposit } = BUILDINGS[type];
    const footprint = { x, y, width, height };
    if (!Number.isInteger(x) || !Number.isInteger(y) || !contains(this.map, anchor) ||
        !contains(this.map, { x: x + width - 1, y: y + height - 1 })) {
      return { footprint, issue: 'outside-map' };
    }
    const indices = footprintTiles(footprint).map((tile) => tileIndex(this.map, tile));
    if (indices.some((index) => !this.map.tiles[index]?.buildable)) return { footprint, issue: 'unbuildable' };
    if (footprintTiles(footprint).some((tile) => this.aliens.occupied(tile)) && indices.every((index) => this.scanned[index])) {
      return { footprint, issue: 'occupied' };
    }
    if (this.military.occupies(footprint) && indices.every((index) => this.scanned[index])) return { footprint, issue: 'units-in-footprint' };
    if (indices.some((index) => this.occupancy.has(index))) return { footprint, issue: 'occupied' };
    if (indices.some((index) => !this.claims[index])) return { footprint, issue: 'unclaimed' };
    if (fertile && indices.some((index) => !this.fertile[index])) return { footprint, issue: 'requires-fertile-soil' };
    if (deposit) {
      const site = this.map.tiles[tileIndex(this.map, anchor)]?.deposit;
      if (site?.resource !== deposit || site.x !== x || site.y !== y ||
          indices.some((index) => this.map.tiles[index]?.deposit?.id !== site.id)) {
        return { footprint, issue: 'requires-matching-deposit' };
      }
    }
    if (type === 'spaceport' && this.spaceportId !== undefined) return { footprint, issue: 'spaceport-exists' };
    const nest = this.knownNests().find(({ center }) =>
      footprintTiles(footprint).some((tile) => distance(centerOf(tile), center) <= ALIENS.aggression));
    const threat = nest?.site.size;
    if (!this.inventory.canPay(cost)) return { footprint, issue: 'insufficient-stock', threat };
    return { footprint, threat };
  }

  execute(command: Command): CommandResult {
    if (this.ended) return { ok: false, issue: 'match-ended' };
    if (command.type === 'orderUnits') {
      if (command.order.type === 'attack') {
        const target = command.order.target;
        if (!this.units().some(({ id }) => id === target) && !this.knownNests().some(({ id }) => id === target)) {
          return { ok: false, issue: 'invalid-order' };
        }
      }
      return this.military.issue(command.ids, command.order, this.navigationRevision, this.currentTick, this.aliens.targets())
        ? { ok: true, id: command.ids[0]! }
        : { ok: false, issue: 'invalid-order' };
    }
    if (command.type === 'rocketStage') {
      const issue = this.rocketIssue(command.action);
      if (issue) return { ok: false, issue };
      if (!this.rocket.execute(command.action, this.inventory)) return { ok: false, issue: 'insufficient-stock' };
      this.productionRevision++;
      return { ok: true, id: this.spaceportId! };
    }
    if (command.type === 'place') {
      const { footprint, issue } = this.preview(command.building, command.anchor);
      if (issue) return { ok: false, issue };
      if (!this.inventory.pay(BUILDINGS[command.building].cost)) {
        return { ok: false, issue: 'insufficient-stock' };
      }
      const { id } = this.addBuilding(command.building, footprint, false);
      if (command.building === 'spaceport') this.spaceportId = id;
      this.stateRevision++;
      return { ok: true, id };
    }

    const building = this.buildings.get(command.id);
    if (!building) return { ok: false, issue: 'missing-building' };
    if (command.type === 'repair') {
      const preview = this.repairPreview(building.id);
      if (!preview) return { ok: false, issue: 'wrong-stage' };
      if (preview.issue) return { ok: false, issue: preview.issue };
      if (!this.inventory.pay(preview.cost)) return { ok: false, issue: 'insufficient-stock' };
      this.buildings.set(building.id, { ...building, health: buildingHealth(building.type, building.level) });
      this.productionRevision++;
      return { ok: true, id: building.id };
    }
    if (command.type === 'recruit') {
      const issue = this.recruitmentIssue(building.id, command.unit);
      if (issue) return { ok: false, issue };
      const id = this.recruitment.enqueue(building.id, command.unit);
      if (id === undefined) return { ok: false, issue: 'insufficient-stock' };
      this.productionRevision++;
      return { ok: true, id };
    }
    if (command.type === 'cancelRecruit') {
      if (!this.recruitment.cancel(building.id, command.recruit)) return { ok: false, issue: 'missing-recruit' };
      this.productionRevision++;
      return { ok: true, id: command.recruit };
    }
    if (command.type === 'upgrade') {
      const preview = this.upgradePreview(building.id);
      if (!preview || preview.level !== command.level) return { ok: false, issue: 'wrong-stage' };
      if (preview.issue) return { ok: false, issue: preview.issue };
      if (!this.inventory.pay(preview.cost)) return { ok: false, issue: 'insufficient-stock' };
      this.buildings.set(building.id, {
        ...building, upgrade: { target: preview.level, duration: preview.duration, remainingTicks: preview.duration },
      });
      this.stateRevision++;
      return { ok: true, id: building.id };
    }
    if (command.type === 'cancelUpgrade') {
      if (!building.upgrade) return { ok: false, issue: 'wrong-stage' };
      this.refundPendingUpgrade(building);
      this.buildings.set(building.id, { ...building, upgrade: undefined });
      this.stateRevision++;
      return { ok: true, id: building.id };
    }
    if (command.type === 'pauseProduction') {
      if (!BUILDINGS[building.type].production) return { ok: false, issue: 'not-a-producer' };
      if (!building.complete) return { ok: false, issue: 'wrong-stage' };
      if (this.production.setPaused(building.id, command.paused)) this.productionRevision++;
      return { ok: true, id: building.id };
    }

    if (building.original) return { ok: false, issue: 'original-hub' };
    if (building.complete !== (command.type === 'demolish')) return { ok: false, issue: 'wrong-stage' };

    const definition = BUILDINGS[building.type];
    this.refundPendingUpgrade(building);
    const invested = { ...definition.cost };
    if (building.complete) {
      for (const level of [1, 2] as const) {
        if (level >= building.level) break;
        const cost = nextUpgrade(building.type, level)!.cost;
        for (const resource of RESOURCES) {
          if (cost[resource]) invested[resource] = (invested[resource] ?? 0) + cost[resource];
        }
      }
    }
    this.inventory.refund(invested, building.complete ? definition.demolitionRefund : 1);
    this.removeBuilding(building, true);
    return { ok: true, id: building.id };
  }

  step(): void {
    if (this.ended) return;
    this.currentTick++;
    this.stepCombat();
    if (this.ended) return;
    const completed: Building[] = [];
    for (const building of this.buildings.values()) {
      if (building.complete || building.finishTick !== this.currentTick) continue;
      const finished = { ...building, complete: true };
      this.buildings.set(finished.id, finished);
      completed.push(finished);
    }

    // Resolve territory before coverage and surveys when buildings finish together.
    if (completed.some((building) => building.type === 'hub')) this.updateClaims();
    else if (completed.some((building) => building.type === 'terraformer')) this.updateFertility();
    for (const building of completed) {
      if (building.type !== 'scanner' || !this.active(building)) continue;
      for (const index of tilesInRadius(this.map, building.footprint, BUILDINGS.scanner.radius!)) {
        this.scanned[index] = 1;
      }
    }
    if (this.production.step(this.currentTick, this.isProducerActive, ECONOMY_SPEED)) this.productionRevision++;
    for (const building of completed) {
      const recipe = BUILDINGS[building.type].production;
      if (recipe) this.production.add(building.id, recipe);
    }
    this.recruitment.step(this.barracksLevel, (id, type) => this.military.spawn(type, this.buildings.get(id)!.footprint));
    this.rocketStep();
    this.buildingsCompleted += completed.length;
    const upgraded = this.stepUpgrades();
    if (completed.length > 0 || upgraded) {
      this.refreshPopulation();
      this.stateRevision++;
    }
  }

  private removeBuilding(building: Building, voluntary: boolean): void {
    this.buildings.delete(building.id);
    if (building.id === this.spaceportId) {
      this.spaceportId = undefined;
      this.rocket = new Rocket();
    }
    this.production.remove(building.id);
    this.recruitment.remove(building.id, voluntary);
    this.military.removeTower(-building.id);
    this.navigationRevision++;
    for (const tile of footprintTiles(building.footprint)) this.occupancy.delete(tileIndex(this.map, tile));
    if (building.original) {
      this.defeated = true;
      this.claims.fill(0);
      this.fertile.fill(0);
      this.connected.clear();
    } else if (building.complete && building.type === 'hub') {
      const before = this.claims;
      this.updateClaims();
      if (!voluntary && before.some((value, index) => value && !this.claims[index])) this.notify('Territory lost after Hub destruction.');
    } else if (building.complete && building.type === 'terraformer') {
      this.updateFertility();
    }
    if (building.type === 'residence' || building.type === 'hub') this.refreshPopulation();
    this.stateRevision++;
  }

  private stepCombat(): void {
    const structures: CombatTarget[] = this.aliens.targets();
    const towers: Tower[] = [];
    for (const building of this.buildings.values()) {
      const { x, y, width, height } = building.footprint;
      const target: CombatTarget = {
        id: -building.id, type: 'armored', owner: 'player', health: building.health,
        position: { x: x + width / 2, y: y + height / 2 },
      };
      structures.push(target);
      if (building.type === 'defenceTower' && this.active(building) && !building.upgrade) {
        const { range, damage, cooldown } = towerAt(building.level);
        towers.push({ ...target, range, damage, cooldown });
      }
    }
    const lostBefore = this.military.statistics().unitsLost;
    const { structureDamage, pressured } = this.military.step(this.tick, this.navigationRevision, structures, towers);
    const unitLoss = this.military.statistics().unitsLost - lostBefore;
    if (unitLoss) this.notify(`${unitLoss} friendly ${unitLoss === 1 ? 'unit' : 'units'} lost.`);
    for (const id of pressured) {
      const building = this.buildings.get(-id);
      if (building && !this.lastPressure.has(id)) this.notify(`${BUILDINGS[building.type].name} under attack.`);
    }
    const pressureChanged = pressured.size !== this.lastPressure.size || [...pressured].some((id) => !this.lastPressure.has(id));
    this.lastPressure = pressured;
    for (const [id, damage] of structureDamage) {
      const building = this.buildings.get(-id);
      if (building) {
        const health = building.health - damage;
        if (health > 0) this.buildings.set(building.id, { ...building, health, hitAt: this.tick });
        else {
          this.lostBuildings++;
          this.removeBuilding(building, false);
          this.notify(`${BUILDINGS[building.type].name} destroyed.`);
        }
      } else {
        const nest = this.aliens.damage(id, damage);
        if (!nest) continue;
        const { reward } = NESTS[nest.size];
        this.inventory.refund(reward, 1);
        for (const resource of RESOURCES) {
          const amount = reward[resource];
          if (amount) this.spoils[resource] = (this.spoils[resource] ?? 0) + amount;
        }
        const items = Object.entries(reward).map(([resource, amount]) => `${amount} ${resource}`);
        this.notify(`${nest.size[0]!.toUpperCase() + nest.size.slice(1)} nest destroyed. Reward ${items.join(', ')}.`);
        this.cleared++;
        this.navigationRevision++;
        this.stateRevision++;
      }
    }
    if (structureDamage.size || pressureChanged || unitLoss) this.productionRevision++;
    this.aliens.step(this.tick);
  }

  private readonly isWalkable = (tile: Point): boolean => {
    if (!contains(this.map, tile)) return false;
    const index = tileIndex(this.map, tile);
    return this.map.tiles[index]?.walkable === true && !this.occupancy.has(index) && !this.aliens.occupied(tile);
  };

  private readonly barracksLevel = (id: number): Level | undefined => {
    const building = this.buildings.get(id);
    if (building?.type === 'barracks' && this.active(building) && !building.upgrade) return building.level;
  };

  private refundPendingUpgrade(building: Building): void {
    if (building.upgrade) this.inventory.refund(nextUpgrade(building.type, building.level)!.cost, 1);
  }

  private stepUpgrades(): boolean {
    let completed = false;
    for (const building of this.buildings.values()) {
      const upgrade = building.upgrade;
      if (!upgrade || !this.active(building)) continue;
      if (upgrade.remainingTicks > 1) {
        this.buildings.set(building.id, {
          ...building, upgrade: { ...upgrade, remainingTicks: upgrade.remainingTicks - 1 },
        });
      } else {
        this.buildings.set(building.id, { ...building, level: upgrade.target, upgrade: undefined });
        const recipe = recipeAt(building.type, upgrade.target);
        if (recipe) this.production.replaceRecipe(building.id, recipe);
        this.upgradesCompleted++;
        completed = true;
      }
    }
    return completed;
  }

  private refreshPopulation(): void {
    let total = 0;
    for (const building of this.buildings.values()) {
      const capacity = capacityAt(building.type, building.level);
      if (capacity && this.active(building)) total += capacity;
    }
    this.activePopulation = total;
    this.peakPopulation = Math.max(total, this.peakPopulation);
  }

  private rocketStep(): void {
    if (this.spaceportId === undefined) return;
    const port = this.buildings.get(this.spaceportId);
    if (port && this.active(port)) this.rocket.step();
  }

  private readonly isProducerActive = (id: number): boolean => {
    const building = this.buildings.get(id);
    return building !== undefined && !building.upgrade && this.active(building) &&
      (!BUILDINGS[building.type].fertile || footprintTiles(building.footprint).every(
        (tile) => this.fertile[tileIndex(this.map, tile)] === 1,
      ));
  };

  private addBuilding(type: BuildingType, footprint: Footprint, original: boolean): Building {
    const id = this.nextId++;
    const building = {
      id, type, footprint, original, complete: original, level: 1 as const, health: buildingHealth(type, 1), hitAt: -Infinity,
      finishTick: original ? this.currentTick : this.currentTick + BUILDINGS[type].duration,
    };
    this.buildings.set(id, building);
    this.navigationRevision++;
    for (const tile of footprintTiles(footprint)) this.occupancy.set(tileIndex(this.map, tile), id);
    return building;
  }

  private active(building: Building): boolean {
    if (!building.complete) return false;
    return building.type === 'hub'
      ? this.connected.has(building.id)
      : isClaimed(this.map, this.claims, building.footprint);
  }

  private view(building: Building): BuildingView {
    const active = this.active(building);
    return {
      ...building, footprint: { ...building.footprint }, active, maxHealth: buildingHealth(building.type, building.level),
      upgrade: building.upgrade && { ...building.upgrade },
      production: this.production.status(building.id, this.isProducerActive(building.id)),
      remainingTicks: Math.max(0, building.finishTick - this.currentTick),
    };
  }

  private updateClaims(): void {
    if (this.defeated) return;
    const expansions = Array.from(this.buildings.values()).filter(
      (building) => building.type === 'hub' && building.complete && !building.original,
    );
    const { claims, connected } = resolveClaims(this.map, this.original, expansions, BUILDINGS.hub.radius!);
    this.claims = claims;
    this.connected = connected;
    claims.forEach((claimed, index) => {
      if (claimed) this.scanned[index] = 1;
    });
    this.updateFertility();
  }

  private updateFertility(): void {
    this.fertile.fill(0);
    for (const building of this.buildings.values()) {
      if (building.type !== 'terraformer' || !this.active(building)) continue;
      for (const index of tilesInRadius(this.map, building.footprint, BUILDINGS.terraformer.radius!)) {
        if (this.claims[index] && this.map.tiles[index]?.buildable) this.fertile[index] = 1;
      }
    }
  }
}
