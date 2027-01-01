import { el } from './dom';

/** Shown when the old save can't be used. Nothing is overwritten until the player chooses. */
export function showSaveNotice(reason: string, onDownload: () => void, onStartFresh: () => void): void {
  const dialog = el('dialog', { id: 'save-notice' });
  dialog.append(
    el('h2', { textContent: 'Your old save can’t be opened' }),
    el('p', { textContent: reason }),
    el('p', { textContent: 'You can start a fresh game. A backup of the old save is kept, and you can download it too.' }),
    el(
      'div',
      { className: 'row' },
      el('button', { textContent: 'Start fresh', onclick: () => dialog.close() }),
      el('button', { textContent: 'Download old save', onclick: onDownload }),
    ),
  );
  // Escape would dismiss it without a clear choice.
  dialog.oncancel = (event) => event.preventDefault();
  dialog.onclose = () => {
    dialog.remove();
    onStartFresh();
  };
  document.body.append(dialog);
  dialog.showModal();
}
