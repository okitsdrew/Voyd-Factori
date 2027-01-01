import type Phaser from 'phaser';
import { simConfig } from '../config/sim';
import { viewConfig } from '../config/view';
import { directionTo, stepFrom, turned, type Direction, type Point, type Rotation } from '../core/grid';
import { items } from '../data/items';
import { pieces } from '../data/pieces';
import { recipes } from '../data/recipes';
import type { BeltMemory, Stack } from '../sim/behaviours/belt';
import type { CrafterMemory } from '../sim/behaviours/crafter';
import { coveredTiles, footprintSize } from '../sim/behaviours/footprint';
import { helpedBy } from '../sim/behaviours/helper';
import { portPlace, type PortRef, type PortsMemory } from '../sim/behaviours/ports';
import { createMemory } from '../sim/behaviours';
import { beltCapacity } from '../sim/calc';
import { beltProgress, cargoPositions, feederOn, slideProgress } from '../sim/flow';
import type { Floor, Piece } from '../sim/state';
import { statusOf } from '../sim/status';
import { secondsToTicks } from '../sim/time';
import { Pen } from './Pen';
import { LOOKS } from './placeholders';

/** What the player is doing with the mouse, drawn on top of the factory. */
export interface Overlay {
  hover: Point | null;
  /** Pieces shown where they would end up. */
  ghosts: readonly { kind: string; x: number; y: number; rotation: Rotation; ok: boolean }[];
  /** Pieces on the move. They fade where they still stand. */
  lifted: readonly string[];
  selected: string | null;
  /** A port waiting for you to click its new side. */
  port: { piece: string; ref: PortRef; edges: readonly number[] } | null;
}

export interface FrameInfo {
  tick: number;
  /** From 0 to 1. Smooths movement between sim ticks. */
  betweenTicks: number;
  /** Items per second a belt carried lately. */
  beltRate(pieceId: string): number;
}

/** A belt this full, or fuller, is marked as saturated. */
const SATURATED = 0.95;

