import { simConfig } from '../config/sim';

/** Counts what happened lately, for "items per second" readouts. Display only, so it isn't saved. */
export class Rates {
  private readonly logs = new Map<string, [tick: number, count: number][]>();
  private startTick = 0;

  clear(tick: number): void {
    this.logs.clear();
    this.startTick = tick;
  }

  add(key: string, count: number, tick: number): void {
    let log = this.logs.get(key);
    if (!log) this.logs.set(key, (log = []));
    log.push([tick, count]);
    this.trim(log, tick);
  }

  /** Average per second over the last few seconds. */
  perSecond(key: string, tick: number): number {
    const log = this.logs.get(key);
    if (!log) return 0;
    this.trim(log, tick);
    const ticks = Math.min(windowTicks(), Math.max(simConfig.ticksPerSecond, tick - this.startTick));
    return (log.reduce((sum, [, count]) => sum + count, 0) * simConfig.ticksPerSecond) / ticks;
  }

  private trim(log: [number, number][], tick: number): void {
    const oldest = tick - windowTicks();
    while (log.length > 0 && log[0]![0] <= oldest) log.shift();
  }
}

function windowTicks(): number {
  return simConfig.rateWindowSeconds * simConfig.ticksPerSecond;
}
