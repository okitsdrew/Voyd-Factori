import Phaser from 'phaser';
import { inBounds, turned, type Point, type Rotation } from '../core/grid';
import { pieces } from '../data/pieces';
import { pieceAt, whyItDoesNotFit } from '../sim/behaviours/footprint';
import { portPlace, withPortMoved, withPortSwitched, type PortRef, type PortsMemory } from '../sim/behaviours/ports';
import { whyNotGet, type Command } from '../sim/commands';
import { extendPath, planBelts } from '../sim/planBelts';
import { planMove } from '../sim/planMove';
import type { Floor, GameState, Piece } from '../sim/state';

export interface FloorInputHost {
  state(): GameState;
  floorId(): string;
  /** Where a screen position is on the floor, in tiles and parts of tiles. */
  positionAt(screenX: number, screenY: number): Point;
  execute(command: Command): void;
  /** The tool or the selection changed. */
  changed(): void;
}

interface Tool {
  kind: string;
  rotation: Rotation;
}
interface Ghost extends Tool, Point {
  ok: boolean;
}

/** What the left button is in the middle of. */
type Action =
  /** Held down on a piece, and not moved to another tile yet. */
  | { type: 'press'; tile: Point; piece: string; side: number | null }
  | { type: 'drag'; from: Point; piece: string; turns: number }
  | { type: 'paint'; path: Point[] };

/** How close to a tile's edge counts as clicking a port, in tiles. */
const PORT_REACH = 0.27;
const DOUBLE_CLICK_MS = 350;

/** Turns mouse actions on the floor into commands. */
export class FloorInput {
  /** The tile under the mouse, or null when it's off the floor. */
  hover: Point | null = null;
  /** The kind of piece a click places, or null for just a hand. */
  tool: Tool | null = null;
  /** The piece the Inspector shows. */
  selected: string | null = null;
  /** When the mouse last changed tile or clicked. */
  restingSince = 0;
  private action: Action | null = null;
  private port: { piece: string; ref: PortRef; since: number } | null = null;
  private erasing = false;

