/**
 * The settings each behaviour takes in a piece definition. The code that runs a behaviour is in
 * `sim/behaviours/`; TypeScript makes sure every name here has one.
 */
export interface BehaviourSettings {
  /** Ticks steadily and announces it. A stand-in that proves the sim runs; M1's real machines replace it. */
  pulse: { everySeconds: number };
}

export type BehaviourName = keyof BehaviourSettings;

/** Finds bad settings, in plain words. Run on load for every piece. */
export const BEHAVIOUR_CHECKS: { [K in BehaviourName]: (settings: BehaviourSettings[K]) => string[] } = {
  pulse: ({ everySeconds }) => (everySeconds > 0 ? [] : ['pulse.everySeconds must be more than 0']),
};
