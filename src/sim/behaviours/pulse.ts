import type { BehaviourSettings } from '../../data/behaviours';
import { secondsToTicks } from '../time';
import type { Behaviour } from './types';

export interface PulseMemory {
  ticksSincePulse: number;
}

export const pulse: Behaviour<BehaviourSettings['pulse'], PulseMemory> = {
  create: () => ({ ticksSincePulse: 0 }),
  isValid: (memory): memory is PulseMemory =>
    typeof memory === 'object' && memory !== null && 'ticksSincePulse' in memory && Number.isInteger(memory.ticksSincePulse),
  tick({ floorId, piece, settings, memory, events }) {
    memory.ticksSincePulse += 1;
    if (memory.ticksSincePulse < secondsToTicks(settings.everySeconds)) return;
    memory.ticksSincePulse = 0;
    events.emit('pulse', { floor: floorId, piece: piece.id });
  },
};