  constructor(
    scene: Phaser.Scene,
    private readonly host: FloorInputHost,
  ) {
    const { Events } = Phaser.Input;
    scene.input.mouse?.disableContextMenu();
    scene.input.on(Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => this.moveTo(pointer));
    scene.input.on(Events.GAME_OUT, () => (this.hover = null));
    scene.input.on(Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      this.moveTo(pointer);
      this.restingSince = performance.now();
      if (pointer.rightButtonDown()) this.rightDown();
      else if (pointer.leftButtonDown()) this.leftDown(pointer);
    });
    const release = () => {
      this.erasing = false;
      this.leftUp();
    };
    scene.input.on(Events.POINTER_UP, release);
    scene.input.on(Events.POINTER_UP_OUTSIDE, release);
  }

  /** What to draw on top of the floor. */
  overlay() {
    const { action, port, hover, selected } = this;
    const moving = port && this.floor.pieces[port.piece];
    const edges = moving ? this.freeEdges(moving, port.ref) : [];
    return {
      hover,
      selected,
      ghosts: this.ghosts(),
      lifted: action?.type === 'drag' ? [action.piece] : [],
      port: port && { ...port, edges },
    };
  }

  /** Whether the mouse is busy, so a tooltip would be in the way. */
  get busy(): boolean {
    return this.action?.type === 'drag' || this.action?.type === 'paint' || this.port !== null;
  }

  setTool(kind: string | null): void {
    const sameKind = this.tool?.kind === kind;
    this.tool = kind === null || sameKind ? null : { kind, rotation: pieces.get(kind).startRotation ?? 0 };
    this.action = null;
    this.port = null;
    this.host.changed();
  }

  /** Forgets anything in progress, such as when another floor or game is shown. */
  reset(): void {
    this.action = null;
    this.port = null;
    this.selected = null;
    this.host.changed();
  }

  /** Esc: drops the most recent thing first. */
  cancel(): void {
    if (this.action || this.port) {
      this.action = null;
      this.port = null;
    } else if (this.tool) this.tool = null;
    else this.selected = null;
    this.host.changed();
  }

  /** R: turns what's being carried, or the piece about to be placed, or the one under the mouse. */
  rotate(): void {
    if (this.action?.type === 'drag') this.action.turns += 1;
    else if (this.tool) this.tool.rotation = turned(this.tool.rotation, 1);
    else {
      const piece = this.hovered();
      if (!piece || !(piece.memory.belt || piece.memory.ports)) return;
      const moves = planMove(this.floor, [piece.id], { x: 0, y: 0 }, 1);
      if (moves) this.execute({ type: 'move', floor: this.host.floorId(), moves });
    }
  }

  /** Q: picks the kind of piece under the mouse, facing the same way. */
  pipette(): void {
    const piece = this.hovered();
    this.tool = piece && { kind: piece.kind, rotation: piece.rotation };
    this.host.changed();
  }

  /** Del: picks up the piece under the mouse, or the selected one. */
  remove(): void {
    const id = this.hovered()?.id ?? this.selected;
    if (id && this.floor.pieces[id]) this.pickUp(id);
  }

  pickUp(id: string): void {
    if (this.selected === id) this.selected = null;
    this.port = null;
    this.execute({ type: 'pickUp', floor: this.host.floorId(), pieces: [id] });
    this.host.changed();
  }

  private get floor(): Floor {
    return this.host.state().floors[this.host.floorId()]!;
  }

  private get painting(): boolean {
    return Boolean(this.tool && pieces.get(this.tool.kind).behaviours.belt);
  }

  private hovered(): Piece | null {
    return this.hover && pieceAt(this.floor, this.hover.x, this.hover.y);
  }

  private execute(command: Command): void {
    this.host.execute(command);
  }

  private moveTo({ x, y }: { x: number; y: number }): void {
    const at = this.host.positionAt(x, y);
    const tile = { x: Math.floor(at.x), y: Math.floor(at.y) };
    const before = this.hover;
    this.hover = inBounds(this.floor.size, tile.x, tile.y) ? tile : null;
    if (!this.hover || (before?.x === tile.x && before.y === tile.y)) return;
    this.restingSince = performance.now();

    const { action } = this;
    if (action?.type === 'press' && (action.tile.x !== tile.x || action.tile.y !== tile.y)) {
      this.port = null;
      this.action = this.painting
        ? { type: 'paint', path: extendPath([action.tile], tile) }
        : { type: 'drag', from: action.tile, piece: action.piece, turns: 0 };
    } else if (action?.type === 'paint') action.path = extendPath(action.path, tile);
    if (this.erasing) this.eraseBelt();
  }

  private leftDown(pointer: { x: number; y: number }): void {
    if (!this.hover) return;
    const tile = this.hover;
    const piece = this.hovered();
    if (piece) {
      const side = this.sideAt(piece, this.host.positionAt(pointer.x, pointer.y));
      this.action = { type: 'press', tile, piece: piece.id, side };
      const onPort = side !== null && (this.port?.piece === piece.id || portOn(piece, side));
      // At once rather than on release, so quick clicking feels right.
      if (piece.memory.generator && !onPort) this.execute({ type: 'click', floor: this.host.floorId(), piece: piece.id });
      return;
    }
    this.port = null;
    if (this.painting) this.action = { type: 'paint', path: [tile] };
    else if (this.tool) {
      const { kind, rotation } = this.tool;
      this.execute({ type: 'place', floor: this.host.floorId(), kind, ...tile, rotation });
      if (whyNotGet(this.host.state(), kind)) this.tool = null;
    } else this.selected = null;
    this.host.changed();
  }

  private leftUp(): void {
    const { action } = this;
    this.action = null;
    if (!action) return;
    if (action.type === 'press') this.tap(action.piece, action.side);
    else if (action.type === 'paint') {
      const { kind, rotation } = this.tool!;
      const commands = planBelts(this.host.floorId(), this.floor, action.path, kind, rotation);
      if (commands.length > 0) this.execute({ type: 'group', commands });
    } else if (this.hover) {
      const moves = this.planDrag(action);
      if (moves) this.execute({ type: 'move', floor: this.host.floorId(), moves });
    }
    this.host.changed();
  }

  /** A click on a piece: on a port or a highlighted side it edits ports, anywhere else it opens the Inspector. */
  private tap(id: string, side: number | null): void {
    const piece = this.floor.pieces[id];
    if (!piece) return;
    const picked = this.port;
    this.port = null;
    const ports = piece.memory.ports as PortsMemory | undefined;
    if (ports && side !== null) {
      const ref = portOn(piece, side);
      if (picked?.piece === id) {
        const same = ref && ref.group === picked.ref.group && ref.index === picked.ref.index;
        if (!same) this.setPorts(id, withPortMoved(ports, picked.ref, side));
        else if (Date.now() - picked.since < DOUBLE_CLICK_MS) this.setPorts(id, withPortSwitched(ports, ref));
        return;
      }
      if (ref) {
        this.port = { piece: id, ref, since: Date.now() };
        this.selected = id;
        return;
      }
    }
    this.selected = id;
  }

  private setPorts(piece: string, ports: PortsMemory): void {
    this.execute({ type: 'setPorts', floor: this.host.floorId(), piece, ports });
  }

  private rightDown(): void {
    if (this.action) {
      this.action = null;
      return;
    }
    const piece = this.hovered();
    if (piece) {
      this.erasing = Boolean(piece.memory.belt);
      this.pickUp(piece.id);
    } else this.cancel();
  }

  /** Holding the right button sweeps up belts, but never machines. */
  private eraseBelt(): void {
    const piece = this.hovered();
    if (piece?.memory.belt) this.pickUp(piece.id);
  }

  private planDrag({ piece, from, turns }: Extract<Action, { type: 'drag' }>) {
    return this.hover && planMove(this.floor, [piece], { x: this.hover.x - from.x, y: this.hover.y - from.y }, turns);
  }

  private ghosts(): Ghost[] {
    const { action, tool, hover, floor } = this;
    if (action?.type === 'drag') {
      if (!hover) return [];
      const moves = this.planDrag(action);
      if (moves) return moves.map(({ piece, ...spot }) => ({ kind: floor.pieces[piece]!.kind, ...spot, ok: true }));
      const piece = floor.pieces[action.piece];
      return piece ? [{ kind: piece.kind, ...hover, rotation: turned(piece.rotation, action.turns), ok: false }] : [];
    }
    if (!tool) return [];
    if (action?.type === 'paint') {
      return planBelts('', floor, action.path, tool.kind, tool.rotation).flatMap((command) => {
        if (command.type === 'place') return [{ kind: tool.kind, x: command.x, y: command.y, rotation: command.rotation, ok: true }];
        return command.type === 'move' ? command.moves.map(({ x, y, rotation }) => ({ kind: tool.kind, x, y, rotation, ok: true })) : [];
      });
    }
    if (!hover || this.hovered()) return [];
    const spot = { ...tool, ...hover };
    return [{ ...spot, ok: !whyItDoesNotFit(floor, spot) && !whyNotGet(this.host.state(), tool.kind) }];
  }

  /** The edge of a piece near this position, or null if it's nearer the middle. */
  private sideAt(piece: Piece, at: Point): number | null {
    const ports = piece.memory.ports as PortsMemory | undefined;
    if (!ports) return null;
    for (const edge of this.allEdges(piece)) {
      const { tile, direction } = portPlace(piece, edge);
      const [dx, dy] = [at.x - tile.x, at.y - tile.y];
      if (dx < 0 || dy < 0 || dx > 1 || dy > 1) continue;
      const [depth, across] = [
        [dy, dx],
        [1 - dx, dy],
        [1 - dy, dx],
        [dx, dy],
      ][direction]!;
      if (depth! < PORT_REACH && Math.abs(across! - 0.5) < 0.5 - PORT_REACH) return edge;
    }
    return null;
  }

  private allEdges(piece: Piece): number[] {
    const [w, h] = pieces.get(piece.kind).footprint;
    return Array.from({ length: 2 * (w + h) }, (_, edge) => edge);
  }

  private freeEdges(piece: Piece, { group, index }: PortRef): number[] {
    const own = (piece.memory.ports as PortsMemory)[group][index]!.edge;
    return this.allEdges(piece).filter((edge) => edge !== own);
  }
}

/** Which port is on this edge, if any. */
function portOn(piece: Piece, edge: number): PortRef | null {
  const ports = piece.memory.ports as PortsMemory | undefined;
  for (const group of ['in', 'out'] as const) {
    const index = ports?.[group].findIndex((port) => port.edge === edge) ?? -1;
    if (index >= 0) return { group, index };
  }
  return null;
}
