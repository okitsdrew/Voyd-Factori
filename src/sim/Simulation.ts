import { simConfig } from '../config/sim';
import { EventBus } from '../core/events';
import { behavioursOf } from './behaviours';
import { applyCommand, type Command } from './commands';
import type { SimEvents } from './events';
import { newGame, type GameState } from './state';

/** The running game: its state, the way to change it, and the steady tick. Needs no screen. */
export class Simulation {
  readonly events = new EventBus<SimEvents>();
  private undoList: Command[] = [];
  private redoList: Command[] = [];

  constructor(private current: GameState = newGame()) {}

  /** Read it freely. Change it only through `execute`. */
  get state(): GameState {
    return this.current;
  }

  /** Swaps in a different game, such as a loaded save. */
  replaceState(state: GameState): void {
    this.current = state;
    this.undoList = [];
    this.redoList = [];
    this.events.emit('stateReplaced', {});
  }

  /** Carries out a player action. Returns why it was refused, or null if it worked. */
  execute(command: Command): string | null {
    const result = this.apply(command);
    if (!result.ok) return result.reason;
    if (result.inverse) {
      this.remember(this.undoList, result.inverse);
      this.redoList = [];
    }
    return null;
  }

  undo(): string | null {
    return this.stepHistory(this.undoList, this.redoList, 'Nothing to undo.');
  }

  redo(): string | null {
    return this.stepHistory(this.redoList, this.undoList, 'Nothing to redo.');
  }

  /** Runs the sim forward by whole ticks. Every floor runs, whether or not it's on screen. */
  run(ticks: number): void {
    for (let i = 0; i < ticks; i++) this.tick();
  }

  private tick(): void {
    this.current.tick += 1;
    for (const [floorId, floor] of Object.entries(this.current.floors)) {
      for (const piece of Object.values(floor.pieces)) {
        for (const { name, behaviour, settings } of behavioursOf(piece.kind)) {
          behaviour.tick?.({ floorId, piece, settings, memory: piece.memory[name], events: this.events });
        }
      }
    }
  }

  private stepHistory(from: Command[], to: Command[], emptyReason: string): string | null {
    const command = from.pop();
    if (!command) return emptyReason;
    const result = this.apply(command);
    if (!result.ok) return result.reason;
    if (result.inverse) this.remember(to, result.inverse);
    return null;
  }

  private apply(command: Command) {
    const result = applyCommand(this.current, command);
    if (result.ok) {
      const [name, payload] = result.event;
      this.events.emit(name, payload as never);
    }
    return result;
  }

  private remember(list: Command[], command: Command): void {
    list.push(command);
    if (list.length > simConfig.undoSteps) list.splice(0, list.length - simConfig.undoSteps);
  }
}
