import { edgeCount } from '../core/grid';
import { BEHAVIOUR_CHECKS, type BehaviourName } from './behaviours';
import { ITEM_DEFS, type ItemDef } from './items';
import { LAYOUTS, type Layout } from './layouts';
import { PIECE_DEFS, type PieceDef } from './pieces';
import { QUEST_DEFS, STARTING_PIECES, type QuestDef } from './quests';
import { RECIPE_DEFS, type RecipeDef } from './recipes';

export interface GameData {
  items: Record<string, ItemDef>;
  recipes: Record<string, RecipeDef>;
  pieces: Record<string, PieceDef>;
  quests: readonly QuestDef[];
  startingPieces: readonly string[];
  layouts: Record<string, Layout>;
}

export const GAME_DATA: GameData = {
  items: ITEM_DEFS,
  recipes: RECIPE_DEFS,
  pieces: PIECE_DEFS,
  quests: QUEST_DEFS,
  startingPieces: STARTING_PIECES,
  layouts: LAYOUTS,
};

const COLOUR = /^#[0-9a-f]{6}$/i;

/** Lists everything wrong with the game data, in plain words. */
export function findDataProblems({ items, recipes, pieces, quests, startingPieces, layouts }: GameData): string[] {
  const problems: string[] = [];
  const need = (group: object, what: string, id: string, where: string) => {
    if (!Object.hasOwn(group, id)) problems.push(`${where}: there is no ${what} called "${id}".`);
  };
  const needCounts = (counts: Readonly<Record<string, number>>, where: string) => {
    for (const [id, count] of Object.entries(counts)) {
      need(items, 'item', id, where);
      if (!(count > 0)) problems.push(`${where}: the amount of ${id} must be above 0.`);
    }
  };

  for (const [id, { color }] of Object.entries(items)) {
    if (!COLOUR.test(color)) problems.push(`Item "${id}": color must look like #aabbcc.`);
  }
  for (const [id, recipe] of Object.entries(recipes)) {
    needCounts(recipe.in, `Recipe "${id}"`);
    needCounts(recipe.out, `Recipe "${id}"`);
    if (!(recipe.seconds > 0)) problems.push(`Recipe "${id}": seconds must be above 0.`);
  }

  for (const [id, def] of Object.entries(pieces)) {
    const where = `Piece "${id}"`;
    const [w, h] = def.footprint;
    if (!def.footprint.every((side) => Number.isInteger(side) && side > 0)) {
      problems.push(`${where}: footprint must be whole numbers above 0.`);
    }
    if (!COLOUR.test(def.placeholderColor)) problems.push(`${where}: placeholderColor must look like #aabbcc.`);
    if (def.price) {
      needCounts(def.price.base, where);
      needCounts(def.price.first ?? {}, where);
      if (!(def.price.growth >= 1)) problems.push(`${where}: price.growth must be at least 1.`);
    }
    for (const [name, settings] of Object.entries(def.behaviours)) {
      if (!Object.hasOwn(BEHAVIOUR_CHECKS, name)) {
        problems.push(`${where}: there is no behaviour called "${name}".`);
        continue;
      }
      const check = BEHAVIOUR_CHECKS[name as BehaviourName] as (settings: unknown) => string[];
      problems.push(...check(settings).map((problem) => `${where}: ${problem}.`));
    }
    const { ports, generator, crafter, belt } = def.behaviours;
    if (belt && (w !== 1 || h !== 1)) problems.push(`${where}: a belt must be 1×1.`);
    if (ports && [...ports.inputs, ...ports.outputs].some((edge) => !Number.isInteger(edge) || edge < 0 || edge >= edgeCount({ w, h }))) {
      problems.push(`${where}: a port is on an edge that doesn't exist.`);
    }
    if (generator) need(items, 'item', generator.item, where);
    for (const recipe of crafter?.recipes ?? []) need(recipes, 'recipe', recipe, where);
  }

  for (const { id, goal, unlocks } of quests) {
    const where = `Quest "${id}"`;
    if (goal.type === 'build') need(pieces, 'piece', goal.kind, where);
    else if (goal.type !== 'click') need(items, 'item', goal.item, where);
    for (const kind of unlocks) need(pieces, 'piece', kind, where);
  }
  if (new Set(quests.map(({ id }) => id)).size !== quests.length) problems.push('Two quests have the same id.');
  for (const kind of startingPieces) need(pieces, 'piece', kind, 'Starting pieces');
  for (const [id, layout] of Object.entries(layouts)) {
    for (const { kind } of layout.pieces) need(pieces, 'piece', kind, `Layout "${id}"`);
  }
  return problems;
}

/** Run once at startup, so a typo in the data gives a clear list instead of a crash later. */
export function assertDataIsValid(): void {
  const problems = findDataProblems(GAME_DATA);
  if (problems.length > 0) throw new Error(`Problems in the game data:\n${problems.map((p) => `- ${p}`).join('\n')}`);
}
