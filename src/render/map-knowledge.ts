import type Phaser from 'phaser';
import { BUILDINGS, claimsTerritory } from '../data/buildings';
import { ALIENS, towerAt } from '../data/defence';
import { screenToWorld } from '../input/camera';
import type { Footprint, Point, Size } from '../sim/grid';
import type { World } from '../sim/world';
import { diamond, project, unproject, HALF_TILE_WIDTH, HALF_TILE_HEIGHT } from './isometric';

const footprintCenter = ({ x, y, width, height }: Footprint): Point => ({ x: x + width / 2, y: y + height / 2 });
const DEPOSITS = { iron: 0xece0d3, water: 0x408eff, silicon: 0x50ffed };
const OVERLAYS = {
  territory: 'Claims and territory coverage',
  survey: 'Geological survey',
  deposits: 'Known deposits',
  fertility: 'Fertile soil',
  aliens: 'Known nest aggression',
  towers: 'Operational tower ranges',
} as const;
type Overlay = keyof typeof OVERLAYS;

export class MapKnowledge {
  private readonly canvas = document.querySelector<HTMLCanvasElement>('#minimap')!;
  private readonly context = this.canvas.getContext('2d')!;
  private readonly background = document.createElement('canvas');
  private readonly options = new Set<Overlay>();
  private world?: World;
  private revision = -1;
  private previousView = '';
  private overlayDirty = true;

