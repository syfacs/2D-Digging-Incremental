type EventHandler<T = unknown> = (payload: T) => void;

export class EventBus<EventMap extends Record<string, unknown>> {
  private listeners: Map<keyof EventMap, Set<EventHandler>> = new Map();

  public on<K extends keyof EventMap>(
    event_name: K,
    handler: EventHandler<EventMap[K]>
  ): () => void {
    let set = this.listeners.get(event_name);
    if (!set) {
      set = new Set();
      this.listeners.set(event_name, set);
    }
    set.add(handler as EventHandler);
    return () => {
      this.off(event_name, handler);
    };
  }

  public off<K extends keyof EventMap>(
    event_name: K,
    handler: EventHandler<EventMap[K]>
  ): void {
    const set = this.listeners.get(event_name);
    if (!set) return;
    set.delete(handler as EventHandler);
  }

  public emit<K extends keyof EventMap>(event_name: K, payload: EventMap[K]): void {
    const set = this.listeners.get(event_name);
    if (!set) return;
    for (const handler of set) {
      handler(payload);
    }
  }

  public clear(): void {
    this.listeners.clear();
  }
}
