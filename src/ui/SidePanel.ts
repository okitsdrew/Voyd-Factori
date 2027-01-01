import type { Simulation } from '../sim/Simulation';
import { BankPanel } from './BankPanel';
import { el, setText } from './dom';
import { Inspector, type InspectorHost } from './Inspector';
import { QuestCard } from './QuestCard';
import { Workshop } from './Workshop';

export interface SidePanelHost extends InspectorHost {
  sim: Simulation;
  floorId(): string;
  selectedKind(): string | null;
  paused(): boolean;
  showFloor(id: string): void;
  selectKind(kind: string): void;
  undo(): void;
  redo(): void;
  togglePause(): void;
}

const KEYS = [
  ['Drag', 'move a piece, or swap two'],
  ['Right-click', 'pick up'],
  ['R', 'turn'],
  ['Q', 'copy the piece under the mouse'],
  ['B', 'draw belts'],
  ['Esc', 'put the tool away'],
  ['Space', 'pause'],
] as const;

/** The column beside the floor: quest, bank, Inspector and Workshop. */
export class SidePanel {
  private readonly floors = el('div', { className: 'row' });
  private readonly pause: HTMLButtonElement;
  private readonly quest: QuestCard;
  private readonly bank: BankPanel;
  private readonly inspector: Inspector;
  private readonly workshop: Workshop;
  private floorsShown = '';

  constructor(
    parent: HTMLElement,
    private readonly host: SidePanelHost,
  ) {
    this.pause = el('button', { title: 'Space', onclick: () => host.togglePause() });
    this.quest = new QuestCard(host.sim);
    this.bank = new BankPanel(host.sim);
    this.inspector = new Inspector(host);
    this.workshop = new Workshop(host.sim, () => host.selectedKind(), (kind) => host.selectKind(kind));
    parent.append(
      el('h1', { textContent: 'Voyd Factori' }),
      el(
        'div',
        { className: 'row' },
        el('button', { textContent: 'Undo', title: 'Ctrl+Z', onclick: () => host.undo() }),
        el('button', { textContent: 'Redo', title: 'Ctrl+Y', onclick: () => host.redo() }),
        this.pause,
      ),
      this.floors,
      this.quest.root,
      this.bank.root,
      this.workshop.root,
      el(
        'details',
        {},
        el('summary', { textContent: 'Controls' }),
        ...KEYS.map(([key, does]) => el('p', { className: 'hint' }, el('kbd', { textContent: key }), ` ${does}`)),
        el('p', { className: 'hint', textContent: 'Click a port (the small triangles), then a side, to move it. Double-click a port to switch it off.' }),
      ),
      // Last, so opening it never pushes the Workshop away from the mouse.
      this.inspector.root,
    );
    this.refresh();
  }

  /** What the number keys pick, in order. */
  workshopKinds(): string[] {
    return this.workshop.available();
  }

  /** Cheap enough to call many times a second. */
  refresh(): void {
    const { host } = this;
    setText(this.pause, host.paused() ? 'Resume' : 'Pause');
    this.quest.refresh();
    this.bank.refresh();
    this.inspector.refresh();
    this.workshop.refresh();

    const floors = Object.entries(host.sim.state.floors);
    const now = JSON.stringify([host.floorId(), floors.map(([id, { name }]) => [id, name])]);
    if (now === this.floorsShown) return;
    this.floorsShown = now;
    this.floors.hidden = floors.length < 2;
    this.floors.replaceChildren(
      ...floors.map(([id, { name }]) =>
        el('button', { textContent: name, ariaPressed: String(id === host.floorId()), onclick: () => host.showFloor(id) }),
      ),
    );
  }
}
