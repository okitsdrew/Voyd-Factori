/** A checked list of definitions, looked up by string id. */
export class Registry<T> {
  private readonly entries: ReadonlyMap<string, T>;

  constructor(
    private readonly what: string,
    entries: Record<string, T>,
  ) {
    this.entries = new Map(Object.entries(entries));
  }

  has(id: string): boolean {
    return this.entries.has(id);
  }

  get(id: string): T {
    const entry = this.entries.get(id);
    if (!entry) throw new Error(`There is no ${this.what} called "${id}".`);
    return entry;
  }

  all(): [id: string, entry: T][] {
    return [...this.entries];
  }
}
