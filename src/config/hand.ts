import { defineConfig } from './registry';

export const handConfig = defineConfig(
  'hand',
  'Clicking',
  { maxClicksPerSecond: 5 },
  { maxClicksPerSecond: { label: 'Fastest you can click gates (per second)', min: 1, max: 50, step: 0.5 } },
);
