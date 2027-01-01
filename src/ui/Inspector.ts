import type { Direction } from '../core/grid';
import { pieces } from '../data/pieces';
import { edgeFacing, withPortMoved, withPortSwitched, type PortRef, type PortsMemory } from '../sim/behaviours/ports';
import type { Piece } from '../sim/state';
import { el } from './dom';

export interface InspectorHost {
  piece(): Piece | null;
  setPorts(piece: string, ports: PortsMemory): void;
  pickUp(piece: string): void;
}

const SIDES: readonly [Direction, string, string][] = [
  [0, '↑', 'up'],
  [1, '→', 'right'],
  [2, '↓', 'down'],
  [3, '←', 'left'],
];

/** Every setting of the piece you clicked. */
export class Inspector {
  readonly root = el('section', { id: 'inspector', hidden: true });
  private shown = '';

  constructor(private readonly host: InspectorHost) {}

  refresh(): void {
    const piece = this.host.piece();
    this.root.hidden = !piece;
    // Rebuilt only when something it shows changed, so a button never vanishes mid-click.
    const now = piece ? JSON.stringify([piece.id, piece.rotation, piece.memory.ports]) : '';
    if (now === this.shown) return;
    this.shown = now;
    if (!piece) return;
    const { name, description } = pieces.get(piece.kind);
    const ports = piece.memory.ports as PortsMemory | undefined;
    this.root.replaceChildren(
      el('h2', { textContent: name }),
      el('p', { className: 'hint', textContent: description }),
      ...(ports?.in ?? []).map((_, index) => this.portRow(piece, ports!, { group: 'in', index })),
      ...(ports?.out ?? []).map((_, index) => this.portRow(piece, ports!, { group: 'out', index })),
      el('button', { textContent: 'Pick up', title: 'Right-click or Del', onclick: () => this.host.pickUp(piece.id) }),
    );
  }

  private portRow(piece: Piece, ports: PortsMemory, ref: PortRef): HTMLElement {
    const port = ports[ref.group][ref.index]!;
    const label = ref.group === 'in' ? 'Input' : 'Output';
    const tile = { x: piece.x, y: piece.y };
    const sides = SIDES.flatMap(([direction, arrow, word]) => {
      const edge = edgeFacing(piece, tile, direction);
      if (edge === null) return [];
      const move = () => this.host.setPorts(piece.id, withPortMoved(ports, ref, edge));
      return [el('button', { textContent: arrow, ariaLabel: `${label} ${word}`, ariaPressed: String(port.on && port.edge === edge), onclick: move })];
    });
    const off = el('button', {
      textContent: 'Off',
      ariaLabel: `${label} off`,
      ariaPressed: String(!port.on),
      onclick: () => this.host.setPorts(piece.id, withPortSwitched(ports, ref)),
    });
    return el('div', { className: 'row ports' }, el('span', { textContent: label }), ...sides, off);
  }
}
