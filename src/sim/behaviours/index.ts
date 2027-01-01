import type { BehaviourName, BehaviourSettings } from '../../data/behaviours';
import { pieces } from '../../data/pieces';
import { pulse } from './pulse';
import type { Behaviour } from './types';

/** Every behaviour a piece can list. Adding one: a file here, its settings in data/behaviours. */
// The memory type differs per behaviour, and the generic code below only passes it through.
const BEHAVIOURS: { [K in BehaviourName]: Behaviour<BehaviourSettings[K], any> } = { pulse };

export interface ActiveBehaviour {
  name: BehaviourName;
  behaviour: Behaviour<unknown, unknown>;
  settings: unknown;
}

const cache = new Map<string, ActiveBehaviour[]>();

/** The behaviours a kind of piece has, with their settings, in the order the data lists them. */
export function behavioursOf(kind: string): ActiveBehaviour[] {
  let list = cache.get(kind);
  if (!list) {
    list = Object.entries(pieces.get(kind).behaviours).map(([name, settings]) => ({
      name: name as BehaviourName,
      behaviour: BEHAVIOURS[name as BehaviourName] as Behaviour<unknown, unknown>,
      settings,
    }));
    cache.set(kind, list);
  }
  return list;
}

export function createMemory(kind: string): Record<string, unknown> {
  return Object.fromEntries(behavioursOf(kind).map(({ name, behaviour, settings }) => [name, behaviour.create(settings)]));
}
