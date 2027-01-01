import type { Rotation, Size } from '../core/grid';
import { pieces } from '../data/pieces';
import { createMemory } from './behaviours';
import { lift, putDown, whyItDoesNotFit } from './behaviours/footprint';
import type { SimEvents } from './events';
import { createFloor, type Floor, type GameState, type Piece } from './state';

/** Everything the player can do. Mouse, keyboard and dev tools all just make these. */
export type Command =
  | { type: 'place'; floor: string; kind: string; x: number; y: number; rotation: Rotation }
  | { type: 'pickUp'; floor: string; pieces: string[] }
  /** Moves and turns any number of pieces at once: all of them, or none if one doesn't fit. */
  | { type: 'move'; floor: string; moves: PieceMove[] }
  | { type: 'addFloor'; id: string; name: string; size: Size }
  /** Puts back exact pieces, contents included. This is how undo reverses a pick-up. */
  | { type: 'restore'; floor: string; pieces: Piece[] };

export interface PieceMove {
  piece: string;
  x: number;
  y: number;
  rotation: Rotation;
}

type EventNote = { [K in keyof SimEvents]: [name: K, payload: SimEvents[K]] }[keyof SimEvents];

export type Outcome =
  | {
      ok: true;
      /** The command that reverses this one, or null if it can't be undone. */
      inverse: Command | null;
      event: EventNote;
    }
  | { ok: false; reason: string };

type Handlers = { [T in Command['type']]: (state: GameState, command: Extract<Command, { type: T }>) => Outcome };

const handlers: Handlers = {
  place(state, { floor: floorId, kind, x, y, rotation }) {
    const floor = state.floors[floorId];
    if (!floor) return no('That floor does not exist.');
    if (!pieces.has(kind)) return no(`There is no piece called "${kind}".`);
    const problem = whyItDoesNotFit(floor, { kind, x, y, rotation });
    if (problem) return no(problem);
    const id = `p${state.nextPieceNumber++}`;
    putDown(floor, { id, kind, x, y, rotation, memory: createMemory(kind) });
    return changed(floorId, { type: 'pickUp', floor: floorId, pieces: [id] });
  },

  pickUp(state, { floor: floorId, pieces: ids }) {
    const floor = state.floors[floorId];
    if (!floor) return no('That floor does not exist.');
    const found = findPieces(floor, ids);
    if (!found) return no('That piece is not there any more.');
    for (const piece of found) lift(floor, piece);
    return changed(floorId, { type: 'restore', floor: floorId, pieces: structuredClone(found) });
  },

  move(state, { floor: floorId, moves }) {
    const floor = state.floors[floorId];
    if (!floor) return no('That floor does not exist.');
    const found = findPieces(floor, moves.map((move) => move.piece));
    if (!found) return no('That piece is not there any more.');

    for (const piece of found) lift(floor, piece);
    const placed: Piece[] = [];
    for (const [i, piece] of found.entries()) {
      const { x, y, rotation } = moves[i]!;
      const moved = { ...piece, x, y, rotation };
      const problem = whyItDoesNotFit(floor, moved);
      if (problem) {
        for (const done of placed) lift(floor, done);
        for (const original of found) putDown(floor, original);
        return no(problem);
      }
      putDown(floor, moved);
      placed.push(moved);
    }
    const back = found.map(({ id, x, y, rotation }) => ({ piece: id, x, y, rotation }));
    return changed(floorId, { type: 'move', floor: floorId, moves: back });
  },

  addFloor(state, { id, name, size }) {
    if (Object.hasOwn(state.floors, id)) return no('That floor already exists.');
    if (![size.w, size.h].every((side) => Number.isInteger(side) && side > 0)) return no('A floor needs a whole-number size.');
    state.floors[id] = createFloor(name, size);
    return { ok: true, inverse: null, event: ['floorAdded', { floor: id }] };
  },

  restore(state, { floor: floorId, pieces: saved }) {
    const floor = state.floors[floorId];
    if (!floor) return no('That floor does not exist.');
    const placed: Piece[] = [];
    for (const piece of saved) {
      const problem = floor.pieces[piece.id] ? 'That piece is already there.' : whyItDoesNotFit(floor, piece);
      if (problem) {
        for (const done of placed) lift(floor, done);
        return no(problem);
      }
      const copy = structuredClone(piece);
      putDown(floor, copy);
      placed.push(copy);
    }
    return changed(floorId, { type: 'pickUp', floor: floorId, pieces: saved.map((piece) => piece.id) });
  },
};

function no(reason: string): Outcome {
  return { ok: false, reason };
}

function changed(floor: string, inverse: Command): Outcome {
  return { ok: true, inverse, event: ['piecesChanged', { floor }] };
}

/** The pieces with these ids, or null if any is missing or listed twice. */
function findPieces(floor: Floor, ids: string[]): Piece[] | null {
  const found = [...new Set(ids)].flatMap((id) => floor.pieces[id] ?? []);
  return found.length === ids.length ? found : null;
}

/** Checks a command and carries it out. A refused command changes nothing. */
export function applyCommand(state: GameState, command: Command): Outcome {
  // TypeScript can't see that the handler and the command always match, so say it here once.
  const handler = handlers[command.type] as (state: GameState, command: Command) => Outcome;
  return handler(state, command);
}
