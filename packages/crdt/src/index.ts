export { VectorClock, type VectorClockData } from './vector-clock';
export { MerkleTree, type MerkleNode } from './merkle-tree';
export {
  CRDTSyncEngine,
  type SyncState,
  type SyncDelta,
  type ConflictResolution,
} from './crdt-sync-engine';
export {
  EnhancedSyncService,
  type SyncConfig,
  type PeerInfo,
} from './enhanced-sync-service';
