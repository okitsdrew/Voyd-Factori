import { defineConfig } from './registry';

export const saveConfig = defineConfig(
  'save',
  'Saving',
  { autosaveSeconds: 2 },
  { autosaveSeconds: { label: 'Seconds between autosaves', min: 1, max: 60, step: 1 } },
);