/** Draws one floor, centred and as large as fits. Only ever reads the sim. */
export class FloorView {
  private readonly graphics: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    this.graphics = scene.add.graphics();
  }

  /** Where a screen position is on the floor, in tiles. The part after the dot is the spot within the tile. */
  positionAt(floor: Floor, screenX: number, screenY: number): Point {
    const { left, top, tile } = this.layout(floor);
    return { x: (screenX - left) / tile, y: (screenY - top) / tile };
  }

  /** The opposite: where a floor position is on screen. */
  onScreen(floor: Floor, { x, y }: Point): Point {
    const { left, top, tile } = this.layout(floor);
    return { x: left + x * tile, y: top + y * tile };
  }

  draw(floor: Floor, overlay: Overlay, frame: FrameInfo): void {
    const { left, top, tile } = this.layout(floor);
    const { w, h } = floor.size;
    const g = this.graphics.clear();
    const pen = (x: number, y: number, turn: Direction = 0, alpha = 1) => new Pen(g, left + x * tile, top + y * tile, tile, turn, alpha);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) pen(x, y).rect(0, 0, 1, 1, viewConfig.gridColor).rect(0.01, 0.01, 0.98, 0.98, viewConfig.floorColor);
    }
    const all = Object.values(floor.pieces);
    const fade = (piece: Piece) => (overlay.lifted.includes(piece.id) ? 0.3 : 1);
    // All belts first, then what's on them, so an item crossing between two tiles is never cut in half.
    const belts = all.filter((piece) => piece.memory.belt);
    for (const belt of belts) this.drawBelt(floor, belt, pen(belt.x, belt.y, belt.rotation, fade(belt)), frame);
    for (const belt of belts) this.drawCargo(floor, belt, pen(belt.x, belt.y, belt.rotation, fade(belt)), frame);
    for (const piece of all) if (!piece.memory.belt) this.drawMachine(floor, piece, (x, y, turn) => pen(x, y, turn, fade(piece)), frame);

    for (const ghost of overlay.ghosts) {
      const piece: Piece = { ...ghost, id: '', memory: createMemory(ghost.kind) };
      if (piece.memory.belt) this.drawBelt(null, piece, pen(piece.x, piece.y, piece.rotation, 0.6), frame);
      else this.drawMachine(null, piece, (x, y, turn) => pen(x, y, turn, 0.6), frame);
      for (const { x, y } of coveredTiles(ghost)) {
        const color = ghost.ok ? viewConfig.goodColor : viewConfig.badColor;
        pen(x, y).rect(0, 0, 1, 1, color, 0.2).outline(color);
      }
    }
    const selected = overlay.selected && floor.pieces[overlay.selected];
    if (selected) for (const { x, y } of coveredTiles(selected)) pen(x, y).outline(viewConfig.hoverColor, 0.04);
    if (overlay.hover) pen(overlay.hover.x, overlay.hover.y).outline(viewConfig.hoverColor, 0.02);
    const moving = overlay.port && floor.pieces[overlay.port.piece];
    if (overlay.port && moving) {
      for (const edge of overlay.port.edges) {
        const { tile: at, direction } = portPlace(moving, edge);
        pen(at.x, at.y, direction).rect(0.15, 0, 0.7, 0.14, viewConfig.goodColor, 0.85);
      }
    }
  }

  private drawBelt(floor: Floor | null, belt: Piece, pen: Pen, frame: FrameInfo): void {
    const fed = ([2, 1, 3] as const).filter((side) => floor && feederOn(floor, belt, side));
    const sides = fed.length > 0 ? fed : [2 as const];
    const arm = (side: Direction) => pen.turned(turned(belt.rotation, side)).rect(0.14, 0, 0.72, 0.86, viewConfig.beltColor);
    for (const side of [0 as const, ...sides]) arm(side);

    const memory = belt.memory.belt as BeltMemory;
    const stuck = memory.slots.every((stack) => stack && !stack.moved);
    const rolling = stuck ? 0 : (beltProgress(frame.tick + frame.betweenTicks) / memory.slots.length) % 1;
    const saturated = frame.beltRate(belt.id) >= beltCapacity() * SATURATED;
    for (const offset of [0, 0.5]) {
      const along = (rolling + offset) % 1;
      const { x, y, facing } = alongBelt(sides[0]!, along);
      drawChevron(pen.turned(turned(belt.rotation, facing)), facing, x, y, saturated ? viewConfig.hoverColor : viewConfig.beltMarkColor);
    }
  }

  private drawCargo(floor: Floor, belt: Piece, pen: Pen, frame: FrameInfo): void {
    const { slots } = belt.memory.belt as BeltMemory;
    const positions = cargoPositions(belt.memory.belt as BeltMemory, slideProgress(frame.tick, frame.betweenTicks));
    for (const [i, stack] of slots.entries()) {
      if (!stack) continue;
      const { x, y } = alongBelt(stack.from, positions[i]!);
      drawStack(pen, stack, x, y);
    }
    const front = slots.at(-1);
    // A jammed belt flashes the item that is holding everything up.
    if (front && !front.moved && (frame.tick / simConfig.ticksPerSecond) % 1 < 0.5 && statusOf(floor, belt).kind === 'blocked') {
      const { x, y } = alongBelt(front.from, (slots.length - 0.5) / slots.length);
      pen.circle(x, y, 0.13, viewConfig.badColor, 0.6);
    }
  }

  private drawMachine(floor: Floor | null, piece: Piece, penAt: (x: number, y: number, turn?: Direction) => Pen, frame: FrameInfo): void {
    const def = pieces.get(piece.kind);
    const look = LOOKS[piece.kind];
    const { w, h } = footprintSize(piece.kind, piece.rotation);
    const inset = viewConfig.tileInset / viewConfig.tileSize;
    const pen = penAt(piece.x, piece.y);
    if (look && w === 1 && h === 1) {
      const craft = (piece.memory.crafter as CrafterMemory | undefined)?.craft;
      const total = craft ? secondsToTicks(recipes.get(craft.recipe).seconds) : 1;
      look(pen, {
        time: (frame.tick + frame.betweenTicks) / simConfig.ticksPerSecond,
        working: Boolean(craft),
        progress: craft ? Math.min(1, Math.max(0, 1 - craft.ticksLeft / total)) : 0,
        reach: floor && piece.memory.helper ? helpedBy(floor, piece).flatMap((gate) => directionTo(piece, gate) ?? []) : [],
      });
    } else {
      pen.rect(inset, inset, w - inset * 2, h - inset * 2, def.placeholderColor);
    }

    const ports = piece.memory.ports as PortsMemory | undefined;
    for (const [group, color] of [['in', viewConfig.inputColor], ['out', viewConfig.outputColor]] as const) {
      for (const { edge, on } of ports?.[group] ?? []) {
        const { tile, direction } = portPlace(piece, edge);
        const shape = group === 'in' ? ([0.36, 0.02, 0.64, 0.02, 0.5, 0.18] as const) : ([0.36, 0.17, 0.64, 0.17, 0.5, 0.01] as const);
        penAt(tile.x, tile.y, direction).triangle([...shape], on ? color : viewConfig.beltMarkColor, on);
      }
    }
    if (floor && statusOf(floor, piece).kind === 'blocked') {
      pen.circle(0.84, 0.16, 0.13, viewConfig.badColor).rect(0.82, 0.08, 0.04, 0.1, '#1d1519').rect(0.82, 0.2, 0.04, 0.04, '#1d1519');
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

/** A point on a belt that points up: in from one side, to the middle, and out at the top. */
function alongBelt(from: Direction, along: number): { x: number; y: number; facing: Direction } {
  const reach = Math.abs(along - 0.5);
  const side = along < 0.5 ? from : 0;
  const { x, y } = stepFrom({ x: 0, y: 0 }, side);
  return { x: 0.5 + x * reach, y: 0.5 + y * reach, facing: along < 0.5 ? turned(from, 2) : 0 };
}

/** `x` and `y` are for a belt that points up, and `pen` is already turned the way the arrow faces. */
function drawChevron(pen: Pen, facing: Direction, x: number, y: number, color: string): void {
  let [dx, dy] = [x - 0.5, y - 0.5];
  for (let i = 0; i < facing; i++) [dx, dy] = [dy, -dx];
  const [cx, cy] = [dx + 0.5, dy + 0.5];
  pen.line(cx - 0.16, cy + 0.08, cx, cy - 0.08, 0.05, color).line(cx, cy - 0.08, cx + 0.16, cy + 0.08, 0.05, color);
}

/** One dot per item, in a square. */
function drawStack(pen: Pen, { item, count }: Stack, x: number, y: number): void {
  const across = Math.ceil(Math.sqrt(count));
  const size = 0.18;
  const dot = size / across;
  const { color } = items.get(item);
  pen.rect(x - size / 2 - 0.02, y - size / 2 - 0.02, size + 0.04, size + 0.04, '#1d1519');
  for (let i = 0; i < count; i++) {
    pen.rect(x - size / 2 + (i % across) * dot, y - size / 2 + Math.floor(i / across) * dot, dot * (across > 1 ? 0.85 : 1), dot * (across > 1 ? 0.85 : 1), color);
  }
}
