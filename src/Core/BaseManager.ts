export abstract class BaseManager {
  protected is_initialized = false;

  public init(): void {
    this.is_initialized = true;
  }

  public update(_dt: number): void {
    // Optional per-frame hook implemented by subclasses as needed
  }

  public reset(): void {
    // Optional reset hook implemented by subclasses as needed
  }

  public destroy(): void {
    this.is_initialized = false;
  }
}
