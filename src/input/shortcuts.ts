export interface ShortcutActions {
  undo(): void;
  redo(): void;
  togglePause(): void;
}

/** Keyboard shortcuts. They stay out of the way while you type in a box. */
export function listenForShortcuts(actions: ShortcutActions): void {
  window.addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLDialogElement) return;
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
  // Space on a focused button should press that button, as usual.
  if (key === ' ' && !event.repeat && !(event.target instanceof HTMLButtonElement)) return actions.togglePause;
  return null;
}
