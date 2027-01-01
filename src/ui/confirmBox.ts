import { el } from './dom';

/** Asks before something that can't be undone. */
export function confirmBox(question: string, yes: string, onYes: () => void): void {
  const dialog = el('dialog');
  dialog.append(
    el('p', { textContent: question }),
    el(
      'div',
      { className: 'row' },
      el('button', {
        textContent: yes,
        onclick: () => {
          dialog.close();
          onYes();
        },
      }),
      el('button', { textContent: 'Cancel', onclick: () => dialog.close() }),
    ),
  );
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
