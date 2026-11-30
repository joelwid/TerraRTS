import Phaser from 'phaser';
import manifest from '../package.json';
import { MapKnowledge } from './render/map-knowledge';
import { BUILDINGS, type BuildingType } from './data/buildings';
import frontier from './data/frontier.json';
import { loadMap } from './data/map';
import { addCameraControls, screenToWorld } from './input/camera';
import { boxSelection, pickUnit } from './input/selection';
import type { UnitType } from './data/units';
import { drawDestinations, unitMarker } from './render/units';
import { drawColony, drawObjects } from './render/colony';
import { diamond, HALF_TILE_HEIGHT, HALF_TILE_WIDTH, pickTile, project } from './render/isometric';
import { drawTerrain } from './render/terrain';
import { Match } from './sim/match';
import type { RocketAction } from './sim/rocket';
import type { Footprint, Point } from './sim/grid';
import { MatchHud } from './ui/match';
import { MilitaryHud } from './ui/military';
import { ColonyHud } from './ui/hud';
import './style.css';

const map = loadMap(frontier);
const viewport = document.querySelector<HTMLElement>('#world')!;
document.querySelector('#version')!.textContent = `v${manifest.version}`;
document.querySelector('#map-name')!.textContent = map.name;

function outline(graphics: Phaser.GameObjects.Graphics, footprint: Footprint | undefined, color: number) {
  graphics.clear();
  if (!footprint) return;
  const points = diamond(footprint);
  graphics.fillStyle(color, 0.2).fillPoints(points, true);
  graphics.lineStyle(2, color).strokePoints(points, true);
}

class FrontierScene extends Phaser.Scene {
  private readonly match = new Match(map);
  private matchHud!: MatchHud;
  private get world() { return this.match.world; }
  private pan!: (deltaMs: number, allowWestKey?: boolean) => void;
  private hud!: ColonyHud;
  private militaryHud!: MilitaryHud;
  private destinations!: Phaser.GameObjects.Graphics;
  private unitIds = new Set<number>();
  private attackMove = false;
  private dragStart?: Point;
  private readonly dragBox = document.querySelector<HTMLElement>('#drag-box')!;
  private territory!: Phaser.GameObjects.Graphics;
  private mapKnowledge!: MapKnowledge;
  private objects!: Phaser.GameObjects.Graphics;
  private hover!: Phaser.GameObjects.Graphics;
  private selection!: Phaser.GameObjects.Graphics;
  private selected?: Point;
  private hovered?: Point;
  private plan?: BuildingType;
  private pointerInside = false;

