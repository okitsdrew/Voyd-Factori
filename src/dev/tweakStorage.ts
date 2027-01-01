import { exportTweaks, importTweaks, onConfigChange } from '../config/registry';
import type { KeyValueStore } from '../core/save';

const KEY = 'voyd-factori.tweaks';

/** Brings back dev menu changes from last time and keeps them saved from now on. */
export function rememberTweaks(store: KeyValueStore): void {
  try {
    const text = store.getItem(KEY);
    if (text) importTweaks(JSON.parse(text));
  } catch {
    // Unreadable tweaks are only lost dev settings. Carry on with the defaults.
  }
  onConfigChange(() => {
    try {
      store.setItem(KEY, JSON.stringify(exportTweaks()));
    } catch {
      // Storage is full or blocked. The tweaks still work until the page closes.
    }
  });
}
