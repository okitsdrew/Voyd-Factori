import { simConfig } from '../config/sim';

/** Game data is written in seconds; the sim counts whole ticks. Never less than one tick. */
export function secondsToTicks(seconds: number): number {
  return Math.max(1, Math.round(seconds * simConfig.ticksPerSecond));
}
