type Child = Node | string;

/** Small helper to build page elements: `el('button', { textContent: 'Undo' })`. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

/** Changes text only when it's different. Panels refresh many times a second, and this keeps that cheap. */
export function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

/** A small square in an item's or piece's colour. */
export function swatch(color: string): HTMLElement {
  const square = el('span', { className: 'swatch' });
  square.style.background = color;
  return square;
}

/** "1", "0.5" or "2.25". */
export function rateText(rate: number): string {
  return `${Number(rate.toFixed(2))}/s`;
}
