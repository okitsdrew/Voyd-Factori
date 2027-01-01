import { simConfig } from '../config/sim';
import { EventBus } from '../core/events';
import { behavioursOf } from './behaviours';
import { applyCommand, type Command } from './commands';
import type { SimEvents } from './events';
import { runFlow } from './flow';
import { runHand } from './hand';
import { runQuests } from './quests';
import { Rates } from './rates';
import { newGame, type GameState } from './state';

/** The running game: its state, the way to change it, and the steady tick. Needs no screen. */
export class Simulation {
  readonly events = new EventBus<SimEvents>();
  /** Live "per second" numbers. Keys: an item id for what's banked, `pieceId:itemId` for what a machine handles, a piece id for a belt's total. */
  readonly rates = new Rates();
  private undoList: Command[] = [];
  private redoList: Command[] = [];

  constructor(private current: GameState = newGame()) {
    this.rates.clear(current.tick);
    const note = (key: string, count: number) => this.rates.add(key, count, this.current.tick);
    this.events.on('produced', ({ piece, items }) => {
      for (const [item, count] of Object.entries(items)) note(`${piece}:${item}`, count);
    });
    this.events.on('beltMoved', ({ piece, count }) => note(piece, count));
    this.events.on('banked', ({ item, piece, count }) => {
      note(item, count);
      note(`${piece}:${item}`, count);
    });
  }

  /** Read it freely. Change it only through `execute`. */
  get state(): GameState {
    return this.current;
  }

  /** Swaps in a different game, such as a loaded save. */
  replaceState(state: GameState): void {
    this.current = state;
    this.undoList = [];
    this.redoList = [];
    this.rates.clear(state.tick);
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
    const state = this.current;
    state.tick += 1;
    runHand(state, this.events);
    for (const floor of Object.values(state.floors)) {
      for (const piece of Object.values(floor.pieces)) {
        for (const { name, behaviour, settings } of behavioursOf(piece.kind)) {
          behaviour.tick?.({ state, floor, piece, settings, memory: piece.memory[name], events: this.events });
        }
      }
    }
    runFlow(state, this.events);
    runQuests(state, this.events);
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
    const result = applyCommand(this.current, command, this.events);
    if (result.ok) {
      // A group repeats the same news for every part, and listeners only need it once.
      const seen = new Set<string>();
      for (const [name, payload] of result.events) {
        const key = JSON.stringify([name, payload]);
        if (!seen.has(key)) this.events.emit(name, payload as never);
        seen.add(key);
      }
    }
    return result;
  }

  private remember(list: Command[], command: Command): void {
    list.push(command);
    if (list.length > simConfig.undoSteps) list.splice(0, list.length - simConfig.undoSteps);
  }
}
