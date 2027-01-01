import { addCounts } from '../../core/counts';
import type { BehaviourSettings } from '../../data/behaviours';
import { isRecord, type Behaviour } from './types';

/** Everything it takes goes straight to the bank, so it has nothing of its own to remember. */
export const sink: Behaviour<BehaviourSettings['sink'], Record<string, never>> = {
  create: () => ({}),
  isValid: (memory): memory is Record<string, never> => isRecord(memory),
  status: () => ({ kind: 'working', text: 'Open: takes anything, from any side.' }),
  whyNotTake: () => null,
  take({ state, piece, events }, item, count) {
    addCounts(state.bank, { [item]: count });
    addCounts(state.delivered, { [item]: count });
    events.emit('banked', { piece: piece.id, item, count });
  },
};
