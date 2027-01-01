import type { EventBus } from '../../core/events';
import type { SimEvents } from '../events';
import type { Piece } from '../state';

export interface BehaviourContext<Settings, Memory> {
  floorId: string;
  piece: Piece;
  settings: Settings;
  /** This behaviour's saved data on this piece. Change it in place. */
  memory: Memory;
  events: EventBus<SimEvents>;
}

export interface Behaviour<Settings, Memory> {
  /** Starting data for a newly placed piece. Whole numbers and plain data only. */
  create(settings: Settings): Memory;
  /** Checks data from a save file. */
  isValid(memory: unknown): memory is Memory;
  /** Runs once per tick for every piece that has this behaviour. */
  tick?(context: BehaviourContext<Settings, Memory>): void;
}
