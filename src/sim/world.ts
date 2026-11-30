import { BUILDINGS, type BuildingType } from '../data/buildings';
import { capacityAt, MILESTONES, nextUpgrade, recipeAt, type Level, type UpgradeLevel } from '../data/progression';
import { UNITS, type UnitType } from '../data/units';
import { ROCKET } from '../data/rocket';
import type { TerrainMap, Tile } from '../data/map';
import { contains, footprintTiles, tileIndex, type Footprint, type Point } from './grid';
import { Inventory, RESOURCES, STARTING_STOCK, type Stock } from './inventory';
import { Military, type UnitOrder } from './military';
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
  readonly upgrade?: UpgradeProgress;
}

export interface BuildingView extends Building {
  readonly active: boolean;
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
export type Placement = { footprint: Footprint; issue?: PlacementIssue };

export type Command =
  | { type: 'place'; building: BuildingType; anchor: Point }
  | { type: 'cancel' | 'demolish'; id: number }
  | { type: 'pauseProduction'; id: number; paused: boolean }
  | { type: 'rocketStage'; action: RocketAction }
  | { type: 'upgrade'; id: number; level: UpgradeLevel }
  | { type: 'cancelUpgrade'; id: number }
  | { type: 'recruit'; id: number; unit: UnitType }
  | { type: 'cancelRecruit'; id: number; recruit: number }
  | { type: 'orderUnits'; ids: readonly number[]; order: UnitOrder };

type RocketIssue = 'wrong-stage' | 'spaceport-inactive' | 'insufficient-stock';

type UpgradeIssue = 'wrong-stage' | 'unclaimed' | 'insufficient-stock' | 'milestone-locked';

type CommandResult =
  | { ok: true; id: number }
  | { ok: false; issue: PlacementIssue | 'missing-building' | 'original-hub' | 'wrong-stage' | 'not-a-producer' | 'match-ended' | 'spaceport-inactive' | UpgradeIssue | 'barracks-inactive' | 'missing-recruit' | 'invalid-order' };

export class World {
  private readonly inventory: Inventory;
  private readonly production: Production;
  private readonly recruitment: Recruitment;
  private readonly military: Military;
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
  }

  get tick(): number { return this.currentTick; }
  get revision(): number { return this.stateRevision; }
  get economyRevision(): number { return this.productionRevision; }

  get won(): boolean { return this.rocket.won; }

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

  units() { return this.military.views(); }

  recruitmentQueue(id: number) { return this.recruitment.view(id); }

  recruitmentIssue(id: number, type: UnitType) {
    if (this.barracksLevel(id) === undefined) return 'barracks-inactive';
    if (!this.inventory.canPay(UNITS[type].cost)) return 'insufficient-stock';
  }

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
      terrain, buildable, walkable: walkable && buildingId === undefined, buildingId,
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
    if (this.military.occupies(footprint)) return { footprint, issue: 'units-in-footprint' };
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
    if (!this.inventory.canPay(cost)) return { footprint, issue: 'insufficient-stock' };
    return { footprint };
  }

  execute(command: Command): CommandResult {
    if (this.won) return { ok: false, issue: 'match-ended' };
    if (command.type === 'orderUnits') {
      return this.military.issue(command.ids, command.order, this.navigationRevision, this.currentTick)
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

    this.buildings.delete(building.id);
    if (building.id === this.spaceportId) {
      this.spaceportId = undefined;
      this.rocket = new Rocket();
    }
    this.production.remove(building.id);
    this.recruitment.remove(building.id);
    this.navigationRevision++;
    for (const tile of footprintTiles(building.footprint)) {
      this.occupancy.delete(tileIndex(this.map, tile));
    }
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
    if (building.complete && building.type === 'hub') this.updateClaims();
    if (building.type === 'residence' || building.type === 'hub') this.refreshPopulation();
    this.stateRevision++;
    return { ok: true, id: building.id };
  }

  step(): void {
    if (this.won) return;
    this.currentTick++;
    const completed: Building[] = [];
    for (const building of this.buildings.values()) {
      if (building.complete || building.finishTick !== this.currentTick) continue;
      const finished = { ...building, complete: true };
      this.buildings.set(finished.id, finished);
      completed.push(finished);
    }

    // Resolve territory before one-shot effects when multiple buildings finish on one tick.
    if (completed.some((building) => building.type === 'hub')) this.updateClaims();
    for (const building of completed) {
      if (building.type !== 'scanner' && building.type !== 'terraformer') continue;
      if (!this.active(building)) continue;
      const radius = BUILDINGS[building.type].radius!;
      for (const index of tilesInRadius(this.map, building.footprint, radius)) {
        if (building.type === 'scanner') this.scanned[index] = 1;
        else if (this.claims[index] && this.map.tiles[index]?.buildable) this.fertile[index] = 1;
      }
    }
    if (this.production.step(this.currentTick, this.isProducerActive)) this.productionRevision++;
    for (const building of completed) {
      const recipe = BUILDINGS[building.type].production;
      if (recipe) this.production.add(building.id, recipe);
    }
    this.military.step(this.currentTick, this.navigationRevision);
    this.recruitment.step(this.barracksLevel, (id, type) => this.military.spawn(type, this.buildings.get(id)!.footprint));
    this.rocketStep();
    this.buildingsCompleted += completed.length;
    const upgraded = this.stepUpgrades();
    if (completed.length > 0 || upgraded) {
      this.refreshPopulation();
      this.stateRevision++;
    }
  }

  private readonly isWalkable = (tile: Point): boolean => {
    if (!contains(this.map, tile)) return false;
    const index = tileIndex(this.map, tile);
    return this.map.tiles[index]?.walkable === true && !this.occupancy.has(index);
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
    return building !== undefined && !building.upgrade && this.active(building);
  };

  private addBuilding(type: BuildingType, footprint: Footprint, original: boolean): Building {
    const id = this.nextId++;
    const building = {
      id, type, footprint, original, complete: original, level: 1 as const,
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
      ...building, footprint: { ...building.footprint }, active,
      upgrade: building.upgrade && { ...building.upgrade },
      production: this.production.status(building.id, active && !building.upgrade),
      remainingTicks: Math.max(0, building.finishTick - this.currentTick),
    };
  }

  private updateClaims(): void {
    const expansions = Array.from(this.buildings.values()).filter(
      (building) => building.type === 'hub' && building.complete && !building.original,
    );
    const { claims, connected } = resolveClaims(this.map, this.original, expansions, BUILDINGS.hub.radius!);
    this.claims = claims;
    this.connected = connected;
    claims.forEach((claimed, index) => {
      if (claimed) this.scanned[index] = 1;
    });
  }
}
