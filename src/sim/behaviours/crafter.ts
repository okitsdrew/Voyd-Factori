import { beltConfig } from '../../config/belts';
import { addCounts, hasCounts, isCounts, subtractCounts, type Counts } from '../../core/counts';
import type { BehaviourSettings } from '../../data/behaviours';
import { countOf, items } from '../../data/items';
import { recipes } from '../../data/recipes';
import { secondsToTicks } from '../time';
import { heldStack } from './generator';
import { isRecord, isWhole, type Behaviour } from './types';

type Settings = BehaviourSettings['crafter'];

export interface CrafterMemory {
  in: Counts;
  out: Counts;
  /** The craft in progress. What it used is remembered, so picking the piece up can give it back. */
  craft: { recipe: string; used: Counts; ticksLeft: number } | null;
}

export const crafter: Behaviour<Settings, CrafterMemory> = {
  create: () => ({ in: {}, out: {}, craft: null }),

  isValid: (memory): memory is CrafterMemory => {
    const known = (id: string) => items.has(id);
    if (!isRecord(memory) || !isCounts(memory.in, known) || !isCounts(memory.out, known)) return false;
    const { craft } = memory;
    if (craft === null) return true;
    return isRecord(craft) && typeof craft.recipe === 'string' && recipes.has(craft.recipe) && isCounts(craft.used, known) && isWhole(craft.ticksLeft);
  },

  tick({ piece, settings, memory, events }) {
    if (memory.craft) {
      memory.craft.ticksLeft -= 1;
      if (memory.craft.ticksLeft > 0) return;
      const made = { ...recipes.get(memory.craft.recipe).out };
      addCounts(memory.out, made);
      memory.craft = null;
      events.emit('produced', { piece: piece.id, items: made });
    }
    // Start the next one in the same tick, so back-to-back crafts lose no time.
    const next = settings.recipes.find((id) => hasCounts(memory.in, recipes.get(id).in) && hasRoomFor(settings, memory, id));
    if (!next) return;
    const { in: used, seconds } = recipes.get(next);
    subtractCounts(memory.in, used);
    memory.craft = { recipe: next, used: { ...used }, ticksLeft: secondsToTicks(seconds) };
  },

  status(settings, memory) {
    if (memory.craft) return { kind: 'working', text: `Working: ${recipes.get(memory.craft.recipe).name.toLowerCase()}.` };
    const full = settings.recipes.find((id) => !hasRoomFor(settings, memory, id));
    if (full) return { kind: 'blocked', text: 'Blocked: output full. Give what it makes somewhere to go.' };
    const missing = settings.recipes.map((id) =>
      Object.entries(recipes.get(id).in)
        .filter(([item, needed]) => (memory.in[item] ?? 0) < needed)
        .map(([item, needed]) => countOf(item, needed - (memory.in[item] ?? 0)))
        .join(' and '),
    );
    return { kind: 'waiting', text: `Waiting: needs ${missing.join(', or ')}.` };
  },

  whyNotTake(settings, memory, item, count) {
    const perCraft = Math.max(0, ...settings.recipes.map((id) => recipes.get(id).in[item] ?? 0));
    const { plural } = items.get(item);
    if (perCraft === 0) return { text: `can’t use ${plural}`, passes: false };
    const room = Math.max(perCraft * settings.inputCrafts, count) - (memory.in[item] ?? 0);
    return room >= count ? null : { text: `is full of ${plural}`, passes: true };
  },
  take: ({ memory }, item, count) => addCounts(memory.in, { [item]: count }),
  offers: ({ out }, count) => heldStack(out, count),
  give: ({ out }, item, count) => subtractCounts(out, { [item]: count }),

  contents(memory) {
    const all: Counts = {};
    addCounts(all, memory.in);
    addCounts(all, memory.out);
    if (memory.craft) addCounts(all, memory.craft.used);
    return all;
  },
  emptied: () => ({ in: {}, out: {}, craft: null }),
};

function hasRoomFor(settings: Settings, memory: CrafterMemory, recipe: string): boolean {
  return Object.entries(recipes.get(recipe).out).every(
    ([item, count]) => (memory.out[item] ?? 0) + count <= Math.max(settings.outputBuffer, beltConfig.maxStack, count),
  );
}
