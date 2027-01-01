import type { Counts } from '../../core/counts';
import type { EventBus } from '../../core/events';
import type { SimEvents } from '../events';
import type { Floor, GameState, Piece } from '../state';

export interface BehaviourContext<Settings, Memory> {
  state: GameState;
  floor: Floor;
  piece: Piece;
  settings: Settings;
  /** This behaviour's saved data on this piece. Change it in place. */
  memory: Memory;
  events: EventBus<SimEvents>;
}

/** What a piece is up to, for its icon and tooltip. */
export interface Status {
  kind: 'working' | 'waiting' | 'blocked';
  text: string;
}

export interface Refusal {
  /** Finishes the sentence "The Forge …". */
  text: string;
  /** True if it only needs time, such as a full buffer. False means the player has to change something. */
  passes: boolean;
}

export interface Behaviour<Settings, Memory> {
  /** Starting data for a newly placed piece. Whole numbers and plain data only. */
  create(settings: Settings): Memory;
  /** Checks data from a save file. */
  isValid(memory: unknown): memory is Memory;
  /** Runs once per tick for every piece that has this behaviour. */
  tick?(context: BehaviourContext<Settings, Memory>): void;
  status?(settings: Settings, memory: Memory): Status;

  // Items coming in. `flow.ts` calls these.
  /** Why it can't take this right now, or null if it can. */
  whyNotTake?(settings: Settings, memory: Memory, item: string, count: number): Refusal | null;
  take?(context: BehaviourContext<Settings, Memory>, item: string, count: number): void;

  // Items going out.
  /** An item it holds at least this many of and wants to send, or null. */
  offers?(memory: Memory, count: number): string | null;
  give?(memory: Memory, item: string, count: number): void;

  // Picking the piece up sends its contents to the bank.
  contents?(memory: Memory): Counts;
  /** The same memory with nothing inside. Settings such as ports stay. */
  emptied?(memory: Memory): Memory;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isWhole(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}
