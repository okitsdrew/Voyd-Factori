import type { Description } from './describe';
import { el, setText } from './dom';

export interface TileBox {
  left: number;
  top: number;
  size: number;
}

const GAP = 10;

/** One box beside the tile under the mouse. It never covers that tile. */
export class Tooltip {
  private readonly name = el('strong');
  private readonly status = el('div', { className: 'status' });
  private readonly rate = el('div');
  private readonly holding = el('div');
  private readonly details = el('div', { className: 'hint' });
  private readonly root = el('div', { id: 'tooltip', hidden: true }, this.name, this.status, this.rate, this.holding, this.details);

  constructor() {
    document.body.append(this.root);
  }

  hide(): void {
    this.root.hidden = true;
  }

  show({ name, status, rate, holding, details }: Description, tile: TileBox, detailed: boolean): void {
    setText(this.name, name);
    setText(this.status, status.text);
    this.status.dataset.kind = status.kind;
    setText(this.rate, rate ?? '');
    setText(this.holding, holding ?? '');
    setText(this.details, detailed ? details.join(' ') : 'Hold Shift for more');
    this.root.hidden = false;

    const { offsetWidth: width, offsetHeight: height } = this.root;
    const right = tile.left + tile.size + GAP;
    const left = right + width <= window.innerWidth ? right : tile.left - GAP - width;
    const top = Math.min(tile.top, window.innerHeight - height - GAP);
    Object.assign(this.root.style, { left: `${Math.max(GAP, left)}px`, top: `${Math.max(GAP, top)}px` });
  }
}
