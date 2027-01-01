import { copperConfig } from '../config/copper';
import type { Counts } from '../core/counts';
import { Registry } from './registry';

export interface RecipeDef {
  name: string;
  in: Readonly<Counts>;
  out: Readonly<Counts>;
  seconds: number;
}

/** The `get`s read the config each time, so dev menu changes apply at once. */
export const RECIPE_DEFS: Record<string, RecipeDef> = {
  smeltCopper: {
    name: 'Smelt copper',
    get in() {
      return { nugget: Math.round(copperConfig.nuggetsPerIngot) };
    },
    out: { ingot: 1 },
    get seconds() {
      return copperConfig.smeltSeconds;
    },
  },
};

export const recipes = new Registry('recipe', RECIPE_DEFS);
