import { BEHAVIOUR_CHECKS, type BehaviourName } from './behaviours';
import { PIECE_DEFS, type PieceDef } from './pieces';

/** Lists everything wrong with the piece definitions, in plain words. */
export function findPieceProblems(defs: Record<string, PieceDef>): string[] {
  const problems: string[] = [];
  for (const [id, def] of Object.entries(defs)) {
    if (!def.footprint.every((side) => Number.isInteger(side) && side > 0)) {
      problems.push(`Piece "${id}": footprint must be whole numbers above 0.`);
    }
    if (!/^#[0-9a-f]{6}$/i.test(def.placeholderColor)) {
      problems.push(`Piece "${id}": placeholderColor must look like #aabbcc.`);
    }
    for (const [name, settings] of Object.entries(def.behaviours)) {
      if (!Object.hasOwn(BEHAVIOUR_CHECKS, name)) {
        problems.push(`Piece "${id}": there is no behaviour called "${name}".`);
        continue;
      }
      const check = BEHAVIOUR_CHECKS[name as BehaviourName];
      problems.push(...check(settings).map((problem) => `Piece "${id}": ${problem}.`));
    }
  }
  return problems;
}

/** Run once at startup, so a typo in the data gives a clear list instead of a crash later. */
export function assertDataIsValid(): void {
  const problems = findPieceProblems(PIECE_DEFS);
  if (problems.length > 0) throw new Error(`Problems in the game data:\n${problems.map((p) => `- ${p}`).join('\n')}`);
}