  constructor(
    private readonly size: Size,
    private readonly camera: Phaser.Cameras.Scene2D.Camera,
    private readonly graphics: Phaser.GameObjects.Graphics,
  ) {
    const { canvas, background } = this;
    canvas.width = background.width = size.width * 2;
    canvas.height = background.height = size.height * 2;
    const navigate = (tile: Point) => {
      const x = Math.min(size.width - .5, Math.max(.5, tile.x));
      const y = Math.min(size.height - .5, Math.max(.5, tile.y));
      const point = project({ x, y });
      camera.centerOn(point.x, point.y);
    };
    canvas.addEventListener('click', (event) => {
      const bounds = canvas.getBoundingClientRect();
      navigate({ x: (event.clientX - bounds.left) * size.width / bounds.width, y: (event.clientY - bounds.top) * size.height / bounds.height });
    });
    canvas.addEventListener('keydown', (event) => {
      const offsets: Record<string, Point> = {
        ArrowLeft: { x: -4, y: 0 }, ArrowRight: { x: 4, y: 0 },
        ArrowUp: { x: 0, y: -4 }, ArrowDown: { x: 0, y: 4 },
      };
      const offset = offsets[event.key];
      if (!offset) return;
      event.preventDefault();
      event.stopPropagation();
      const center = unproject(screenToWorld(camera, { x: camera.width / 2, y: camera.height / 2 }));
      navigate({ x: center.x + offset.x, y: center.y + offset.y });
    });
    const options = document.querySelector('#map-layers')!;
    for (const key of Object.keys(OVERLAYS) as Overlay[]) {
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) this.options.add(key);
        else this.options.delete(key);
        this.overlayDirty = true;
      });
      const label = document.createElement('label');
      label.append(checkbox, OVERLAYS[key]);
      options.append(label);
    }
  }

  render(world: World) {
    if (this.world !== world || this.revision !== world.revision) {
      this.world = world;
      this.revision = world.revision;
      this.drawBackground(world);
      this.previousView = '';
      this.overlayDirty = true;
    }
    if (this.overlayDirty) {
      this.drawOverlays(world);
      this.overlayDirty = false;
    }
    const { camera, canvas, context } = this;
    const key = [world.tick, camera.scrollX, camera.scrollY, camera.zoom, camera.width, camera.height].join(':');
    if (key === this.previousView) return;
    this.previousView = key;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(this.background, 0, 0);
    for (const unit of world.units()) {
      if (unit.owner !== 'player') continue;
      context.fillStyle = '#fff2a7';
      context.fillRect(unit.position.x * 2 - 1, unit.position.y * 2 - 1, 3, 3);
    }
    context.beginPath();
    for (const corner of [{ x: 0, y: 0 }, { x: camera.width, y: 0 }, { x: camera.width, y: camera.height }, { x: 0, y: camera.height }]) {
      const tile = unproject(screenToWorld(camera, corner));
      context.lineTo(tile.x * 2, tile.y * 2);
    }
    context.closePath();
    context.strokeStyle = '#fff';
    context.stroke();
  }

  private drawBackground(world: World) {
    const context = this.background.getContext('2d')!;
    const { width, height } = this.size;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const tile = world.tileAt({ x, y })!;
        context.fillStyle = tile.resource ? '#' + DEPOSITS[tile.resource].toString(16)
          : tile.fertile ? '#70804c' : tile.claimed ? '#ab7351' : tile.terrain === 'rock' ? '#44372f' : '#6e5544';
        context.fillRect(x * 2, y * 2, 2, 2);
      }
    }
    for (const { footprint, complete, active } of world.listBuildings()) {
      const { x, y, width, height } = footprint;
      context.fillStyle = complete && active ? '#ffcc87' : '#edc0b0';
      context.fillRect(x * 2, y * 2, width * 2, height * 2);
    }
    for (const { site } of world.knownNests()) {
      context.strokeStyle = '#ffb5b5';
      context.strokeRect(site.x * 2, site.y * 2, site.width * 2, site.height * 2);
    }
  }

  private drawOverlays(world: World) {
    const pen = this.graphics.clear();
    if (!this.options.size) return;
    const ring = (center: Point, radius: number, color: number, alpha: number) => {
      const point = project(center);
      pen.lineStyle(3, color, alpha).strokeEllipse(point.x, point.y,
        radius * HALF_TILE_WIDTH * Math.SQRT2 * 2, radius * HALF_TILE_HEIGHT * Math.SQRT2 * 2, 64);
    };
    for (let y = 0; y < this.size.height; y++) {
      for (let x = 0; x < this.size.width; x++) {
        const tile = world.tileAt({ x, y })!;
        const center = project({ x: x + .5, y: y + .5 });
        if (tile.claimed && this.options.has('territory')) {
          pen.fillStyle(0xfbb574, .15).fillPoints(diamond({ x, y, width: 1, height: 1 }), true);
        }
        if (tile.scanned && this.options.has('survey')) pen.fillStyle(0xe1c9ff, .9).fillCircle(center.x - 13, center.y, 3);
        if (tile.fertile && this.options.has('fertility')) pen.lineStyle(3, 0xb5ec78).strokeTriangle(
          center.x + 7, center.y + 4, center.x + 17, center.y + 4, center.x + 12, center.y - 5,
        );
        if (tile.resource && this.options.has('deposits')) {
          pen.fillStyle(DEPOSITS[tile.resource]);
          if (tile.resource === 'water') pen.fillCircle(center.x, center.y, 6);
          else if (tile.resource === 'iron') pen.fillRect(center.x - 6, center.y - 5, 12, 10);
          else pen.fillTriangle(center.x - 7, center.y + 5, center.x + 7, center.y + 5, center.x, center.y - 6);
        }
      }
    }
    for (const { active, complete, footprint, type, level, upgrade } of world.listBuildings()) {
      if (!active || !complete) continue;
      if (claimsTerritory(type) && this.options.has('territory')) ring(footprintCenter(footprint), BUILDINGS[type].radius!, 0xfbb574, .85);
      if (type === 'defenceTower' && !upgrade && this.options.has('towers')) ring(footprintCenter(footprint), towerAt(level).range, 0x94dbff, .9);
    }
    if (this.options.has('aliens')) {
      for (const { center } of world.knownNests()) ring(center, ALIENS.aggression, 0xff837c, .9);
    }
  }
}
