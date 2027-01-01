import { beltConfig } from '../config/belts';
import { simConfig } from '../config/sim';
import type { EventBus } from '../core/events';
import { stepFrom, turned, type Direction, type Point } from '../core/grid';
import { pieces } from '../data/pieces';
import { behavioursOf } from './behaviours';
import type { BeltMemory } from './behaviours/belt';
import { pieceAt } from './behaviours/footprint';
import { edgeFacing, portPlace, type PortsMemory } from './behaviours/ports';
import type { Refusal, Status } from './behaviours/types';
import type { SimEvents } from './events';
import type { Floor, GameState, Piece } from './state';

// How items get from piece to piece. Everything moves on shared "belt steps": on each step, every
// stack moves one slot, and every machine hands on at most one stack per output.

/** How many slots an item travels per second. Also the most stacks a belt can carry per second. */
export function beltStepsPerSecond(): number {
  return beltConfig.tilesPerSecond * Math.round(beltConfig.slotsPerTile);
}

/** How far the belts are at a moment in time, in steps. The part after the dot is how far into the next one. */
export function beltProgress(tick: number): number {
  return (tick * beltStepsPerSecond()) / simConfig.ticksPerSecond;
}

/**
 * How far a stack that just moved has slid into its slot, between ticks, for drawing. Steps only
 * happen on whole ticks, so this can run a little past 1 before the next step carries on from there.
 */
export function slideProgress(tick: number, betweenTicks: number): number {
  return beltProgress(tick + betweenTicks) - Math.floor(beltProgress(tick));
}

/**
 * Where each stack on a belt is drawn, from 0 at the way in to 1 at the way out. A stack with a
 * stopped one right ahead never slides past its slot.
 */
export function cargoPositions({ slots }: BeltMemory, slide: number): (number | null)[] {
  return slots.map((stack, i) => {
    if (!stack) return null;
    const ahead = slots[i + 1];
    const slid = ahead && !ahead.moved ? Math.min(slide, 1) : slide;
    return (i + 0.5 - (stack.moved ? 1 - slid : 0)) / slots.length;
  });
}

/** Moves every floor's items along. Call once per tick, after the tick is counted. */
export function runFlow(state: GameState, events: EventBus<SimEvents>): void {
  // Counted from the clock instead of stored, so it can't drift and there's nothing to save.
  const steps = Math.floor(beltProgress(state.tick)) - Math.floor(beltProgress(state.tick - 1));
  for (let i = 0; i < steps; i++) for (const floor of Object.values(state.floors)) flowStep(state, floor, events);
}

function flowStep(state: GameState, floor: Floor, events: EventBus<SimEvents>): void {
  for (const piece of Object.values(floor.pieces)) {
    for (const out of openOutputs(piece)) {
      const target = targetOf(floor, out);
      if (!target || target.memory.belt) continue; // Belts pull for themselves below.
      const stack = offerOf(piece);
      if (stack && whyNotGive(target, out, stack.item, stack.count) === null) {
        takeFrom(piece, stack, events);
        giveTo(state, floor, target, stack, events);
      }
    }
  }
  for (const piece of beltsFromTheEnd(floor)) moveBelt(floor, piece, events);
}

interface Offer {
  item: string;
  count: number;
}

export interface Output {
  /** The tile it leads to. */
  to: Point;
  direction: Direction;
}

/** Every way out of a piece that's switched on: a belt's front, or a machine's output ports. */
export function openOutputs(piece: Piece): Output[] {
  if (piece.memory.belt) return [{ to: stepFrom(piece, piece.rotation), direction: piece.rotation }];
  return ((piece.memory.ports as PortsMemory | undefined)?.out ?? []).flatMap(({ edge, on }) => {
    if (!on) return [];
    const { tile, direction } = portPlace(piece, edge);
    return [{ to: stepFrom(tile, direction), direction }];
  });
}

/** The piece an output leads into, or null if it leads nowhere. A belt can't be entered from its front. */
export function targetOf(floor: Floor, { to, direction }: Output): Piece | null {
  const target = pieceAt(floor, to.x, to.y);
  if (!target) return null;
  if (target.memory.belt) return target.rotation === turned(direction, 2) ? null : target;
  return canReceive(target, to, direction) ? target : null;
}

/** Whether a piece has a way in on this tile for something moving in this direction. */
function canReceive(target: Piece, tile: Point, direction: Direction): boolean {
  if (!behavioursOf(target.kind).some(({ behaviour }) => behaviour.take)) return false;
  const ports = target.memory.ports as PortsMemory | undefined;
  if (!ports) return true;
  const edge = edgeFacing(target, tile, turned(direction, 2));
  return ports.in.some((port) => port.on && port.edge === edge);
}

/** Why a piece won't take this stack, or null if it will. */
function whyNotGive(target: Piece, out: Output, item: string, count: number): Refusal | null {
  if (!canReceive(target, out.to, out.direction)) return { text: 'has no input on this side', passes: false };
  const reasons = behavioursOf(target.kind).flatMap(({ name, behaviour, settings }) =>
    behaviour.whyNotTake ? [behaviour.whyNotTake(settings, target.memory[name], item, count)] : [],
  );
  return reasons.includes(null) ? null : (reasons[0] ?? { text: 'takes nothing', passes: false });
}

