import { beforeEach, expect, test } from 'vitest';
import { defineConfig, exportTweaks, importTweaks, resetAllConfig, resetConfigValue, setConfigValue } from './registry';

const belts = defineConfig(
  'testBelts',
  'Test',
  { speed: 2, glow: true, color: '#aabbcc' },
  { speed: { label: 'Speed', min: 1, max: 10, step: 1 }, glow: { label: 'Glow' }, color: { label: 'Colour' } },
);
beforeEach(resetAllConfig);

test('changes apply live and can be reset', () => {
  expect(setConfigValue('testBelts', 'speed', 5)).toBeNull();
  expect(belts.speed).toBe(5);
  resetConfigValue('testBelts', 'speed');
  expect(belts.speed).toBe(2);
});

test('bad values are refused with a reason', () => {
  expect(setConfigValue('testBelts', 'speed', 11)).toContain('between 1 and 10');
  expect(setConfigValue('testBelts', 'speed', NaN)).toContain('between');
  expect(setConfigValue('testBelts', 'glow', 1)).toContain('boolean');
  expect(setConfigValue('testBelts', 'color', 'red')).toContain('colour');
  expect(setConfigValue('testBelts', 'nope', 1)).toContain('no setting');
  expect(belts).toEqual({ speed: 2, glow: true, color: '#aabbcc' });
});

test('exported tweaks hold only what changed, and import back', () => {
  setConfigValue('testBelts', 'glow', false);
  const tweaks = exportTweaks();
  expect(tweaks).toEqual({ testBelts: { glow: false } });
  resetAllConfig();
  expect(importTweaks({ ...tweaks, gone: { a: 1 } })).toEqual(['There is no config section "gone".']);
  expect(belts.glow).toBe(false);
});
