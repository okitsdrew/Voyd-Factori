import { beltConfig } from '../config/belts';
import { pieces } from '../data/pieces';
import { recipes, type RecipeDef } from '../data/recipes';
import { beltStepsPerSecond } from './flow';

/** One step of a production plan, with the steps that feed it. */
export interface PlanStep {
  item: string;
  /** Items per second needed. */
  rate: number;
  /** The kind of piece that makes it. */
  maker: string;
  /** For machines: how many are needed, before rounding up. 1.6 means two, the second one partly idle. */
  machines?: number;
  /** For gates: the clicks per second needed, and how many helper-to-gate touches that is. */
  clicks?: { perSecond: number; touches: number };
  /** Belts needed to carry this step's output, before rounding up. */
  belts: number;
  inputs: PlanStep[];
}

/** The most items one belt can carry per second. */
export function beltCapacity(): number {
  return beltStepsPerSecond() * Math.round(beltConfig.maxStack);
}

/** How many of an item one machine makes per second. */
export function machineRate(recipe: RecipeDef, item: string): number {
  return (recipe.out[item] ?? 0) / recipe.seconds;
}

/** How many clicks per second one helper gives every gate it touches. */
export function helperClickRate(): number {
  return pieces.all().find(([, def]) => def.behaviours.helper)?.[1].behaviours.helper?.clicksPerSecond ?? 0;
}

/** Works backwards from "this many per second" to everything needed. Reads only the data, never the running game. */
export function planFor(item: string, rate: number): PlanStep {
  const belts = rate / beltCapacity();
  for (const [maker, { behaviours }] of pieces.all()) {
    if (behaviours.generator?.item === item) {
      const perSecond = rate / behaviours.generator.perClick;
      const touches = perSecond / helperClickRate();
      return { item, rate, maker, clicks: { perSecond, touches }, belts, inputs: [] };
    }
    const recipeId = behaviours.crafter?.recipes.find((id) => recipes.get(id).out[item]);
    if (!recipeId) continue;
    const recipe = recipes.get(recipeId);
    const machines = rate / machineRate(recipe, item);
    const crafts = rate / recipe.out[item]!;
    const inputs = Object.entries(recipe.in).map(([ingredient, count]) => planFor(ingredient, crafts * count));
    return { item, rate, maker, machines, belts, inputs };
  }
  throw new Error(`Nothing makes "${item}".`);
}

/** Rounds up, but forgives the tiny errors decimals make, so 2.0000000001 is still 2. */
export function wholeAbove(value: number): number {
  return Math.ceil(value - 1e-9);
}
