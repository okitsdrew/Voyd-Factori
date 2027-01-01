import { defineConfig } from './registry';

export const viewConfig = defineConfig(
  'view',
  'Floor view',
  {
    tileSize: 32,
    maxZoom: 4,
    margin: 24,
    tileInset: 3,
    floorColor: '#1a1217',
    gridColor: '#4a3540',
    hoverColor: '#d4a95a',
    pulseColor: '#f0d49a',
  },
  {
    tileSize: { label: 'Tile size (px)', min: 8, max: 64, step: 1 },
    maxZoom: { label: 'Largest zoom', min: 1, max: 8, step: 1 },
    margin: { label: 'Empty border around the floor (px)', min: 0, max: 200, step: 4 },
    tileInset: { label: 'Gap around a piece (px)', min: 0, max: 12, step: 1 },
    floorColor: { label: 'Floor colour' },
    gridColor: { label: 'Grid line colour' },
    hoverColor: { label: 'Hovered tile colour' },
    pulseColor: { label: 'Pulse flash colour' },
  },
);
