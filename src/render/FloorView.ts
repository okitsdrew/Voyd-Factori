import type Phaser from 'phaser';
import { viewConfig } from '../config/view';
import type { Point } from '../core/grid';
import { pieces } from '../data/pieces';
import { footprintSize } from '../sim/behaviours/footprint';
import type { PulseMemory } from '../sim/behaviours/pulse';
import type { Floor, Piece } from '../sim/state';
import { secondsToTicks } from '../sim/time';

/** Draws one floor, centred and as large as fits. Only ever reads the sim. */
export class FloorView {
  private readonly graphics: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    this.graphics = scene.add.graphics();
  }

  /** Which tile is under a screen position. It may be outside the floor. */
  tileAt(floor: Floor, screenX: number, screenY: number): Point {
    const { left, top, tile } = this.layout(floor);
    return { x: Math.floor((screenX - left) / tile), y: Math.floor((screenY - top) / tile) };
  }

  /** The middle of a tile on screen. Used by the smoke test to click real tiles. */
  centreOf(floor: Floor, { x, y }: Point): Point {
    const { left, top, tile } = this.layout(floor);
    return { x: left + (x + 0.5) * tile, y: top + (y + 0.5) * tile };
  }

  /** `betweenTicks` (0 to 1) smooths movement between sim ticks. */
  draw(floor: Floor, hover: Point | null, betweenTicks: number): void {
    const { left, top, tile } = this.layout(floor);
    const { w, h } = floor.size;
    const g = this.graphics.clear();
    g.fillStyle(colour(viewConfig.floorColor)).fillRect(left, top, w * tile, h * tile);
    g.lineStyle(1, colour(viewConfig.gridColor));
    for (let x = 0; x <= w; x++) g.lineBetween(left + x * tile, top, left + x * tile, top + h * tile);
    for (let y = 0; y <= h; y++) g.lineBetween(left, top + y * tile, left + w * tile, top + y * tile);
    for (const piece of Object.values(floor.pieces)) this.drawPiece(piece, left, top, tile, betweenTicks);
    if (hover) g.lineStyle(2, colour(viewConfig.hoverColor)).strokeRect(left + hover.x * tile, top + hover.y * tile, tile, tile);
  }

  private drawPiece(piece: Piece, left: number, top: number, tile: number, betweenTicks: number): void {
    const def = pieces.get(piece.kind);
    const size = footprintSize(piece.kind, piece.rotation);
    const inset = (viewConfig.tileInset * tile) / viewConfig.tileSize;
    const box = [left + piece.x * tile + inset, top + piece.y * tile + inset, size.w * tile - inset * 2, size.h * tile - inset * 2] as const;
    this.graphics.fillStyle(colour(def.placeholderColor)).fillRect(...box);

    if (def.behaviours.pulse) {
      const { ticksSincePulse } = piece.memory.pulse as PulseMemory;
      const progress = (ticksSincePulse + betweenTicks) / secondsToTicks(def.behaviours.pulse.everySeconds);
      this.graphics.fillStyle(colour(viewConfig.pulseColor), Math.max(0, 1 - progress)).fillRect(...box);
    }
  }

  private layout(floor: Floor): { left: number; top: number; tile: number } {
    const { width, height } = this.scene.scale;
    const { tileSize, maxZoom, margin } = viewConfig;
    const fit = Math.min((width - margin * 2) / (floor.size.w * tileSize), (height - margin * 2) / (floor.size.h * tileSize));
    // Whole-number zoom keeps pixel art crisp. Only a floor too big for the screen shrinks below 1.
    const zoom = fit >= 1 ? Math.min(Math.floor(fit), maxZoom) : Math.max(fit, 0.1);
    const tile = tileSize * zoom;
    return {
      left: Math.round((width - floor.size.w * tile) / 2),
      top: Math.round((height - floor.size.h * tile) / 2),
      tile,
    };
  }
}

function colour(hex: string): number {
  return parseInt(hex.slice(1), 16);
}
