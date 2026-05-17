/**
 * Vector Clock Implementation
 * 
 * Tracks causality relationships between events in a distributed system.
 * Each process maintains a vector of logical clocks, one for each known process.
 * 
 * Properties:
 * - Causally related events: VC1 < VC2 if all components of VC1 <= VC2 and at least one is strictly less
 * - Concurrent events: Neither VC1 < VC2 nor VC2 < VC1
 * - Total ordering: Can be achieved by combining VC with process ID
 */

export interface VectorClockData {
  [processId: string]: number;
}

export class VectorClock {
  private clock: VectorClockData;
  private processId: string;

  constructor(processId: string, initialClock?: VectorClockData) {
    this.processId = processId;
    this.clock = initialClock ? { ...initialClock } : {};
  }

  /**
   * Increment the clock for this process
   */
  increment(): void {
    this.clock[this.processId] = (this.clock[this.processId] || 0) + 1;
  }

  /**
   * Update clock based on received vector clock
   * Used when receiving a message from another process
   */
  update(receivedClock: VectorClockData): void {
    // Update all known processes
    for (const [processId, timestamp] of Object.entries(receivedClock)) {
      this.clock[processId] = Math.max(this.clock[processId] || 0, timestamp);
    }
    // Increment own clock
    this.increment();
  }

  /**
   * Check if this clock happened before another clock (causality)
   * Returns true if this < other and they are not equal
   */
  happensBefore(other: VectorClock): boolean {
    const otherClock = other.getClock();
    let hasStrictlyLess = false;

    for (const [processId, timestamp] of Object.entries(this.clock)) {
      const otherTimestamp = otherClock[processId] || 0;
      if (timestamp > otherTimestamp) {
        return false; // This is greater, so not before
      }
      if (timestamp < otherTimestamp) {
        hasStrictlyLess = true;
      }
    }

    // Check if other has processes we don't know about
    for (const [processId, timestamp] of Object.entries(otherClock)) {
      if (!(processId in this.clock) && timestamp > 0) {
        hasStrictlyLess = true;
      }
    }

    return hasStrictlyLess;
  }

  /**
   * Check if two clocks are concurrent (neither happened before the other)
   */
  isConcurrent(other: VectorClock): boolean {
    return !this.happensBefore(other) && !other.happensBefore(this);
  }

  /**
   * Check if this clock is equal to another
   */
  isEqual(other: VectorClock): boolean {
    const otherClock = other.getClock();
    const allKeys = new Set([...Object.keys(this.clock), ...Object.keys(otherClock)]);

    for (const key of allKeys) {
      if ((this.clock[key] || 0) !== (otherClock[key] || 0)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Get the current clock state
   */
  getClock(): VectorClockData {
    return { ...this.clock };
  }

  /**
   * Get the timestamp for a specific process
   */
  getTimestamp(processId: string): number {
    return this.clock[processId] || 0;
  }

  /**
   * Merge two clocks (element-wise maximum)
   */
  merge(other: VectorClock): VectorClock {
    const otherClock = other.getClock();
    const merged: VectorClockData = { ...this.clock };

    for (const [processId, timestamp] of Object.entries(otherClock)) {
      merged[processId] = Math.max(merged[processId] || 0, timestamp);
    }

    return new VectorClock(this.processId, merged);
  }

  /**
   * Convert to JSON for serialization
   */
  toJSON(): VectorClockData {
    return this.getClock();
  }

  /**
   * Create from JSON
   */
  static fromJSON(processId: string, data: VectorClockData): VectorClock {
    return new VectorClock(processId, data);
  }

  /**
   * Create a string representation for debugging
   */
  toString(): string {
    const entries = Object.entries(this.clock)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([processId, timestamp]) => `${processId}:${timestamp}`)
      .join(', ');
    return `[${entries}]`;
  }
}
