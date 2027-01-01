import { addCounts, hasCounts, subtractCounts, type Counts } from '../core/counts';
import type { Rotation, Size } from '../core/grid';
import { countOf, items } from '../data/items';
import { pieces, priceOf } from '../data/pieces';
import type { EventBus } from '../core/events';
import { contentsOf, emptiedCopy } from './behaviours';
import { lift, putDown, whyItDoesNotFit } from './behaviours/footprint';
import { whyPortsAreWrong, type PortsMemory } from './behaviours/ports';
import type { SimEvents } from './events';
import { clickByHand } from './hand';
import { finishQuest } from './quests';
import { addPiece, createFloor, type Floor, type GameState, type Piece } from './state';

/** Everything the player can do. Mouse, keyboard and dev tools all just make these. */
export type Command =
  /** Uses one from stock if you have it, and buys one otherwise. */
  | { type: 'place'; floor: string; kind: string; x: number; y: number; rotation: Rotation }
  /** Pieces go to stock and what's inside them goes to the bank. */
  | { type: 'pickUp'; floor: string; pieces: string[] }
  /** Moves and turns any number of pieces at once: all of them, or none if one doesn't fit. */
  | { type: 'move'; floor: string; moves: PieceMove[] }
  | { type: 'setPorts'; floor: string; piece: string; ports: PortsMemory }
  /** Works a gate by hand. The hand has a top speed: see `hand.ts`. */
  | { type: 'click'; floor: string; piece: string }
  /** Several commands that count as one, for undo too. If one is refused, none happen. */
  | { type: 'group'; commands: Command[] }
  | { type: 'addFloor'; id: string; name: string; size: Size }
  /** Undo's way to reverse a pick-up: the same pieces come back out of stock, contents and all. */
  | { type: 'restore'; floor: string; pieces: Piece[] }
  /** Undo's way to reverse a purchase: the piece goes and the money comes back. */
  | { type: 'unbuy'; floor: string; piece: string; paid: Counts }
  /** Redo's way to repeat a purchase. */
  | { type: 'rebuy'; floor: string; piece: Piece; paid: Counts }
  | { type: 'cheat'; cheat: Cheat };

export type Cheat = { give: Counts } | 'unlockAll' | 'finishQuest';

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
      events: EventNote[];
    }
  | { ok: false; reason: string };

type Events = EventBus<SimEvents>;
type Handlers = {
  [T in Command['type']]: (state: GameState, command: Extract<Command, { type: T }>, events: Events) => Outcome;
};

const NO_FLOOR = 'That floor does not exist.';
const GONE = 'That piece is not there any more.';

