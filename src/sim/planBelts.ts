import { directionTo, turned, type Point, type Rotation } from '../core/grid';
import type { Command } from './commands';
import { pieceAt } from './behaviours/footprint';
import { edgeFacing, withPortMoved, type PortsMemory } from './behaviours/ports';
import { openOutputs, targetOf } from './flow';
import type { Floor, Piece } from './state';

/**
 * Turns a line drawn through neighbouring tiles into belts pointing along it. Existing belts on the
 * line are turned. Where the line starts or ends on a machine, a port that isn't in use yet moves to meet it.
 */
export function planBelts(floorId: string, floor: Floor, path: readonly Point[], kind: string, lastRotation: Rotation): Command[] {
  const commands: Command[] = [];
  for (const [i, tile] of path.entries()) {
    const next = path[i + 1];
    const before = path[i - 1];
    const rotation = (next && directionTo(tile, next)) ?? (before && directionTo(before, tile)) ?? lastRotation;
    const there = pieceAt(floor, tile.x, tile.y);
    if (!there) commands.push({ type: 'place', floor: floorId, kind, x: tile.x, y: tile.y, rotation });
    else if (there.memory.belt) {
      // The line's last tile joins an existing belt, so that one keeps its direction.
      const joins = !next && before;
      if (!joins && there.rotation !== rotation) {
        commands.push({ type: 'move', floor: floorId, moves: [{ piece: there.id, x: tile.x, y: tile.y, rotation }] });
      }
    } else {
      const ports = meetLine(floor, there, tile, before, next);
      if (ports) commands.push({ type: 'setPorts', floor: floorId, piece: there.id, ports });
    }
  }
  return commands;
}

function meetLine(floor: Floor, piece: Piece, tile: Point, before: Point | undefined, next: Point | undefined): PortsMemory | null {
  const now = piece.memory.ports as PortsMemory | undefined;
  if (!now) return null;
  let ports = now;
  const meet = (group: 'in' | 'out', towards: Point | undefined) => {
    const direction = towards && directionTo(tile, towards);
    const edge = direction == null ? null : edgeFacing(piece, tile, direction);
    if (edge === null || ports[group].some((port) => port.on && port.edge === edge)) return;
    const index = ports[group].findIndex((_, i) => !inUse(floor, piece, group, i));
    if (index >= 0) ports = withPortMoved(ports, { group, index }, edge);
  };
  meet('in', before);
  meet('out', next);
  return ports === now ? null : ports;
}

/** Whether a port is connected to something, so moving it would break a line. */
function inUse(floor: Floor, piece: Piece, group: 'in' | 'out', index: number): boolean {
  const port = (piece.memory.ports as PortsMemory)[group][index]!;
  if (!port.on) return false;
  const only: PortsMemory = { in: [], out: [], [group]: [port] };
  const alone = { ...piece, memory: { ports: only } };
  if (group === 'out') return openOutputs(alone).some((out) => targetOf(floor, out));
  return Object.values(floor.pieces).some((other) => openOutputs(other).some((out) => edgeFacing(piece, out.to, turned(out.direction, 2)) === port.edge));
}

/**
 * Adds a tile to a line being drawn. Going back over the line shortens it, and tiles the mouse
 * jumped over are filled in, across first and then down.
 */
export function extendPath(path: readonly Point[], tile: Point): Point[] {
  const next = [...path];
  for (;;) {
    const last = next.at(-1);
    if (!last) return [tile];
    if (last.x === tile.x && last.y === tile.y) return next;
    const step = last.x === tile.x ? { x: last.x, y: last.y + Math.sign(tile.y - last.y) } : { x: last.x + Math.sign(tile.x - last.x), y: last.y };
    const seen = next.findIndex(({ x, y }) => x === step.x && y === step.y);
    if (seen >= 0) next.length = seen + 1;
    else next.push(step);
  }
}
