export interface ShortcutActions {
  undo(): void;
  redo(): void;
  togglePause(): void;
  cancel(): void;
  rotate(): void;
  pipette(): void;
  remove(): void;
  paintBelts(): void;
  /** Number keys, counting from 1. */
  pickFromWorkshop(position: number): void;
}

/** Keyboard shortcuts. They stay out of the way while you type in a box or answer a question. */
export function listenForShortcuts(actions: ShortcutActions): void {
  window.addEventListener('keydown', (event) => {
    const { target } = event;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) return;
    if (target instanceof Element && target.closest('dialog')) return;
    const action = actionFor(event, actions);
    if (!action) return;
    event.preventDefault();
    action();
  });
}

function actionFor(event: KeyboardEvent, actions: ShortcutActions): (() => void) | null {
  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey) {
    if (key === 'z') return event.shiftKey ? actions.redo : actions.undo;
    return key === 'y' ? actions.redo : null;
  }
  if (event.altKey || event.repeat) return null;
  if (/^[1-9]$/.test(key)) return () => actions.pickFromWorkshop(Number(key));
  // Space on a focused button should press that button, as usual.
  if (key === ' ') return event.target instanceof HTMLButtonElement ? null : actions.togglePause;
  const keys: Record<string, () => void> = {
    escape: actions.cancel,
    r: actions.rotate,
    q: actions.pipette,
    b: actions.paintBelts,
    delete: actions.remove,
  };
  return keys[key] ?? null;
}
