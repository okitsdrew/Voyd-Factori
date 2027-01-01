/** A typed notice board. Systems announce what happened; whoever cares listens. */
export class EventBus<Events extends object> {
  private readonly listeners = new Map<keyof Events, Set<(payload: never) => void>>();

  on<K extends keyof Events>(name: K, listener: (payload: Events[K]) => void): () => void {
    let group = this.listeners.get(name);
    if (!group) this.listeners.set(name, (group = new Set()));
    group.add(listener);
    return () => group.delete(listener);
  }

  emit<K extends keyof Events>(name: K, payload: Events[K]): void {
    for (const listener of this.listeners.get(name) ?? []) (listener as (payload: Events[K]) => void)(payload);
  }
}
