import { beltConfig } from '../../config/belts';
import { addCounts, type Counts } from '../../core/counts';
import type { Direction } from '../../core/grid';
import type { BehaviourSettings } from '../../data/behaviours';
import { items } from '../../data/items';
import { isRecord, type Behaviour } from './types';

export interface Stack {
  item: string;
  count: number;
  /** The side it came in from, counted from the way the belt points: 2 is straight from behind. */
  from: Direction;
  /** Whether it moved on the last step, so drawing can slide it. */
  moved: boolean;
}
export interface BeltMemory {
  /** From the way in to the way out. */
  slots: (Stack | null)[];
  /** The side that got in last, so the others go first next time. */
  lastSide: Direction;
}

/** Only the belt's contents live here. Moving them needs the neighbours too, which is `flow.ts`. */
export const belt: Behaviour<BehaviourSettings['belt'], BeltMemory> = {
  create: () => ({ slots: Array<Stack | null>(Math.round(beltConfig.slotsPerTile)).fill(null), lastSide: 0 }),
  isValid: (memory): memory is BeltMemory =>
    isRecord(memory) && isDirection(memory.lastSide) && Array.isArray(memory.slots) && memory.slots.length > 0 && memory.slots.every(isSlot),
  contents({ slots }) {
    const all: Counts = {};
    for (const stack of slots) if (stack) addCounts(all, { [stack.item]: stack.count });
    return all;
  },
  emptied: ({ slots, lastSide }) => ({ slots: slots.map(() => null), lastSide }),
};

function isSlot(slot: unknown): boolean {
  if (slot === null) return true;
  return (
    isRecord(slot) &&
    typeof slot.item === 'string' &&
    items.has(slot.item) &&
    Number.isSafeInteger(slot.count) &&
    (slot.count as number) > 0 &&
    isDirection(slot.from) &&
    typeof slot.moved === 'boolean'
  );
}

function isDirection(value: unknown): value is Direction {
  return value === 0 || value === 1 || value === 2 || value === 3;
}