function giveTo(state: GameState, floor: Floor, target: Piece, { item, count }: Offer, events: EventBus<SimEvents>): void {
  for (const { name, behaviour, settings } of behavioursOf(target.kind)) {
    const memory = target.memory[name];
    if (!behaviour.take || behaviour.whyNotTake?.(settings, memory, item, count) !== null) continue;
    behaviour.take({ state, floor, piece: target, settings, memory, events }, item, count);
    return;
  }
}

/** The stack a piece would send out next. Machines fill a whole stack before letting go of it. */
function offerOf(piece: Piece): Offer | null {
  const belt = piece.memory.belt as BeltMemory | undefined;
  if (belt) return belt.slots.at(-1) ?? null;
  const count = Math.round(beltConfig.maxStack);
  for (const { name, behaviour } of behavioursOf(piece.kind)) {
    const item = behaviour.offers?.(piece.memory[name], count);
    if (item) return { item, count };
  }
  return null;
}

function takeFrom(piece: Piece, { item, count }: Offer, events: EventBus<SimEvents>): void {
  const belt = piece.memory.belt as BeltMemory | undefined;
  if (belt) {
    belt.slots[belt.slots.length - 1] = null;
    events.emit('beltMoved', { piece: piece.id, item, count });
    return;
  }
  for (const { name, behaviour } of behavioursOf(piece.kind)) {
    const memory = piece.memory[name];
    if (behaviour.offers?.(memory, count) !== item) continue;
    behaviour.give?.(memory, item, count);
    return;
  }
}

/** Shifts a belt's stacks one slot forward where there's room, then lets one new stack in. */
function moveBelt(floor: Floor, piece: Piece, events: EventBus<SimEvents>): void {
  const belt = piece.memory.belt as BeltMemory;
  const { slots } = belt;
  for (let i = slots.length - 1; i >= 0; i--) {
    const stack = slots[i];
    if (!stack) continue;
    stack.moved = i + 1 < slots.length && !slots[i + 1];
    if (stack.moved) [slots[i + 1], slots[i]] = [stack, null];
  }
  if (slots[0]) return;
  for (let i = 1; i <= 4; i++) {
    const side = turned(belt.lastSide, i);
    const feeder = side === 0 ? null : feederOn(floor, piece, side);
    const stack = feeder && offerOf(feeder);
    if (!feeder || !stack) continue;
    takeFrom(feeder, stack, events);
    slots[0] = { item: stack.item, count: stack.count, from: side, moved: true };
    belt.lastSide = side;
    return;
  }
}

/** The piece whose output leads into this side of a belt. Sides count from the way the belt points. */
export function feederOn(floor: Floor, belt: Piece, side: Direction): Piece | null {
  const towards = turned(belt.rotation, side);
  const { x, y } = stepFrom(belt, towards);
  const feeder = pieceAt(floor, x, y);
  const leadsHere = (out: Output) => out.to.x === belt.x && out.to.y === belt.y && out.direction === turned(towards, 2);
  return feeder && openOutputs(feeder).some(leadsHere) ? feeder : null;
}

/** Belts ordered so each one comes after the belt it leads into. That way a full line moves as one. */
function beltsFromTheEnd(floor: Floor): Piece[] {
  const ordered = new Set<Piece>();
  for (const start of Object.values(floor.pieces)) {
    const chain: Piece[] = [];
    let piece: Piece | null = start;
    while (piece?.memory.belt && !ordered.has(piece) && !chain.includes(piece)) {
      chain.push(piece);
      piece = targetOf(floor, openOutputs(piece)[0]!);
    }
    for (const belt of chain.reverse()) ordered.add(belt);
  }
  return [...ordered];
}

const MOVING: Status = { kind: 'working', text: 'Moving.' };

/** What a belt is doing, and if its front item is stuck, why. */
export function beltStatus(floor: Floor, piece: Piece): Status {
  const stuck = (text: string): Status => ({ kind: 'blocked', text });
  const waiting = (text: string): Status => ({ kind: 'waiting', text });
  const { slots } = piece.memory.belt as BeltMemory;
  if (!slots.some(Boolean)) return waiting('Empty.');
  const front = slots.at(-1);
  if (!front || front.moved) return MOVING;
  const out = openOutputs(piece)[0]!;
  const ahead = pieceAt(floor, out.to.x, out.to.y);
  if (!ahead) return stuck('Stopped: this belt points at nothing.');
  const { name } = pieces.get(ahead.kind);
  if (ahead.memory.belt) {
    return targetOf(floor, out) ? waiting('Waiting: the belt ahead is full.') : stuck('Stopped: the belt ahead points the other way.');
  }
  const reason = whyNotGive(ahead, out, front.item, front.count);
  if (!reason) return MOVING;
  return reason.passes ? waiting(`Waiting: the ${name} ${reason.text}.`) : stuck(`Jammed: the ${name} ${reason.text}.`);
}
