import { defineConfig } from './registry';

/** Used when a floor is created. Changing these doesn't resize floors that already exist. */
export const floorConfig = defineConfig(
  'floors',
  'Floors',
  { mainWidth: 8, mainHeight: 8, cellarWidth: 5, cellarHeight: 5 },
  {
    mainWidth: { label: 'Main floor width (new games)', min: 1, max: 40, step: 1 },
    mainHeight: { label: 'Main floor height (new games)', min: 1, max: 40, step: 1 },
    cellarWidth: { label: 'Cellar width (new cellars)', min: 1, max: 40, step: 1 },
    cellarHeight: { label: 'Cellar height (new cellars)', min: 1, max: 40, step: 1 },
  },
);
