/**
 * The settings each behaviour takes in a piece definition. The code that runs a behaviour is in
 * `sim/behaviours/`; TypeScript makes sure every name here has one.
 */
export interface BehaviourSettings {
  /** Movable openings. Each number is the edge a port starts on: 0 up, 1 right, 2 down, 3 left on a 1×1 piece. */
  ports: { inputs: readonly number[]; outputs: readonly number[] };
  /** Makes an item each time it's worked, by a click or by a helper. Holds up to `buffer`. */
  generator: { item: string; perClick: number; buffer: number };
  /** Turns ingredients into products. Holds enough of each ingredient for `inputCrafts` crafts. */
  crafter: { recipes: readonly string[]; inputCrafts: number; outputBuffer: number };
  /** Works every generator that touches its sides. */
  helper: { clicksPerSecond: number };
  /** Banks what it's given, from any side. */
  sink: Record<string, never>;
  /** Carries items forward in single file. */
  belt: Record<string, never>;
}

export type BehaviourName = keyof BehaviourSettings;

const wholeAboveZero = (name: string, value: number) =>
  Number.isInteger(value) && value > 0 ? [] : [`${name} must be a whole number above 0`];

/** Finds bad settings, in plain words. Run on load for every piece. */
export const BEHAVIOUR_CHECKS: { [K in BehaviourName]: (settings: BehaviourSettings[K]) => string[] } = {
  ports: ({ inputs, outputs }) => {
    const edges = [...inputs, ...outputs];
    return new Set(edges).size === edges.length ? [] : ['ports can only have one port per edge'];
  },
  generator: ({ perClick, buffer }) => [...wholeAboveZero('generator.perClick', perClick), ...wholeAboveZero('generator.buffer', buffer)],
  crafter: ({ recipes, inputCrafts, outputBuffer }) => [
    ...(recipes.length > 0 ? [] : ['crafter.recipes must not be empty']),
    ...wholeAboveZero('crafter.inputCrafts', inputCrafts),
    ...wholeAboveZero('crafter.outputBuffer', outputBuffer),
  ],
  helper: ({ clicksPerSecond }) => (clicksPerSecond > 0 ? [] : ['helper.clicksPerSecond must be more than 0']),
  sink: () => [],
  belt: () => [],
};
