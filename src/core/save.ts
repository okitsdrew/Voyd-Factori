// The only file that touches the browser's storage, so a desktop build can swap it out.

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Turns a version-n save into a version-n+1 save. */
export type Migration = (state: unknown) => unknown;

export interface SaveOptions<T> {
  key: string;
  version: number;
  /** `migrations[n]` upgrades a version-n save to n+1. */
  migrations: Readonly<Record<number, Migration>>;
  /** Checks and cleans loaded data. Throws an Error in plain words if it can't be used. */
  parse(raw: unknown): T;
  store: KeyValueStore;
}

export type LoadResult<T> =
  | { status: 'empty' }
  | { status: 'ok'; state: T }
  /** The save exists but can't be used. It's copied to the backup key and left untouched. */
  | { status: 'unusable'; reason: string };

export class SaveManager<T> {
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Off until the game has decided what to do with the old save, so nothing overwrites it. */
  private enabled = false;

  constructor(
    private readonly options: SaveOptions<T>,
    private readonly getState: () => T,
    private readonly delayMs: () => number,
  ) {}

  get backupKey(): string {
    return `${this.options.key}.backup`;
  }

  load(): LoadResult<T> {
    const { key, store } = this.options;
    let text: string | null;
    try {
      text = store.getItem(key);
    } catch {
      return { status: 'empty' };
    }
    if (text === null) return { status: 'empty' };
    try {
      return { status: 'ok', state: this.decode(text) };
    } catch (error) {
      try {
        store.setItem(this.backupKey, text);
      } catch {
        // Storage is full. The original save is still under its own key.
      }
      return { status: 'unusable', reason: messageOf(error) };
    }
  }

  enable(): void {
    this.enabled = true;
  }

  /** Asks for a save soon. Many requests close together make one write. */
  request(): void {
    if (!this.enabled || this.timer !== null) return;
    this.timer = setTimeout(() => this.flush(), this.delayMs());
  }

  /** Saves right now. Returns false if saving is off or the browser refused. */
  flush(): boolean {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    if (!this.enabled) return false;
    try {
      this.options.store.setItem(this.options.key, this.encode());
      return true;
    } catch {
      return false;
    }
  }

  /** The save as text, for a file download. */
  encode(): string {
    return JSON.stringify({ version: this.options.version, state: this.getState() });
  }

  /** Reads save text, upgrading old versions. Throws an Error in plain words if it can't. */
  decode(text: string): T {
    const { version: current, migrations, parse } = this.options;
    let file: unknown;
    try {
      file = JSON.parse(text);
    } catch {
      throw new Error('The save is damaged and could not be read.');
    }
    if (typeof file !== 'object' || file === null || !('version' in file) || !('state' in file)) {
      throw new Error('This is not a Voyd Factori save.');
    }
    const version = file.version;
    if (typeof version !== 'number' || !Number.isInteger(version)) throw new Error('The save has no version number.');
    if (version > current) throw new Error('The save comes from a newer version of the game.');
    let state = file.state;
    for (let v = version; v < current; v++) {
      const migrate = migrations[v];
      if (!migrate) throw new Error('The save comes from an older version that this one cannot read.');
      state = migrate(state);
    }
    return parse(state);
  }

  /** The raw text of the save that couldn't be used, so the player can download it. */
  readBackup(): string | null {
    try {
      return this.options.store.getItem(this.backupKey);
    } catch {
      return null;
    }
  }
}

/** The browser's storage, or a throwaway stand-in when the browser blocks it. */
export function browserStore(): KeyValueStore {
  try {
    return window.localStorage;
  } catch {
    return memoryStore();
  }
}

export function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
