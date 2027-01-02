import { simConfig } from '../config/sim';
import type { EventBus } from '../core/events';
import { QUEST_DEFS, type Goal, type QuestDef } from '../data/quests';
import type { SimEvents } from './events';
import type { GameState } from './state';
import { secondsToTicks } from './time';

/** Only "keep it up" goals need to remember anything between ticks. */
export interface QuestMemory {
  /** How many quests are done. Also the position of the current one. */
  done: number;
  /** Deliveries already counted. */
  seen: number;
  /** Saved-up time in ticks: each delivery adds some, and every tick uses one. */
  cushion: number;
  /** Ticks in a row the pace has held. */
  held: number;
}

export function newQuestMemory(): QuestMemory {
  return { done: 0, seen: 0, cushion: 0, held: 0 };
}

export function currentQuest(state: GameState): QuestDef | null {
  return QUEST_DEFS[state.quest.done] ?? null;
}

/** Call once per tick, after everything else has moved. */
export function runQuests(state: GameState, events: EventBus<SimEvents>): void {
  const quest = currentQuest(state);
  if (!quest) return;
  if (quest.goal.type === 'sustain') keepPace(state, quest.goal);
  const { now, needed } = questProgress(state, quest.goal);
  if (now >= needed) finishQuest(state, events);
}

export function finishQuest(state: GameState, events: EventBus<SimEvents>): void {
  const quest = currentQuest(state);
  if (!quest) return;
  state.quest = { ...newQuestMemory(), done: state.quest.done + 1 };
  const next = currentQuest(state);
  if (next?.goal.type === 'sustain') state.quest.seen = state.delivered[next.goal.item] ?? 0;
  for (const kind of quest.unlocks) if (!state.unlocked.includes(kind)) state.unlocked.push(kind);
  events.emit('questDone', { quest: quest.id, unlocks: quest.unlocks });
}

/** How far along a goal is. `needed` is in the goal's own unit: items, pieces or seconds. */
export function questProgress(state: GameState, goal: Goal): { now: number; needed: number } {
  switch (goal.type) {
    case 'click':
      return { now: Math.min(goal.count, state.hand.clicks), needed: goal.count };
    case 'deliver':
      return { now: Math.min(goal.count, state.delivered[goal.item] ?? 0), needed: goal.count };
    case 'build': {
      const standing = Object.values(state.floors).flatMap((floor) => Object.values(floor.pieces));
      return { now: Math.min(goal.count, standing.filter(({ kind }) => kind === goal.kind).length), needed: goal.count };
    }
    case 'sustain':
      return { now: Math.min(goal.seconds, Math.floor(state.quest.held / simConfig.ticksPerSecond)), needed: goal.seconds };
  }
}

/**
 * Every delivery buys a little time and every tick spends some. Only a few deliveries' worth of
 * time can be saved up, so a burst that was stored on belts can't stand in for a steady factory.
 */
function keepPace(state: GameState, goal: Extract<Goal, { type: 'sustain' }>): void {
  const { quest } = state;
  const delivered = state.delivered[goal.item] ?? 0;
  const perItem = secondsToTicks(1 / goal.perSecond);
  quest.cushion = Math.min(quest.cushion + (delivered - quest.seen) * perItem, perItem * simConfig.sustainSlack);
  quest.seen = delivered;
  if (quest.cushion > 0) {
    quest.cushion -= 1;
    quest.held += 1;
  } else {
    quest.held = 0;
  }
}
