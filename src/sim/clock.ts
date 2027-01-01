import { simConfig } from '../config/sim';

/** Turns real time into whole sim ticks, so the game runs the same on slow and fast screens. */
export class Clock {
  paused = false;
  speed = 1;
  private leftoverTicks = 0;

  /** How many ticks to run for this frame. */
  advance(realMs: number): number {
    if (this.paused) return 0;
    // After a long freeze (a sleeping laptop, a hidden tab) skip ahead instead of racing to catch up.
    const ms = Math.min(realMs, simConfig.maxCatchUpMs);
    this.leftoverTicks += (ms / 1000) * simConfig.ticksPerSecond * this.speed;
    const whole = Math.floor(this.leftoverTicks);
    this.leftoverTicks -= whole;
    return whole;
  }

  /** How far we are between the last tick and the next (0 to 1), for smooth drawing. */
  get betweenTicks(): number {
    return this.leftoverTicks;
  }
}
