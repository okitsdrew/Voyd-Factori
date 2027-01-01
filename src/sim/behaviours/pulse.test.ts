import { expect, test } from 'vitest';
import { simConfig } from '../../config/sim';
import { Simulation } from '../Simulation';

test('pulses once per second', () => {
  const sim = new Simulation();
  let pulses = 0;
  sim.events.on('pulse', () => pulses++);
  sim.execute({ type: 'place', floor: 'main', kind: 'testBlock', x: 0, y: 0, rotation: 0 });
  sim.run(simConfig.ticksPerSecond - 1);
  expect(pulses).toBe(0);
  sim.run(1);
  expect(pulses).toBe(1);
  sim.run(simConfig.ticksPerSecond * 59);
  expect(pulses).toBe(60);
});
