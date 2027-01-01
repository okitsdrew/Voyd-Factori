import Phaser from 'phaser';
import { floorConfig } from '../config/floors';
import { viewConfig } from '../config/view';
import { downloadText, pickTextFile } from '../core/files';
import type { SaveManager } from '../core/save';
import { items } from '../data/items';
import { LAYOUTS } from '../data/layouts';
import { pieces } from '../data/pieces';
import { QUEST_DEFS } from '../data/quests';
import { DevMenu } from '../dev/DevMenu';
import { FloorInput } from '../input/FloorInput';
import { listenForShortcuts } from '../input/shortcuts';
import { FloorView } from '../render/FloorView';
import { footprintSize, pieceAt } from '../sim/behaviours/footprint';
import { Clock } from '../sim/clock';
import type { Cheat, Command } from '../sim/commands';
import { gameFromLayout } from '../sim/layouts';
import type { Simulation } from '../sim/Simulation';
import { MAIN_FLOOR, newGame, type Floor, type GameState } from '../sim/state';
import { confirmBox } from '../ui/confirmBox';
import { describe } from '../ui/describe';
import { Message } from '../ui/Message';
import { showSaveNotice } from '../ui/saveNotice';
import { SidePanel } from '../ui/SidePanel';
import { Tooltip } from '../ui/Tooltip';

export interface FactorySceneDeps {
  sim: Simulation;
  save: SaveManager<GameState>;
  floorElement: HTMLElement;
  sideElement: HTMLElement;
}

/** The factory screen: connects the sim to drawing, input, panels and saving. */
export class FactoryScene extends Phaser.Scene {
  readonly clock = new Clock();
  private readonly sim: Simulation;
  private readonly save: SaveManager<GameState>;
  private floorId = MAIN_FLOOR;
  private view!: FloorView;
  private floorInput!: FloorInput;
  private panel!: SidePanel;
  private message!: Message;
  private tooltip!: Tooltip;
  private devMenu!: DevMenu;
  private shiftHeld = false;
  private sinceRefresh = 0;

  constructor(private readonly deps: FactorySceneDeps) {
    super('factory');
    this.sim = deps.sim;
    this.save = deps.save;
  }

  create(): void {
    this.view = new FloorView(this);
    this.message = new Message(this.deps.floorElement);
    this.tooltip = new Tooltip();
    this.floorInput = new FloorInput(this, {
      state: () => this.sim.state,
      floorId: () => this.floorId,
      positionAt: (x, y) => this.view.positionAt(this.floor, x, y),
      execute: (command) => this.execute(command),
      changed: () => this.panel.refresh(),
    });

    const undo = () => this.report(this.sim.undo());
    const redo = () => this.report(this.sim.redo());
    const togglePause = () => {
      this.clock.paused = !this.clock.paused;
      this.panel.refresh();
    };
    const input = this.floorInput;
    this.panel = new SidePanel(this.deps.sideElement, {
      sim: this.sim,
      floorId: () => this.floorId,
      selectedKind: () => input.tool?.kind ?? null,
      piece: () => (input.selected && this.floor.pieces[input.selected]) || null,
      setPorts: (piece, ports) => this.execute({ type: 'setPorts', floor: this.floorId, piece, ports }),
      pickUp: (piece) => input.pickUp(piece),
      paused: () => this.clock.paused,
      showFloor: (id) => this.showFloor(id),
      selectKind: (kind) => input.setTool(kind),
      undo,
      redo,
      togglePause,
    });
    listenForShortcuts({
      undo,
      redo,
      togglePause,
      cancel: () => input.cancel(),
      rotate: () => input.rotate(),
      pipette: () => input.pipette(),
      remove: () => input.remove(),
      paintBelts: () => input.setTool('belt'),
      pickFromWorkshop: (position) => {
        const kind = this.panel.workshopKinds()[position - 1];
        if (kind) input.setTool(kind);
      },
    });
    for (const type of ['keydown', 'keyup'] as const) window.addEventListener(type, (event) => (this.shiftHeld = event.shiftKey));

    this.devMenu = new DevMenu(this.sim, this.clock, () => this.panel.refresh());
    this.addDevButtons();

    this.sim.events.on('floorAdded', ({ floor }) => this.showFloor(floor));
    this.sim.events.on('stateReplaced', () => this.showFloor(MAIN_FLOOR));
    this.sim.events.on('questDone', ({ quest, unlocks }) => this.celebrate(quest, unlocks));
    this.startSaving();
  }

