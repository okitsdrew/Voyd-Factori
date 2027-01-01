import { hasCounts } from '../core/counts';
import { pieces } from '../data/pieces';
import { costToPlace } from '../sim/commands';
import type { Simulation } from '../sim/Simulation';
import { listOf } from './describe';
import { el, setText, swatch } from './dom';

/** What you can build, with prices. The number beside each piece is its key. */
export class Workshop {
  readonly root = el('section', { id: 'workshop' }, el('h2', { textContent: 'Workshop' }));
  private readonly rows = new Map<string, { button: HTMLButtonElement; key: HTMLElement; cost: HTMLElement }>();

  constructor(
    private readonly sim: Simulation,
    private readonly selected: () => string | null,
    pick: (kind: string) => void,
  ) {
    for (const [kind, { name, description, placeholderColor }] of pieces.all()) {
      const key = el('kbd');
      const cost = el('span', { className: 'amount' });
      const top = el('span', { className: 'line' }, swatch(placeholderColor), el('strong', { textContent: name }), key, cost);
      const button = el('button', { className: 'build', onclick: () => pick(kind) }, top, el('span', { className: 'hint', textContent: description }));
      button.dataset.kind = kind;
      this.rows.set(kind, { button, key, cost });
      this.root.append(button);
    }
  }

  /** The kinds on offer, in order, so number keys can pick them. */
  available(): string[] {
    const { unlocked, stock } = this.sim.state;
    return pieces.all().flatMap(([kind]) => (unlocked.includes(kind) || (stock[kind] ?? 0) > 0 ? [kind] : []));
  }

  refresh(): void {
    const { state } = this.sim;
    const available = this.available();
    for (const [kind, { button, key, cost }] of this.rows) {
      const position = available.indexOf(kind);
      button.hidden = position < 0;
      if (button.hidden) continue;
      setText(key, String(position + 1));
      button.ariaPressed = String(kind === this.selected());
      const price = costToPlace(state, kind);
      const inStock = state.stock[kind] ?? 0;
      setText(cost, price ? listOf(price) : inStock > 0 ? `${inStock} in stock` : 'Free');
      button.classList.toggle('too-dear', price !== null && !hasCounts(state.bank, price));
    }
  }
}