  create() {
    const camera = this.cameras.main;
    this.centerCamera();
    const bounds = new Phaser.Geom.Rectangle(
      -map.height * HALF_TILE_WIDTH,
      0,
      (map.width + map.height) * HALF_TILE_WIDTH,
      (map.width + map.height) * HALF_TILE_HEIGHT,
    );
    this.pan = addCameraControls(this, bounds);
    drawTerrain(this, map);
    this.territory = this.add.graphics().setDepth(-1);
    this.objects = this.add.graphics();
    this.mapKnowledge = new MapKnowledge(map, camera, this.add.graphics().setDepth(-0.75));
    this.selection = this.add.graphics().setDepth(1);
    this.destinations = this.add.graphics().setDepth(-0.5);
    this.hover = this.add.graphics().setDepth(2);
    this.hud = new ColonyHud((type) => {
      this.plan = this.plan === type ? undefined : type;
      this.unitIds.clear();
      this.attackMove = false;
      this.refreshSelection();
      this.refreshUnits();
      this.hud.showFeedback();
      this.refreshHover();
    }, () => this.removeSelected(), () => this.toggleProduction(), () => this.manageUpgrade(), () => this.repair(), () => this.world);
    this.militaryHud = new MilitaryHud(
      (type) => this.recruit(type), (id) => this.cancelRecruit(id), () => this.toggleAttackMove(),
    );
    this.input.mouse?.disableContextMenu();
    this.matchHud = new MatchHud(this.match, (debug) => this.restart(debug), (action) => this.rocketAction(action));
    this.refreshWorld();

    this.input.on(Phaser.Input.Events.GAME_OVER, () => { this.pointerInside = true; });
    this.input.on(Phaser.Input.Events.GAME_OUT, () => { this.pointerInside = false; });
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      this.pointerInside = true;
      this.updateDrag(pointer);
    });
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (!this.matchHud.playing) return;
      if (pointer.rightButtonDown()) {
        this.orderUnits(screenToWorld(camera, pointer));
      } else if (pointer.leftButtonDown()) {
        if (this.plan) this.clickTile(pickTile(screenToWorld(camera, pointer), map));
        else if (this.attackMove) this.orderUnits(screenToWorld(camera, pointer));
        else this.dragStart = { x: pointer.x, y: pointer.y };
      }
    });
    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      const start = this.dragStart;
      if (!start || pointer.button !== 0) return;
      this.clearDrag();
      if (!this.matchHud.playing) return;
      const cursor = screenToWorld(camera, pointer);
      const units = this.world.units();
      if (Math.hypot(pointer.x - start.x, pointer.y - start.y) > 6) {
        this.selectUnits(boxSelection(units, screenToWorld(camera, start), cursor, unitMarker));
        return;
      }
      const unit = pickUnit(units, cursor, unitMarker);
      if (unit?.owner === 'player') this.selectUnits([unit.id]);
      else {
        this.unitIds.clear();
        this.clickTile(pickTile(cursor, map));
        this.refreshUnits();
      }
    });
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, () => this.clearDrag());
    this.input.keyboard!.on('keydown-A', (event: KeyboardEvent) => {
      if (this.matchHud.playing && !event.repeat && !this.mapControlFocused() && this.unitIds.size) this.toggleAttackMove();
    });
    this.input.keyboard!.on('keydown-SPACE', (event: KeyboardEvent) => {
      if (!event.repeat && (event.target === document.body || event.target === viewport)) {
        this.matchHud.togglePause();
      }
    });
    this.input.keyboard!.on('keydown-ESC', () => {
      if (!this.matchHud.playing) return;
      if (this.attackMove) {
        this.attackMove = false;
        this.refreshMilitaryHud();
      } else if (this.plan) {
        this.plan = undefined;
        this.refreshHover();
      } else {
        this.selectUnits([]);
      }
      this.hud.showFeedback();
    });
  }

  update(_time: number, deltaMs: number) {
    if (!this.matchHud.playing) return;
    const revision = this.world.revision;
    const economyRevision = this.world.economyRevision;
    const tick = this.world.tick;
    this.match.advance(deltaMs);
    if (this.world.lost) {
      this.refreshWorld();
      this.hud.showTick(this.world.tick);
      this.matchHud.showResults();
      return;
    }
    if (revision !== this.world.revision) this.refreshWorld();
    else if (economyRevision !== this.world.economyRevision) this.refreshEconomy();
    if (tick !== this.world.tick) {
      const building = this.selectedBuilding();
      this.hud.showTick(this.world.tick, building);
      this.matchHud.showTick();
      if (revision === this.world.revision && (this.world.units().length > 0 || this.unitsWerePresent)) this.refreshUnits();
      if ((building && building.health < building.maxHealth) || (this.selected && this.world.nestAt(this.selected))) {
        this.refreshSelection();
      }
      else this.refreshMilitaryHud();
      if (this.plan) this.refreshHover();
    }

    if (!this.mapControlFocused()) {
      this.pan(deltaMs, this.unitIds.size === 0);
    }
    this.mapKnowledge.render(this.world);
    const tile = this.pointerInside
      ? pickTile(screenToWorld(this.cameras.main, this.input.activePointer), map)
      : undefined;
    if (tile?.x !== this.hovered?.x || tile?.y !== this.hovered?.y) {
      this.hovered = tile;
      this.refreshHover();
    }
  }

  private mapControlFocused(): boolean {
    return document.activeElement?.matches('#minimap, select, input') ?? false;
  }

  private unitsWerePresent = false;

  private updateDrag(pointer: Point) {
    const start = this.dragStart;
    if (!start || Math.hypot(pointer.x - start.x, pointer.y - start.y) <= 6) return;
    this.dragBox.hidden = false;
    Object.assign(this.dragBox.style, {
      left: `${Math.min(start.x, pointer.x)}px`,
      top: `${Math.min(start.y, pointer.y)}px`,
      width: `${Math.abs(start.x - pointer.x)}px`,
      height: `${Math.abs(start.y - pointer.y)}px`,
    });
  }

  private clearDrag() {
    this.dragStart = undefined;
    this.dragBox.hidden = true;
  }

  private selectUnits(ids: readonly number[]) {
    this.unitIds = new Set(ids);
    this.selected = undefined;
    this.attackMove = false;
    this.hud.showFeedback();
    this.refreshSelection();
    this.refreshUnits();
  }

  private toggleAttackMove() {
    if (!this.unitIds.size) return;
    this.attackMove = !this.attackMove;
    this.refreshMilitaryHud();
    this.hud.showFeedback(this.attackMove ? 'Choose an attack-move destination.' : '');
  }

  private orderUnits(cursor: Point) {
    if (this.plan || !this.unitIds.size) return;
    const unit = pickUnit(this.world.units(), cursor, unitMarker);
    const tile = pickTile(cursor, map);
    if (!tile) return;
    const nest = this.world.nestAt(tile);
    const order = this.attackMove ? { type: 'attackMove', tile } as const
      : unit && unit.owner !== 'player' ? { type: 'attack', target: unit.id } as const
      : nest ? { type: 'attack', target: nest.id } as const
      : { type: 'move', tile } as const;
    const result = this.world.execute({ type: 'orderUnits', ids: [...this.unitIds], order });
    this.attackMove = false;
    this.hud.showFeedback(result.ok ? '' : 'No selected unit could reach that destination.');
    this.refreshUnits();
    this.refreshMilitaryHud();
  }

  private recruit(type: UnitType) {
    const building = this.selectedBuilding();
    if (!building) return;
    if (this.world.execute({ type: 'recruit', id: building.id, unit: type }).ok) this.refreshEconomy();
  }

  private cancelRecruit(id: number) {
    const building = this.selectedBuilding();
    if (!building) return;
    if (this.world.execute({ type: 'cancelRecruit', id: building.id, recruit: id }).ok) this.refreshEconomy();
  }

  private refreshMilitaryHud() {
    const selected = this.world.units().filter(({ id }) => this.unitIds.has(id));
    this.militaryHud.show(this.world, this.selectedBuilding(), selected, this.attackMove);
  }

  private refreshUnits() {
    const units = this.world.units();
    this.unitsWerePresent = units.length > 0;
    const alive = new Set(units.map(({ id }) => id));
    for (const id of this.unitIds) if (!alive.has(id)) this.unitIds.delete(id);
    if (!this.unitIds.size) this.attackMove = false;
    this.destinations.clear();
    drawDestinations(this.destinations, units, this.unitIds, this.world.knownNests());
    drawObjects(this.objects, map, this.world, units, this.unitIds);
  }

  private centerCamera() {
    const start = project({ x: map.start.x + map.start.width / 2, y: map.start.y + map.start.height / 2 });
    this.cameras.main.setZoom(1).centerOn(start.x, start.y);
  }

  private restart(debug: boolean) {
    this.match.restart(debug);
    this.unitIds.clear();
    this.attackMove = false;
    this.clearDrag();
    document.querySelector('#map-name')!.textContent = debug ? map.name + ' · Combat sandbox' : map.name;
    this.selected = undefined;
    this.hovered = undefined;
    this.plan = undefined;
    this.pointerInside = false;
    this.centerCamera();
    this.hud.showFeedback();
    this.hud.showTick(0);
    this.matchHud.showControls();
    this.refreshWorld();
  }

  private rocketAction(action: RocketAction) {
    const result = this.world.execute({ type: 'rocketStage', action });
    if (!result.ok) return;
    this.refreshEconomy();
    if (this.world.won) this.matchHud.showResults();
  }

  private clickTile(point?: Point) {
    if (this.plan && point) {
      const result = this.world.execute({ type: 'place', building: this.plan, anchor: point });
      if (!result.ok) {
        this.refreshHover();
        return;
      }
      this.hud.showFeedback();
      this.plan = undefined;
      this.selected = point;
      this.refreshWorld();
      return;
    }
    this.hud.showFeedback();
    this.selected = point;
    this.refreshSelection();
  }

  private selectedBuilding() {
    const id = this.selected && this.world.tileAt(this.selected)?.buildingId;
    return id === undefined ? undefined : this.world.building(id);
  }

  private removeSelected() {
    const building = this.selectedBuilding();
    if (!building) return;
    const result = this.world.execute({ type: building.complete ? 'demolish' : 'cancel', id: building.id });
    if (!result.ok) return;
    const name = BUILDINGS[building.type].name;
    this.hud.showFeedback(building.complete ? `${name} demolished.` : `${name} construction cancelled.`);
    this.refreshWorld();
  }

  private toggleProduction() {
    const building = this.selectedBuilding();
    if (!building?.production) return;
    this.world.execute({ type: 'pauseProduction', id: building.id, paused: !building.production.paused });
    this.refreshEconomy();
  }

  private repair() {
    const building = this.selectedBuilding();
    if (building && this.world.execute({ type: 'repair', id: building.id }).ok) this.refreshEconomy();
  }

  private manageUpgrade() {
    const building = this.selectedBuilding();
    if (!building) return;
    const preview = this.world.upgradePreview(building.id);
    const result = building.upgrade
      ? this.world.execute({ type: 'cancelUpgrade', id: building.id })
      : preview && this.world.execute({ type: 'upgrade', id: building.id, level: preview.level });
    if (result?.ok) this.refreshWorld();
  }

  private refreshWorld() {
    drawColony(this.territory, map, this.world);
    this.refreshUnits();
    this.refreshEconomy();
  }

  private refreshEconomy() {
    this.matchHud.showTick();
    this.hud.showProduction(this.world);
    this.hud.showStock(this.world.stock());
    this.hud.showPopulation(this.world);
    this.refreshSelection();
    this.refreshHover();
  }

  private refreshSelection() {
    const building = this.selectedBuilding();
    const footprint = building?.footprint ?? (this.selected && { ...this.selected, width: 1, height: 1 });
    outline(this.selection, footprint, 0xffc674);
    const nest = this.selected && this.world.nestAt(this.selected);
    if (nest) {
      const center = project(nest.center);
      this.selection.lineStyle(2, 0xd584c8, 0.55).strokeEllipse(
        center.x, center.y, nest.aggression * HALF_TILE_WIDTH * 2 * Math.SQRT2,
        nest.aggression * HALF_TILE_HEIGHT * 2 * Math.SQRT2,
      );
    }
    this.hud.showSelection(this.world, this.selected);
    this.refreshMilitaryHud();
  }

  private refreshHover() {
    if (this.plan && this.hovered) {
      const { footprint, issue, threat } = this.world.preview(this.plan, this.hovered);
      outline(this.hover, footprint, issue ? 0xf48776 : threat ? 0xf0bd69 : 0xb3e68b);
      this.hud.showPlacement(this.plan, issue, true, '', threat);
    } else {
      const footprint = this.hovered && { ...this.hovered, width: 1, height: 1 };
      outline(this.hover, footprint, 0xf6d8ae);
      this.hud.showPlacement(this.plan, undefined, false, this.hud.starterMessage(this.world));
    }
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: viewport,
  backgroundColor: '#201713',
  fps: { smoothStep: false },
  scene: FrontierScene,
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: viewport.clientWidth,
    height: viewport.clientHeight,
  },
});