  override update(_time: number, deltaMs: number): void {
    const ticks = this.clock.advance(deltaMs);
    if (ticks > 0) {
      this.sim.run(ticks);
      this.save.request();
    }
    const { tick } = this.sim.state;
    this.view.draw(this.floor, this.floorInput.overlay(), {
      tick,
      betweenTicks: this.clock.betweenTicks,
      beltRate: (id) => this.sim.rates.perSecond(id, tick),
    });
    this.showTooltip();
    this.sinceRefresh += deltaMs;
    if (this.sinceRefresh >= viewConfig.panelRefreshMs) {
      this.sinceRefresh = 0;
      this.panel.refresh();
    }
  }

  /** The middle of a tile on screen, for the smoke test. */
  tileOnScreen(x: number, y: number): { x: number; y: number } {
    return this.view.onScreen(this.floor, { x: x + 0.5, y: y + 0.5 });
  }

  private showTooltip(): void {
    const { hover, busy, restingSince } = this.floorInput;
    // A short wait, so it doesn't cover the belts while you click or sweep across the floor.
    const resting = performance.now() - restingSince >= viewConfig.tooltipDelayMs;
    const piece = hover && !busy && resting ? pieceAt(this.floor, hover.x, hover.y) : null;
    if (!piece) {
      this.tooltip.hide();
      return;
    }
    const { w, h } = footprintSize(piece.kind, piece.rotation);
    const start = this.view.onScreen(this.floor, piece);
    const end = this.view.onScreen(this.floor, { x: piece.x + w, y: piece.y + h });
    const page = this.game.canvas.getBoundingClientRect();
    const box = { left: page.left + start.x, top: page.top + start.y, size: end.x - start.x };
    this.tooltip.show(describe(this.sim, this.floor, piece), box, this.shiftHeld);
  }

  private celebrate(questId: string, unlocks: readonly string[]): void {
    const title = QUEST_DEFS.find(({ id }) => id === questId)?.title ?? questId;
    const names = unlocks.map((kind) => pieces.get(kind).name).join(' and ');
    this.message.say(names ? `${title}: done! New in the Workshop: ${names}.` : `${title}: done!`, true);
    this.panel.refresh();
  }

  private get floor(): Floor {
    return this.sim.state.floors[this.floorId]!;
  }

  private execute(command: Command): void {
    this.report(this.sim.execute(command));
  }

  /** Shows why something was refused. Saves too, because edits are allowed while paused. */
  private report(problem: string | null): void {
    this.message.say(problem);
    this.panel.refresh();
    this.save.request();
  }

  private showFloor(id: string): void {
    this.floorId = id;
    this.floorInput.reset();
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
    this.devMenu.addButton('Save', 'Copy', () => this.devMenu.copy(this.save.encode(), 'Save copied.'));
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
      confirmBox('Start over? This erases the current factory.', 'Start over', () => this.replaceGame(newGame(), 'New game started.'));
    });
    const cheat = (label: string, what: Cheat) => this.devMenu.addButton('Cheats', label, () => this.execute({ type: 'cheat', cheat: what }));
    for (const [item, { name }] of items.all()) cheat(`+100 ${name}s`, { give: { [item]: 100 } });
    cheat('Unlock everything', 'unlockAll');
    cheat('Finish this quest', 'finishQuest');
    for (const layout of Object.values(LAYOUTS)) {
      this.devMenu.addButton('Test layouts', layout.name, () => {
        confirmBox(`Load “${layout.name}”? This replaces the current factory.`, 'Load it', () =>
          this.replaceGame(gameFromLayout(layout), `Loaded “${layout.name}”.`),
        );
      });
    }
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
