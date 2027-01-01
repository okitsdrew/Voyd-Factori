import { defineConfig } from './registry';

export const simConfig = defineConfig(
  'sim',
  'Simulation',
  { ticksPerSecond: 20, maxCatchUpMs: 250, undoSteps: 200, rateWindowSeconds: 10, sustainSlack: 3 },
  {
    ticksPerSecond: { label: 'Ticks per second', min: 1, max: 60, step: 1 },
    maxCatchUpMs: { label: 'Longest hiccup to catch up on (ms)', min: 50, max: 2000, step: 50 },
    undoSteps: { label: 'Undo steps remembered', min: 1, max: 1000, step: 1 },
    rateWindowSeconds: { label: 'Seconds that live rates average over', min: 1, max: 60, step: 1 },
    sustainSlack: { label: 'Items a "keep it up" quest lets you save up', min: 1, max: 20, step: 1 },
  },
);
