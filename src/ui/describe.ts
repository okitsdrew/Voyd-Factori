import type { Counts } from '../core/counts';
import { countOf, items } from '../data/items';
import { pieces } from '../data/pieces';
import { recipes } from '../data/recipes';
import { contentsOf } from '../sim/behaviours';
import { helpedBy, helpersOf } from '../sim/behaviours/helper';
import { beltCapacity, helperClickRate, machineRate } from '../sim/calc';
import type { Simulation } from '../sim/Simulation';
import type { Floor, Piece } from '../sim/state';
import { statusOf } from '../sim/status';
import type { Status } from '../sim/behaviours/types';
import { rateText } from './dom';

export interface Description {
  name: string;
  status: Status;
  /** Live rate against the best it could do. */
  rate: string | null;
  holding: string | null;
  /** Only shown with Shift held. */
  details: string[];
}

/** Everything a tooltip says about a piece. The order is fixed by DESIGN.md §7. */
export function describe(sim: Simulation, floor: Floor, piece: Piece): Description {
  const def = pieces.get(piece.kind);
  const { generator, crafter, helper, sink } = def.behaviours;
  const live = (item: string) => sim.rates.perSecond(`${piece.id}:${item}`, sim.state.tick);
  const details = [def.description];
  let rate: string | null = null;

  if (piece.memory.belt) {
    rate = `Carrying ${rateText(sim.rates.perSecond(piece.id, sim.state.tick))} of at most ${rateText(beltCapacity())}`;
  } else if (generator) {
    const touching = helpersOf(floor, piece).length;
    const best = touching * helperClickRate() * generator.perClick;
    rate = `Making ${rateText(live(generator.item))}${touching > 0 ? `, Apprentices give up to ${rateText(best)}` : ''}`;
    details.push(`${touching} ${touching === 1 ? 'Apprentice touches' : 'Apprentices touch'} it. Each click makes ${generator.perClick}.`);
  } else if (crafter) {
    const lines = crafter.recipes.flatMap((id) => {
      const recipe = recipes.get(id);
      details.push(`${recipe.name}: ${listOf(recipe.in)} make ${listOf(recipe.out)} every ${recipe.seconds} s.`);
      return Object.keys(recipe.out).map((item) => `Making ${rateText(live(item))} of at most ${rateText(machineRate(recipe, item))}`);
    });
    rate = lines.join(', ');
  } else if (helper) {
    const gates = helpedBy(floor, piece).length;
    rate = `${rateText(helper.clicksPerSecond)} on each gate, ${rateText(helper.clicksPerSecond * gates)} in all`;
  } else if (sink) {
    const banked = items.all().flatMap(([item, { plural }]) => (live(item) > 0 ? [`${rateText(live(item))} ${plural}`] : []));
    rate = banked.length > 0 ? `Banking ${banked.join(', ')}` : 'Nothing is arriving';
  }
  const inside = contentsOf([piece]);
  return {
    name: def.name,
    status: statusOf(floor, piece),
    rate,
    holding: Object.keys(inside).length > 0 ? `Holding ${listOf(inside)}` : null,
    details,
  };
}

export function listOf(counts: Readonly<Counts>): string {
  return Object.entries(counts)
    .map(([item, count]) => countOf(item, count))
    .join(' and ');
}
