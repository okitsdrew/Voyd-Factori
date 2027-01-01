import { onConfigChange } from '../config/registry';
import { items } from '../data/items';
import { pieces } from '../data/pieces';
import { planFor, wholeAbove, type PlanStep } from '../sim/calc';

/** "I want this many per second": lists the machines, clicks and belts that takes. */
export class CalcPanel {
  readonly root = document.createElement('div');
  private readonly item = document.createElement('select');
  private readonly rate = Object.assign(document.createElement('input'), { type: 'number', min: '0.1', step: '0.1', value: '1' });
  private readonly result = document.createElement('ul');

  constructor() {
    for (const [id, { name }] of items.all()) this.item.add(new Option(`${name}s`, id, id === 'ingot', id === 'ingot'));
    this.item.setAttribute('aria-label', 'Item');
    this.rate.setAttribute('aria-label', 'Per second');
    const row = document.createElement('div');
    row.className = 'row';
    row.append(this.rate, 'per second of', this.item);
    this.result.id = 'calc-result';
    this.root.append(row, this.result);
    this.item.onchange = this.rate.oninput = () => this.refresh();
    onConfigChange(() => this.refresh());
    this.refresh();
  }

  private refresh(): void {
    const rate = this.rate.valueAsNumber;
    this.result.replaceChildren(...(rate > 0 ? [line(planFor(this.item.value, rate))] : []));
  }
}

function line(step: PlanStep): HTMLElement {
  const row = document.createElement('li');
  const { name } = pieces.get(step.maker);
  const short = (value: number) => String(Number(value.toFixed(2)));
  const needs = step.clicks
    ? `${short(step.clicks.perSecond)} clicks/s on ${name}s, or ${short(step.clicks.touches)} sides touched by Apprentices`
    : `${wholeAbove(step.machines!)} × ${name} (exactly ${short(step.machines!)})`;
  row.append(`${short(step.rate)}/s ${items.get(step.item).plural}: ${needs}. Belts: ${wholeAbove(step.belts)} (${Math.round(step.belts * 100)}% of one).`);
  if (step.inputs.length > 0) {
    const inputs = document.createElement('ul');
    inputs.append(...step.inputs.map(line));
    row.append(inputs);
  }
  return row;
}
