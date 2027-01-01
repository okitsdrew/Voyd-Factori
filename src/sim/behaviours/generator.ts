import { beltConfig } from '../../config/belts';
import { addCounts, isCounts, subtractCounts, type Counts } from '../../core/counts';
import type { EventBus } from '../../core/events';
import type { BehaviourSettings } from '../../data/behaviours';
import { items } from '../../data/items';
import { pieces } from '../../data/pieces';
import type { SimEvents } from '../events';
import type { Piece } from '../state';
import { isRecord, type Behaviour } from './types';

export interface GeneratorMemory {
  out: Counts;
}

export const generator: Behaviour<BehaviourSettings['generator'], GeneratorMemory> = {
  create: () => ({ out: {} }),
  isValid: (memory): memory is GeneratorMemory => isRecord(memory) && isCounts(memory.out, (id) => items.has(id)),
  status: (settings, { out }) =>
    isFull(settings, out)
      ? { kind: 'blocked', text: 'Blocked: full. Give its nuggets somewhere to go.' }
      : { kind: 'waiting', text: 'Ready: click it, or put an Apprentice beside it.' },
  offers: ({ out }, count) => heldStack(out, count),
  give: ({ out }, item, count) => subtractCounts(out, { [item]: count }),
  contents: ({ out }) => out,
  emptied: () => ({ out: {} }),
};

/** One click's worth of work. Returns false if the piece isn't a generator or has no room. */
export function work(piece: Piece, events: EventBus<SimEvents>): boolean {
  const settings = pieces.get(piece.kind).behaviours.generator;
  if (!settings) return false;
  const { out } = piece.memory.generator as GeneratorMemory;
  if (isFull(settings, out)) return false;
  const made = { [settings.item]: settings.perClick };
  addCounts(out, made);
  events.emit('produced', { piece: piece.id, items: made });
  return true;
}

function isFull({ item, buffer }: BehaviourSettings['generator'], out: Counts): boolean {
  // Always room for one full stack, or it could never fill one to send.
  return (out[item] ?? 0) >= Math.max(buffer, beltConfig.maxStack);
}

/** The first item there's at least this many of. */
export function heldStack(held: Counts, count: number): string | null {
  return Object.keys(held).find((item) => held[item]! >= count) ?? null;
}
