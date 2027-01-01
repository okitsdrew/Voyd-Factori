import Phaser from 'phaser';
import { floorConfig } from '../config/floors';
import { downloadText, pickTextFile } from '../core/files';
import type { SaveManager } from '../core/save';
import { pieces } from '../data/pieces';
import { DevMenu } from '../dev/DevMenu';
import { FloorInput } from '../input/FloorInput';
import { listenForShortcuts } from '../input/shortcuts';
import { FloorView } from '../render/FloorView';
import { Clock } from '../sim/clock';
import type { Command } from '../sim/commands';
import type { Simulation } from '../sim/Simulation';
import { MAIN_FLOOR, newGame, type Floor, type GameState } from '../sim/state';
import { showSaveNotice } from '../ui/saveNotice';
import { SidePanel } from '../ui/SidePanel';

export interface FactorySceneDeps {
  sim: Simulation;
  save: SaveManager<GameState>;
  sideElement: HTMLElement;
}

/** The factory screen: connects the sim to drawing, input, panels and saving. */
export class FactoryScene extends Phaser.Scene {
  readonly clock = new Clock();
  private readonly sim: Simulation;
  private readonly save: SaveManager<GameState>;
  private floorId = MAIN_FLOOR;
  private selectedKind = pieces.all()[0]![0];
  private view!: FloorView;
  private floorInput!: FloorInput;
  private panel!: SidePanel;
  private devMenu!: DevMenu;

  constructor(private readonly deps: FactorySceneDeps) {
    super('factory');
    this.sim = deps.sim;
    this.save = deps.save;
  }

  create(): void {
    this.view = new FloorView(this);
    this.floorInput = new FloorInput(this, {
      floor: () => ({ id: this.floorId, floor: this.floor }),
      selectedKind: () => this.selectedKind,
      tileAt: (x, y) => this.view.tileAt(this.floor, x, y),
      execute: (command) => this.execute(command),
    });

    const undo = () => this.report(this.sim.undo());
    const redo = () => this.report(this.sim.redo());
    const togglePause = () => {
      this.clock.paused = !this.clock.paused;
      this.panel.refresh();
    };
    this.panel = new SidePanel(this.deps.sideElement, {
      state: () => this.sim.state,
      floorId: () => this.floorId,
      selectedKind: () => this.selectedKind,
      paused: () => this.clock.paused,
      showFloor: (id) => this.showFloor(id),
      selectKind: (kind) => {
        this.selectedKind = kind;
        this.panel.refresh();
      },
      undo,
      redo,
      togglePause,
    });
    listenForShortcuts({ undo, redo, togglePause });

    this.devMenu = new DevMenu(this.sim, this.clock, () => this.panel.refresh());
    this.addDevButtons();

    this.sim.events.on('floorAdded', ({ floor }) => this.showFloor(floor));
    this.sim.events.on('stateReplaced', () => this.showFloor(MAIN_FLOOR));
    this.startSaving();
  }

  override update(_time: number, deltaMs: number): void {
    const ticks = this.clock.advance(deltaMs);
    if (ticks > 0) {
      this.sim.run(ticks);
      this.save.request();
    }
    this.view.draw(this.floor, this.floorInput.hover, this.clock.betweenTicks);
  }

  /** Where a tile is on screen, for the smoke test. */
  tileOnScreen(x: number, y: number): { x: number; y: number } {
    return this.view.centreOf(this.floor, { x, y });
  }

  private get floor(): Floor {
    return this.sim.state.floors[this.floorId]!;
  }

  private execute(command: Command): void {
    this.report(this.sim.execute(command));
  }

  /** Shows why something was refused. Saves too, because edits are allowed while paused. */
  private report(problem: string | null): void {
    this.panel.say(problem);
    this.save.request();
  }

  private showFloor(id: string): void {
    this.floorId = id;
    this.panel.refresh();
  }

  private startSaving(): void {
    window.addEventListener('pagehide', () => this.save.flush());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.save.flush();
    });

    const loaded = this.save.load();
    if (loaded.status === 'ok') this.sim.replaceState(loaded.state);
    if (loaded.status !== 'unusable') {
      this.save.enable();
      return;
    }
    this.clock.paused = true;
    showSaveNotice(
      loaded.reason,
      () => downloadText('voyd-old-save.json', this.save.readBackup() ?? ''),
      () => {
        this.clock.paused = false;
        this.panel.refresh();
        this.save.enable();
        this.save.flush();
      },
    );
  }

  private addDevButtons(): void {
    this.devMenu.addButton('Save', 'Export', () => downloadText('voyd-save.json', this.save.encode()));
    this.devMenu.addButton('Save', 'Import', () =>
      pickTextFile((text) => {
        try {
          this.replaceGame(this.save.decode(text), 'Save loaded.');
        } catch (error) {
          this.devMenu.say((error as Error).message);
        }
      }),
    );
    this.devMenu.addButton('Save', 'New game', () => {
      if (window.confirm('Start over? This erases the current factory.')) this.replaceGame(newGame(), 'New game started.');
    });
    this.devMenu.addButton('Cheats', 'Add a Void Cellar', () => {
      const number = Object.keys(this.sim.state.floors).length;
      const size = { w: floorConfig.cellarWidth, h: floorConfig.cellarHeight };
      this.execute({ type: 'addFloor', id: `cellar${number}`, name: `Cellar ${number}`, size });
    });
  }

  private replaceGame(state: GameState, message: string): void {
    this.sim.replaceState(state);
    this.save.flush();
    this.devMenu.say(message);
  }
}
