import { expect, test } from 'vitest';
import { Clock } from './clock';

test('frames of any length add up to the same ticks', () => {
  const clock = new Clock();
  let ticks = 0;
  for (let i = 0; i < 40; i++) ticks += clock.advance(25);
  expect(ticks).toBe(20);
});

test('speed, pause and the catch-up limit', () => {
  const clock = new Clock();
  clock.speed = 4;
  expect(clock.advance(100)).toBe(8);
  expect(clock.advance(60_000)).toBe(20); // 250 ms at 4× speed
  clock.paused = true;
  expect(clock.advance(100)).toBe(0);
});
