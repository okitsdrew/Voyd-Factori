import { el } from './dom';

const SHOWN_MS = 5000;

/** A line over the bottom of the floor: why something was refused, or good news. */
export class Message {
  private readonly root = el('p', { className: 'message', role: 'status' });
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(parent: HTMLElement) {
    parent.append(this.root);
  }

  /** `null` clears a refusal. Good news stays up for its full time. */
  say(text: string | null, good = false): void {
    if (text === null && this.root.classList.contains('good')) return;
    clearTimeout(this.timer);
    this.root.textContent = text ?? '';
    this.root.classList.toggle('good', good && text !== null);
    if (text !== null) this.timer = setTimeout(() => this.clear(), SHOWN_MS);
  }

  private clear(): void {
    this.root.textContent = '';
    this.root.classList.remove('good');
  }
}
