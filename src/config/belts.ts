import { defineConfig } from './registry';

export const beltConfig = defineConfig(
  'belts',
  'Belts',
  { tilesPerSecond: 2, slotsPerTile: 4, maxStack: 1 },
  {
    tilesPerSecond: { label: 'Speed (tiles per second)', min: 0.25, max: 5, step: 0.25 },
    slotsPerTile: { label: 'Slots per tile (new belts)', min: 1, max: 8, step: 1 },
    maxStack: { label: 'Largest stack in a slot', min: 1, max: 9, step: 1 },
  },
);
