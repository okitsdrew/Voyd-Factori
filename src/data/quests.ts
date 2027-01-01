import { copperConfig } from '../config/copper';

export type Goal =
  /** Deliver this many to a sink, counting everything delivered since the game began. */
  | { type: 'deliver'; item: string; count: number }
  /** Have this many standing on your floors. */
  | { type: 'build'; kind: string; count: number }
  /** Keep deliveries up at this pace for this long. */
  | { type: 'sustain'; item: string; perSecond: number; seconds: number };

export interface QuestDef {
  id: string;
  title: string;
  text: string;
  goal: Goal;
  /** Pieces that become available when it's done. */
  unlocks: readonly string[];
}

/** What a new game can build before any quest is done. */
export const STARTING_PIECES: readonly string[] = ['belt'];

/** Done one at a time, in order. */
export const QUEST_DEFS: readonly QuestDef[] = [
  {
    id: 'catchARide',
    title: 'Catch a ride',
    text: 'Nothing counts until it’s in the Vault. Press B, drag a belt from the Copper Gate to the Vault, then click the gate.',
    goal: { type: 'deliver', item: 'nugget', count: 3 },
    unlocks: [],
  },
  {
    id: 'babyClicks',
    title: 'Baby clicks',
    text: 'Keep clicking. You need enough nuggets to pay someone else to do it.',
    get goal(): Goal {
      return { type: 'deliver', item: 'nugget', count: Math.round(copperConfig.firstApprenticeNuggets) };
    },
    unlocks: ['apprentice'],
  },
  {
    id: 'scratchMyBack',
    title: 'Scratch my back',
    text: 'Place an Apprentice right beside the gate. It clicks every gate that touches its sides.',
    goal: { type: 'build', kind: 'apprentice', count: 1 },
    unlocks: ['forge'],
  },
  {
    id: 'kindleTheFlame',
    title: 'Kindle the flame',
    text: 'Save up for a Forge and drop it onto the belt line: nuggets in one side, ingots out the other. From here on, ingots pay for everything.',
    goal: { type: 'deliver', item: 'ingot', count: 5 },
    unlocks: ['copperGate', 'vault'],
  },
  {
    id: 'steadyHands',
    title: 'Steady hands',
    text: 'Grow the factory until ingots keep flowing into the Vault. Every side where an Apprentice touches a gate adds to the flow, so pack them tight.',
    get goal(): Goal {
      return { type: 'sustain', item: 'ingot', perSecond: copperConfig.goalIngotsPerSecond, seconds: copperConfig.goalSeconds };
    },
    unlocks: [],
  },
];
