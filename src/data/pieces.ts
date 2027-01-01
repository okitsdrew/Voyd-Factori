import { copperConfig } from '../config/copper';
import type { Counts } from '../core/counts';
import type { Rotation } from '../core/grid';
import type { BehaviourSettings } from './behaviours';
import { Registry } from './registry';

export interface PieceDef {
  name: string;
  description: string;
  /** Width and height in tiles, before rotation. */
  footprint: readonly [w: number, h: number];
  /** Flat colour drawn until the piece has real art. */
  placeholderColor: string;
  /** Which way it faces when you first pick it in the Workshop. */
  startRotation?: Rotation;
  /** Left out means free and unlimited. */
  price?: Price;
  behaviours: Partial<BehaviourSettings>;
}

export interface Price {
  /** A special price for the very first copy you buy. */
  first?: Readonly<Counts>;
  base: Readonly<Counts>;
  /** Each copy costs this many times the last. */
  growth: number;
}

const whole = Math.round;

/** In the order the Workshop lists them, which is also keys 1 to 9. The `get`s keep dev menu changes live. */
export const PIECE_DEFS: Record<string, PieceDef> = {
  belt: {
    name: 'Belt',
    description: 'Carries items. Free! Drag to draw a line of them.',
    footprint: [1, 1],
    placeholderColor: '#35262e',
    startRotation: 1,
    behaviours: { belt: {} },
  },
  apprentice: {
    name: 'Apprentice',
    description: 'Clicks every gate touching its sides for you. Grows extra arms if necessary.',
    footprint: [1, 1],
    placeholderColor: '#8f6fc4',
    get price() {
      const c = copperConfig;
      return { first: { nugget: whole(c.firstApprenticeNuggets) }, base: { ingot: c.apprenticeIngots }, growth: c.priceGrowth };
    },
    behaviours: {
      get helper() {
        return { clicksPerSecond: copperConfig.apprenticeClicksPerSecond };
      },
    },
  },
  forge: {
    name: 'Forge',
    description: 'Smelts nuggets into ingots and sends them out the other side.',
    footprint: [1, 1],
    placeholderColor: '#7d5a50',
    get price() {
      const c = copperConfig;
      return { first: { nugget: whole(c.firstForgeNuggets) }, base: { ingot: c.forgeIngots }, growth: c.priceGrowth };
    },
    behaviours: {
      ports: { inputs: [3], outputs: [1] },
      get crafter() {
        const c = copperConfig;
        return { recipes: ['smeltCopper'], inputCrafts: whole(c.forgeInputCrafts), outputBuffer: whole(c.forgeOutputBuffer) };
      },
    },
  },
  copperGate: {
    name: 'Copper Gate',
    description: 'Mines copper nuggets. Click it, or put an Apprentice beside it.',
    footprint: [1, 1],
    placeholderColor: '#6a6570',
    get price() {
      return { base: { ingot: copperConfig.gateIngots }, growth: copperConfig.priceGrowth };
    },
    behaviours: {
      ports: { inputs: [], outputs: [1] },
      get generator() {
        const c = copperConfig;
        return { item: 'nugget', perClick: whole(c.nuggetsPerClick), buffer: whole(c.gateBuffer) };
      },
    },
  },
  vault: {
    name: 'Vault',
    description: 'Banks whatever it’s given, from any side. Only banked items can be spent.',
    footprint: [1, 1],
    placeholderColor: '#a8833f',
    get price() {
      return { base: { ingot: copperConfig.vaultIngots }, growth: copperConfig.priceGrowth };
    },
    behaviours: { sink: {} },
  },
};

export const pieces = new Registry('piece', PIECE_DEFS);

/** What the next copy costs when you've already bought this many. */
export function priceOf({ first, base, growth }: Price, alreadyBought: number): Counts {
  if (first && alreadyBought === 0) return { ...first };
  const step = first ? alreadyBought - 1 : alreadyBought;
  return Object.fromEntries(Object.entries(base).map(([item, count]) => [item, whole(count * growth ** step)]));
}
