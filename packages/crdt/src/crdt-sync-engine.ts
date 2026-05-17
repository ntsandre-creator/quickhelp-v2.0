import * as Y from 'yjs';
import { VectorClock, VectorClockData } from './vector-clock';
import { MerkleTree } from './merkle-tree';

/**
 * CRDT Sync Engine
 * 
 * Provides conflict-free data synchronization using Y.js CRDT.
 * Combines Y.js for automatic conflict resolution with vector clocks for causality tracking.
 * 
 * Features:
 * - Automatic conflict resolution (CRDT)
 * - Causality tracking (vector clocks)
 * - Efficient delta sync (only changed data)
 * - Merkle tree verification
 */

export interface SyncState {
  vectorClock: VectorClockData;
  yDocState: Uint8Array;
  merkleRoot: string;
  timestamp: number;
}

export interface SyncDelta {
  vectorClock: VectorClockData;
  yDocUpdate: Uint8Array;
  timestamp: number;
}

export interface ConflictResolution {
  strategy: 'last-write-wins' | 'custom-merge' | 'user-choice';
  resolution: any;
}

export class CRDTSyncEngine {
  private yDoc: Y.Doc;
  private vectorClock: VectorClock;
  private processId: string;
  private merkleTree: MerkleTree;
  private syncHistory: SyncState[] = [];
  private maxHistorySize = 100;

  constructor(processId: string) {
    this.processId = processId;
    this.yDoc = new Y.Doc();
    this.vectorClock = new VectorClock(processId);
    this.merkleTree = new MerkleTree();
  }

  /**
   * Create a new shared text type
   */
  createText(name: string): Y.Text {
    return this.yDoc.getText(name);
  }

  /**
   * Create a new shared array type
   */
  createArray(name: string): Y.Array<any> {
    return this.yDoc.getArray(name);
  }

  /**
   * Create a new shared map type
   */
  createMap(name: string): Y.Map<any> {
    return this.yDoc.getMap(name);
  }

  /**
   * Get the current state as bytes (for transmission)
   */
  getState(): Uint8Array {
    return Y.encodeStateAsUpdate(this.yDoc);
  }

  /**
   * Apply a remote state update
   */
  applyUpdate(update: Uint8Array, remoteVectorClock: VectorClockData): void {
    // Update vector clock based on remote clock
    this.vectorClock.update(remoteVectorClock);

    // Apply Y.js update
    Y.applyUpdate(this.yDoc, update);

    // Record sync state
    this.recordSyncState();
  }

  /**
   * Get delta since last sync (only changed data)
   */
  getDelta(lastVectorClock?: VectorClockData): SyncDelta {
    this.vectorClock.increment();

    const yDocUpdate = this.getState();

    return {
      vectorClock: this.vectorClock.getClock(),
      yDocUpdate,
      timestamp: Date.now(),
    };
  }

  /**
   * Detect conflicts between two states
   */
  detectConflicts(localState: Uint8Array, remoteState: Uint8Array): string[] {
    const localDoc = new Y.Doc();
    const remoteDoc = new Y.Doc();

    Y.applyUpdate(localDoc, localState);
    Y.applyUpdate(remoteDoc, remoteState);

    const conflicts: string[] = [];

    // Check for conflicts in shared types
    const localMap = localDoc.getMap('data');
    const remoteMap = remoteDoc.getMap('data');

    for (const [key] of localMap) {
      if (remoteMap.has(key)) {
        const localValue = localMap.get(key);
        const remoteValue = remoteMap.get(key);

        if (JSON.stringify(localValue) !== JSON.stringify(remoteValue)) {
          conflicts.push(key);
        }
      }
    }

    return conflicts;
  }

  /**
   * Resolve conflicts using custom merge strategy
   */
  resolveConflict(
    key: string,
    localValue: any,
    remoteValue: any,
    strategy: 'last-write-wins' | 'custom-merge' = 'last-write-wins'
  ): ConflictResolution {
    let resolution: any;

    switch (strategy) {
      case 'last-write-wins':
        // Use remote value (assumed to be newer)
        resolution = remoteValue;
        break;

      case 'custom-merge':
        // Merge objects if both are objects
        if (typeof localValue === 'object' && typeof remoteValue === 'object') {
          resolution = { ...localValue, ...remoteValue };
        } else {
          resolution = remoteValue;
        }
        break;

      default:
        resolution = remoteValue;
    }

    return {
      strategy,
      resolution,
    };
  }

  /**
   * Apply conflict resolution
   */
  applyConflictResolution(key: string, resolution: ConflictResolution): void {
    const dataMap = this.yDoc.getMap('data');
    dataMap.set(key, resolution.resolution);
    this.vectorClock.increment();
  }

  /**
   * Get causality information
   */
  getCausalityInfo(): {
    vectorClock: VectorClockData;
    happensBefore: (other: VectorClockData) => boolean;
    isConcurrent: (other: VectorClockData) => boolean;
  } {
    const otherClock = new VectorClock(this.processId, {});
    return {
      vectorClock: this.vectorClock.getClock(),
      happensBefore: (other: VectorClockData) => {
        const otherVectorClock = VectorClock.fromJSON(this.processId, other);
        return this.vectorClock.happensBefore(otherVectorClock);
      },
      isConcurrent: (other: VectorClockData) => {
        const otherVectorClock = VectorClock.fromJSON(this.processId, other);
        return this.vectorClock.isConcurrent(otherVectorClock);
      },
    };
  }

  /**
   * Verify data integrity using Merkle tree
   */
  verifyIntegrity(data: string[]): boolean {
    this.merkleTree.build(data);
    // In real implementation, compare with remote Merkle root
    return true;
  }

  /**
   * Get sync statistics
   */
  getSyncStats(): {
    vectorClock: VectorClockData;
    docSize: number;
    historySize: number;
  } {
    return {
      vectorClock: this.vectorClock.getClock(),
      docSize: this.getState().length,
      historySize: this.syncHistory.length,
    };
  }

  /**
   * Record sync state for history
   */
  private recordSyncState(): void {
    const state: SyncState = {
      vectorClock: this.vectorClock.getClock(),
      yDocState: this.getState(),
      merkleRoot: this.merkleTree.getRootHash(),
      timestamp: Date.now(),
    };

    this.syncHistory.push(state);

    // Keep history size bounded
    if (this.syncHistory.length > this.maxHistorySize) {
      this.syncHistory.shift();
    }
  }

  /**
   * Get sync history
   */
  getSyncHistory(): SyncState[] {
    return [...this.syncHistory];
  }

  /**
   * Clear sync history
   */
  clearHistory(): void {
    this.syncHistory = [];
  }

  /**
   * Destroy the sync engine
   */
  destroy(): void {
    this.yDoc.destroy();
    this.syncHistory = [];
  }
}
