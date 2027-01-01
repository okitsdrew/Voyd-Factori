import { items } from '../data/items';
import type { Simulation } from '../sim/Simulation';
import { el, rateText, setText, swatch } from './dom';

/** What you can spend. A button switches between how much is stored and how fast it comes in. */
export class BankPanel {
  private perSecond = false;
  private readonly toggle = el('button', { className: 'small', onclick: () => this.flip() });
  private readonly empty = el('p', { className: 'hint', textContent: 'Empty. Deliver something to the Vault.' });
  private readonly rows = new Map<string, { row: HTMLElement; amount: HTMLElement }>();
  readonly root: HTMLElement;

  constructor(private readonly sim: Simulation) {
    this.root = el('section', { id: 'bank' }, el('div', { className: 'heading' }, el('h2', { textContent: 'Bank' }), this.toggle), this.empty);
    for (const [item, { name, color }] of items.all()) {
      const amount = el('span', { className: 'amount' });
      const row = el('div', { className: 'line', hidden: true }, swatch(color), el('span', { textContent: `${name}s` }), amount);
      this.rows.set(item, { row, amount });
      this.root.append(row);
    }
  }

  refresh(): void {
    const { state, rates } = this.sim;
    setText(this.toggle, this.perSecond ? 'Per second' : 'Stored');
    let shown = 0;
    for (const [item, { row, amount }] of this.rows) {
      row.hidden = !state.delivered[item] && !state.bank[item];
      if (!row.hidden) shown += 1;
      setText(amount, this.perSecond ? rateText(rates.perSecond(item, state.tick)) : String(state.bank[item] ?? 0));
    }
    this.empty.hidden = shown > 0;
  }

  private flip(): void {
    this.perSecond = !this.perSecond;
    this.refresh();
  }
}
