import { edgeAt, edgeCount, type Direction, type Point } from '../../core/grid';
import type { BehaviourSettings } from '../../data/behaviours';
import { pieces } from '../../data/pieces';
import type { Piece } from '../state';
import { isRecord, isWhole, type Behaviour } from './types';

export interface Port {
  /** Which outside edge it's on, before the piece is turned. See `edgeAt`. */
  edge: number;
  on: boolean;
}
export interface PortsMemory {
  in: Port[];
  out: Port[];
}

export const ports: Behaviour<BehaviourSettings['ports'], PortsMemory> = {
  create: ({ inputs, outputs }) => ({
    in: inputs.map((edge) => ({ edge, on: true })),
    out: outputs.map((edge) => ({ edge, on: true })),
  }),
  isValid: (memory): memory is PortsMemory => isRecord(memory) && isPortList(memory.in) && isPortList(memory.out),
};

function isPortList(value: unknown): value is Port[] {
  return Array.isArray(value) && value.every((port) => isRecord(port) && isWhole(port.edge) && typeof port.on === 'boolean');
}

/** Where a port is on the floor: the tile it belongs to and the way it faces. */
export function portPlace(piece: Piece, edge: number): { tile: Point; direction: Direction } {
  const [w, h] = pieces.get(piece.kind).footprint;
  const { tile, direction } = edgeAt({ w, h }, edge, piece.rotation);
  return { tile: { x: piece.x + tile.x, y: piece.y + tile.y }, direction };
}

/** The edge of a piece on this tile facing this way, or null if that isn't on its outside. */
export function edgeFacing(piece: Piece, tile: Point, direction: Direction): number | null {
  const [w, h] = pieces.get(piece.kind).footprint;
  for (let edge = 0; edge < edgeCount({ w, h }); edge++) {
    const place = portPlace(piece, edge);
    if (place.direction === direction && place.tile.x === tile.x && place.tile.y === tile.y) return edge;
  }
  return null;
}

/** Why a new port arrangement isn't allowed, or null if it is. */
export function whyPortsAreWrong(piece: Piece, next: PortsMemory): string | null {
  const now = piece.memory.ports as PortsMemory | undefined;
  if (!now) return 'That piece has no ports.';
  const [w, h] = pieces.get(piece.kind).footprint;
  const edges = [...next.in, ...next.out].map(({ edge }) => edge);
  if (next.in.length !== now.in.length || next.out.length !== now.out.length) return 'A piece can’t gain or lose ports.';
  if (edges.some((edge) => !isWhole(edge) || edge >= edgeCount({ w, h }))) return 'That side doesn’t exist.';
  if (new Set(edges).size !== edges.length) return 'Only one port fits on a side.';
  return null;
}

export type PortRef = { group: 'in' | 'out'; index: number };

/** The arrangement after moving one port to an edge. A port already there swaps places with it. */
export function withPortMoved(memory: PortsMemory, { group, index }: PortRef, edge: number): PortsMemory {
  const next = structuredClone(memory);
  const port = next[group][index]!;
  const other = [...next.in, ...next.out].find((candidate) => candidate !== port && candidate.edge === edge);
  if (other) other.edge = port.edge;
  port.edge = edge;
  port.on = true;
  return next;
}

export function withPortSwitched(memory: PortsMemory, { group, index }: PortRef): PortsMemory {
  const next = structuredClone(memory);
  const port = next[group][index]!;
  port.on = !port.on;
  return next;
}
