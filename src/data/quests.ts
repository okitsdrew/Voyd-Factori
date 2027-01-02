import { copperConfig } from '../config/copper';

export type Goal =
  /** Click gates by hand this many times, counted since the game began. */
  | { type: 'click'; count: number }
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
    id: 'babyClicks',
    title: 'Baby Clicks',
    text: 'Click the Copper Gate to produce nuggets!',
    goal: { type: 'click', count: 3 },
    unlocks: [],
  },
  {
    id: 'originStory',
    title: 'Origin Story',
    text: 'Build a belt (B) to deliver the nuggets to the Vault.',
    get goal(): Goal {
      return { type: 'deliver', item: 'nugget', count: Math.round(copperConfig.firstApprenticeNuggets) };
    },
    unlocks: ['apprentice'],
  },
  {
    id: 'hiredLabor',
    title: '“Hired” Labor',
    text: 'Place an Apprentice beside the gate for some sweet automation.',
    goal: { type: 'build', kind: 'apprentice', count: 1 },
    unlocks: ['forge'],
  },
  {
    id: 'kindleTheFlame',
    title: 'Kindle the Flame',
    text: 'Buy a Forge to turn those nuggets into ingots.',
    goal: { type: 'deliver', item: 'ingot', count: 5 },
    unlocks: ['copperGate', 'vault'],
  },
  {
    id: 'overtime',
    title: 'Overtime',
    text: 'Grow the factory and maintain constant production to impress the shareholders.',
    get goal(): Goal {
      return { type: 'sustain', item: 'ingot', perSecond: copperConfig.goalIngotsPerSecond, seconds: copperConfig.goalSeconds };
    },
    unlocks: [],
  },
];
