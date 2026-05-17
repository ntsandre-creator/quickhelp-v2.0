import { CRDTSyncEngine, SyncDelta, VectorClockData } from './crdt-sync-engine';
import { EventEmitter } from 'events';

/**
 * Enhanced Sync Service
 * 
 * High-level API for CRDT-based synchronization.
 * Manages multiple sync engines for different data types.
 * Handles network communication and conflict resolution.
 */

export interface SyncConfig {
  maxRetries: number;
  retryDelayMs: number;
  syncIntervalMs: number;
  enableMerkleVerification: boolean;
}

export interface PeerInfo {
  peerId: string;
  vectorClock: VectorClockData;
  lastSyncTime: number;
  syncState: 'synced' | 'syncing' | 'failed';
}

export class EnhancedSyncService extends EventEmitter {
  private engines: Map<string, CRDTSyncEngine> = new Map();
  private peers: Map<string, PeerInfo> = new Map();
  private config: SyncConfig;
  private syncInterval: NodeJS.Timeout | null = null;
  private isSyncing = false;

  constructor(
    private processId: string,
    config: Partial<SyncConfig> = {}
  ) {
    super();

    this.config = {
      maxRetries: 3,
      retryDelayMs: 1000,
      syncIntervalMs: 30000,
      enableMerkleVerification: true,
      ...config,
    };
  }

  /**
   * Create or get a sync engine for a data type
   */
  getEngine(dataType: string): CRDTSyncEngine {
    if (!this.engines.has(dataType)) {
      const engine = new CRDTSyncEngine(`${this.processId}_${dataType}`);
      this.engines.set(dataType, engine);
      this.emit('engine-created', { dataType });
    }
    return this.engines.get(dataType)!;
  }

  /**
   * Start periodic synchronization
   */
  startSync(): void {
    if (this.syncInterval) {
      return;
    }

    this.syncInterval = setInterval(() => {
      this.syncAll();
    }, this.config.syncIntervalMs);

    this.emit('sync-started');
  }

  /**
   * Stop periodic synchronization
   */
  stopSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    this.emit('sync-stopped');
  }

  /**
   * Sync all engines
   */
  private async syncAll(): Promise<void> {
    if (this.isSyncing) {
      return;
    }

    this.isSyncing = true;
    try {
      for (const [dataType, engine] of this.engines) {
        await this.syncEngine(dataType, engine);
      }
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Sync a specific engine with all peers
   */
  private async syncEngine(dataType: string, engine: CRDTSyncEngine): Promise<void> {
    for (const [peerId, peerInfo] of this.peers) {
      try {
        await this.syncWithPeer(dataType, engine, peerId, peerInfo);
      } catch (error) {
        this.emit('sync-error', { dataType, peerId, error });
      }
    }
  }

  /**
   * Sync with a specific peer
   */
  private async syncWithPeer(
    dataType: string,
    engine: CRDTSyncEngine,
    peerId: string,
    peerInfo: PeerInfo
  ): Promise<void> {
    peerInfo.syncState = 'syncing';

    try {
      // Get delta since last sync
      const delta = engine.getDelta(peerInfo.vectorClock);

      // Send delta to peer (in real implementation, this would be network call)
      await this.sendDelta(peerId, dataType, delta);

      // Update peer info
      peerInfo.vectorClock = delta.vectorClock;
      peerInfo.lastSyncTime = Date.now();
      peerInfo.syncState = 'synced';

      this.emit('sync-success', { dataType, peerId });
    } catch (error) {
      peerInfo.syncState = 'failed';
      throw error;
    }
  }

  /**
   * Receive and apply a delta from a peer
   */
  async receiveDelta(peerId: string, dataType: string, delta: SyncDelta): Promise<void> {
    const engine = this.getEngine(dataType);

    try {
      // Check for conflicts
      const conflicts = engine.detectConflicts(engine.getState(), delta.yDocUpdate);

      if (conflicts.length > 0) {
        this.emit('conflict-detected', { dataType, peerId, conflicts });

        // Resolve conflicts
        for (const conflictKey of conflicts) {
          const resolution = engine.resolveConflict(
            conflictKey,
            null,
            null,
            'last-write-wins'
          );
          engine.applyConflictResolution(conflictKey, resolution);
        }
      }

      // Apply the update
      engine.applyUpdate(delta.yDocUpdate, delta.vectorClock);

      // Update peer info
      const peerInfo = this.peers.get(peerId);
      if (peerInfo) {
        peerInfo.vectorClock = delta.vectorClock;
        peerInfo.lastSyncTime = Date.now();
      }

      this.emit('delta-applied', { dataType, peerId });
    } catch (error) {
      this.emit('delta-error', { dataType, peerId, error });
      throw error;
    }
  }

  /**
   * Register a peer for synchronization
   */
  registerPeer(peerId: string): void {
    if (!this.peers.has(peerId)) {
      this.peers.set(peerId, {
        peerId,
        vectorClock: {},
        lastSyncTime: 0,
        syncState: 'synced',
      });
      this.emit('peer-registered', { peerId });
    }
  }

  /**
   * Unregister a peer
   */
  unregisterPeer(peerId: string): void {
    this.peers.delete(peerId);
    this.emit('peer-unregistered', { peerId });
  }

  /**
   * Get peer information
   */
  getPeerInfo(peerId: string): PeerInfo | null {
    return this.peers.get(peerId) || null;
  }

  /**
   * Get all peers
   */
  getAllPeers(): PeerInfo[] {
    return Array.from(this.peers.values());
  }

  /**
   * Send delta to peer (stub - implement with actual network)
   */
  private async sendDelta(peerId: string, dataType: string, delta: SyncDelta): Promise<void> {
    // In real implementation, this would send data over network
    // For now, just emit event
    this.emit('delta-sent', { peerId, dataType, deltaSize: delta.yDocUpdate.length });
  }

  /**
   * Get sync statistics
   */
  getStats(): {
    engines: number;
    peers: number;
    isSyncing: boolean;
    engineStats: Record<string, any>;
  } {
    const engineStats: Record<string, any> = {};

    for (const [dataType, engine] of this.engines) {
      engineStats[dataType] = engine.getSyncStats();
    }

    return {
      engines: this.engines.size,
      peers: this.peers.size,
      isSyncing: this.isSyncing,
      engineStats,
    };
  }

  /**
   * Destroy all engines
   */
  destroy(): void {
    this.stopSync();
    for (const engine of this.engines.values()) {
      engine.destroy();
    }
    this.engines.clear();
    this.peers.clear();
  }
}
