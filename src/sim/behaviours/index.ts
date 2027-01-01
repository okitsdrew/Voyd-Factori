import { addCounts, type Counts } from '../../core/counts';
import type { BehaviourName, BehaviourSettings } from '../../data/behaviours';
import { pieces } from '../../data/pieces';
import type { Piece } from '../state';
import { belt } from './belt';
import { crafter } from './crafter';
import { generator } from './generator';
import { helper } from './helper';
import { ports } from './ports';
import { sink } from './sink';
import type { Behaviour } from './types';

/** Every behaviour a piece can list. Adding one: a file here, its settings in data/behaviours. */
// The memory type differs per behaviour, and the generic code below only passes it through.
const BEHAVIOURS: { [K in BehaviourName]: Behaviour<BehaviourSettings[K], any> } = { ports, generator, crafter, helper, sink, belt };

export interface ActiveBehaviour {
  name: BehaviourName;
  behaviour: Behaviour<unknown, unknown>;
  /** Read from the data each time, so dev menu changes apply at once. */
  readonly settings: unknown;
}

const cache = new Map<string, ActiveBehaviour[]>();

/** The behaviours a kind of piece has, with their settings, in the order the data lists them. */
export function behavioursOf(kind: string): ActiveBehaviour[] {
  let list = cache.get(kind);
  if (!list) {
    const { behaviours } = pieces.get(kind);
    list = (Object.keys(behaviours) as BehaviourName[]).map((name) => ({
      name,
      behaviour: BEHAVIOURS[name] as Behaviour<unknown, unknown>,
      get settings() {
        return behaviours[name];
      },
    }));
    cache.set(kind, list);
  }
  return list;
}

export function createMemory(kind: string): Record<string, unknown> {
  return Object.fromEntries(behavioursOf(kind).map(({ name, behaviour, settings }) => [name, behaviour.create(settings)]));
}

/** Every item inside these pieces. */
export function contentsOf(list: readonly Piece[]): Counts {
  const all: Counts = {};
  for (const piece of list) {
    for (const { name, behaviour } of behavioursOf(piece.kind)) addCounts(all, behaviour.contents?.(piece.memory[name]) ?? {});
  }
  return all;
}

/** A copy of a piece with its settings but nothing inside. */
export function emptiedCopy(piece: Piece): Piece {
  const copy = structuredClone(piece);
  for (const { name, behaviour } of behavioursOf(piece.kind)) {
    if (behaviour.emptied) copy.memory[name] = behaviour.emptied(copy.memory[name]);
  }
  return copy;
}
