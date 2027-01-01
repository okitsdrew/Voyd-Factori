import { pieces } from '../data/pieces';
import type { GameState } from '../sim/state';
import { el } from './dom';

export interface SidePanelHost {
  state(): GameState;
  floorId(): string;
  selectedKind(): string;
  paused(): boolean;
  showFloor(id: string): void;
  selectKind(kind: string): void;
  undo(): void;
  redo(): void;
  togglePause(): void;
}

/** The column beside the floor. M1 adds the bank, Workshop, quest and Inspector here. */
export class SidePanel {
  private readonly floors = el('div', { className: 'row' });
  private readonly kinds = el('div', { className: 'row' });
  private readonly pause: HTMLButtonElement;
  private readonly message = el('p', { className: 'message', role: 'status' });

  constructor(
    parent: HTMLElement,
    private readonly host: SidePanelHost,
  ) {
    this.pause = el('button', { onclick: () => host.togglePause() });
    parent.append(
      el('h1', { textContent: 'Voyd Factori' }),
      el('h2', { textContent: 'Floors' }),
      this.floors,
      el('h2', { textContent: 'Build' }),
      this.kinds,
      el('p', { className: 'hint' }, 'Left-click places a piece. Right-click picks it up.'),
      el(
        'div',
        { className: 'row' },
        el('button', { textContent: 'Undo', title: 'Ctrl+Z', onclick: () => host.undo() }),
        el('button', { textContent: 'Redo', title: 'Ctrl+Y', onclick: () => host.redo() }),
        this.pause,
      ),
      this.message,
    );
    this.refresh();
  }

  /** Call after anything shown here changes. */
  refresh(): void {
    const { host } = this;
    this.floors.replaceChildren(
      ...Object.entries(host.state().floors).map(([id, { name }]) => toggle(name, id === host.floorId(), () => host.showFloor(id))),
    );
    this.kinds.replaceChildren(
      ...pieces.all().map(([id, { name }]) => toggle(name, id === host.selectedKind(), () => host.selectKind(id))),
    );
    this.pause.textContent = host.paused() ? 'Resume' : 'Pause';
    this.pause.title = 'Space';
  }

  /** Tells the player why something didn't happen, or clears the message. */
  say(text: string | null): void {
    this.message.textContent = text ?? '';
  }
}

function toggle(label: string, on: boolean, onclick: () => void): HTMLButtonElement {
  return el('button', { textContent: label, ariaPressed: String(on), onclick });
}