const handlers: Handlers = {
  place(state, { floor: floorId, kind, x, y, rotation }) {
    const floor = state.floors[floorId];
    if (!floor) return no(NO_FLOOR);
    if (!pieces.has(kind)) return no(`There is no piece called "${kind}".`);
    const problem = whyItDoesNotFit(floor, { kind, x, y, rotation }) ?? whyNotGet(state, kind);
    if (problem) return no(problem);
    const paid = costToPlace(state, kind);
    if (paid) pay(state, kind, paid);
    else if (pieces.get(kind).price) subtractCounts(state.stock, { [kind]: 1 });
    const { id } = addPiece(state, floor, kind, x, y, rotation);
    return changed(floorId, paid ? { type: 'unbuy', floor: floorId, piece: id, paid } : { type: 'pickUp', floor: floorId, pieces: [id] });
  },

  pickUp(state, { floor: floorId, pieces: ids }) {
    const floor = state.floors[floorId];
    if (!floor) return no(NO_FLOOR);
    const found = findPieces(floor, ids);
    if (!found) return no(GONE);
    addCounts(state.bank, contentsOf(found));
    for (const piece of found) {
      lift(floor, piece);
      if (pieces.get(piece.kind).price) addCounts(state.stock, { [piece.kind]: 1 });
    }
    return changed(floorId, { type: 'restore', floor: floorId, pieces: structuredClone(found) });
  },

  move(state, { floor: floorId, moves }) {
    const floor = state.floors[floorId];
    if (!floor) return no(NO_FLOOR);
    const found = findPieces(floor, moves.map((move) => move.piece));
    if (!found) return no(GONE);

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

  setPorts(state, { floor: floorId, piece: id, ports }) {
    const floor = state.floors[floorId];
    if (!floor) return no(NO_FLOOR);
    const piece = floor.pieces[id];
    if (!piece) return no(GONE);
    const problem = whyPortsAreWrong(piece, ports);
    if (problem) return no(problem);
    const before = piece.memory.ports as PortsMemory;
    piece.memory.ports = structuredClone(ports);
    return changed(floorId, { type: 'setPorts', floor: floorId, piece: id, ports: before });
  },

  click(state, { floor: floorId, piece: id }, events) {
    const floor = state.floors[floorId];
    if (!floor) return no(NO_FLOOR);
    const piece = floor.pieces[id];
    if (!piece) return no(GONE);
    const { name, behaviours } = pieces.get(piece.kind);
    if (!behaviours.generator) return no(`Clicking a ${name} does nothing.`);
    if (!clickByHand(state, floorId, piece, events)) return no(`The ${name} is full. Give its ${items.get(behaviours.generator.item).plural} somewhere to go.`);
    return { ok: true, inverse: null, events: [] };
  },

  group(state, { commands }, events) {
    const { nextPieceNumber } = state;
    const inverses: Command[] = [];
    const notes: EventNote[] = [];
    for (const command of commands) {
      const outcome = applyCommand(state, command, events);
      if (!outcome.ok) {
        for (const inverse of inverses) applyCommand(state, inverse, events);
        state.nextPieceNumber = nextPieceNumber;
        return outcome;
      }
      if (outcome.inverse) inverses.unshift(outcome.inverse);
      notes.push(...outcome.events);
    }
    return { ok: true, inverse: inverses.length > 0 ? { type: 'group', commands: inverses } : null, events: notes };
  },

  addFloor(state, { id, name, size }) {
    if (Object.hasOwn(state.floors, id)) return no('That floor already exists.');
    if (![size.w, size.h].every((side) => Number.isInteger(side) && side > 0)) return no('A floor needs a whole-number size.');
    state.floors[id] = createFloor(name, size);
    return { ok: true, inverse: null, events: [['floorAdded', { floor: id }]] };
  },

  restore(state, { floor: floorId, pieces: saved }) {
    const floor = state.floors[floorId];
    if (!floor) return no(NO_FLOOR);
    const needed: Counts = {};
    for (const { kind } of saved) if (pieces.get(kind).price) addCounts(needed, { [kind]: 1 });
    if (!hasCounts(state.stock, needed)) return no('That piece is being used somewhere else now.');
    const problem = putBack(floor, withAffordableContents(state, saved));
    if (problem) return no(problem);
    subtractCounts(state.stock, needed);
    return changed(floorId, { type: 'pickUp', floor: floorId, pieces: saved.map(({ id }) => id) });
  },

  unbuy(state, { floor: floorId, piece: id, paid }) {
    const floor = state.floors[floorId];
    if (!floor) return no(NO_FLOOR);
    const piece = floor.pieces[id];
    if (!piece) return no(GONE);
    lift(floor, piece);
    addCounts(state.bank, contentsOf([piece]));
    addCounts(state.bank, paid);
    subtractCounts(state.bought, { [piece.kind]: 1 });
    return changed(floorId, { type: 'rebuy', floor: floorId, piece: structuredClone(piece), paid });
  },

  rebuy(state, { floor: floorId, piece, paid }) {
    const floor = state.floors[floorId];
    if (!floor) return no(NO_FLOOR);
    if (!hasCounts(state.bank, paid)) return no(shortBy(state, piece.kind, paid));
    const problem = whyItDoesNotFit(floor, piece);
    if (problem) return no(problem);
    pay(state, piece.kind, paid);
    putBack(floor, withAffordableContents(state, [piece]));
    return changed(floorId, { type: 'unbuy', floor: floorId, piece: piece.id, paid });
  },

  cheat(state, { cheat }, events) {
    if (cheat === 'unlockAll') state.unlocked = pieces.all().map(([id]) => id);
    else if (cheat === 'finishQuest') finishQuest(state, events);
    else addCounts(state.bank, cheat.give);
    return { ok: true, inverse: null, events: [['cheated', {}]] };
  },
};

/** What placing one more costs, or null if it's free or in stock. */
export function costToPlace(state: GameState, kind: string): Counts | null {
  const { price } = pieces.get(kind);
  if (!price || (state.stock[kind] ?? 0) > 0) return null;
  return priceOf(price, state.bought[kind] ?? 0);
}

/** Why you can't have another of these, or null if you can. */
export function whyNotGet(state: GameState, kind: string): string | null {
  // Something you own can always be put back, whatever the quests say.
  if ((state.stock[kind] ?? 0) > 0) return null;
  if (!state.unlocked.includes(kind)) return `You haven’t unlocked the ${pieces.get(kind).name} yet.`;
  const cost = costToPlace(state, kind);
  return !cost || hasCounts(state.bank, cost) ? null : shortBy(state, kind, cost);
}

function shortBy(state: GameState, kind: string, cost: Counts): string {
  const missing = Object.entries(cost)
    .filter(([item, count]) => (state.bank[item] ?? 0) < count)
    .map(([item, count]) => `${countOf(item, count)} (you have ${state.bank[item] ?? 0})`);
  return `Another ${pieces.get(kind).name} costs ${missing.join(' and ')}.`;
}

function pay(state: GameState, kind: string, cost: Counts): void {
  subtractCounts(state.bank, cost);
  addCounts(state.bought, { [kind]: 1 });
}


/**
 * Picking up banked what was inside, so putting it back takes that out of the bank again. If it has
 * been spent since, the piece comes back empty instead of making items from nothing.
 */
function withAffordableContents(state: GameState, saved: readonly Piece[]): { pieces: Piece[]; take: () => void } {
  const inside = contentsOf(saved);
  const full = hasCounts(state.bank, inside);
  return {
    pieces: saved.map((piece) => (full ? structuredClone(piece) : emptiedCopy(piece))),
    take: () => full && subtractCounts(state.bank, inside),
  };
}

/** Puts exact pieces down, all or none. Returns why not, or null if it worked. */
function putBack(floor: Floor, { pieces: list, take }: ReturnType<typeof withAffordableContents>): string | null {
  const placed: Piece[] = [];
  for (const piece of list) {
    const problem = floor.pieces[piece.id] ? 'That piece is already there.' : whyItDoesNotFit(floor, piece);
    if (problem) {
      for (const done of placed) lift(floor, done);
      return problem;
    }
    putDown(floor, piece);
    placed.push(piece);
  }
  take();
  return null;
}

function no(reason: string): Outcome {
  return { ok: false, reason };
}

function changed(floor: string, inverse: Command): Outcome {
  return { ok: true, inverse, events: [['piecesChanged', { floor }]] };
}

/** The pieces with these ids, or null if any is missing or listed twice. */
function findPieces(floor: Floor, ids: string[]): Piece[] | null {
  const found = [...new Set(ids)].flatMap((id) => floor.pieces[id] ?? []);
  return found.length === ids.length ? found : null;
}

/** Checks a command and carries it out. A refused command changes nothing. */
export function applyCommand(state: GameState, command: Command, events: Events): Outcome {
  // TypeScript can't see that the handler and the command always match, so say it here once.
  const handler = handlers[command.type] as (state: GameState, command: Command, events: Events) => Outcome;
  return handler(state, command, events);
}
