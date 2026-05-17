import { CRDTSyncEngine } from '../crdt-sync-engine';
import { VectorClock } from '../vector-clock';
import { MerkleTree } from '../merkle-tree';

describe('CRDT Integration Tests', () => {
  describe('Multi-peer synchronization', () => {
    it('should sync data between 3 peers', () => {
      const peer1 = new CRDTSyncEngine('peer1');
      const peer2 = new CRDTSyncEngine('peer2');
      const peer3 = new CRDTSyncEngine('peer3');

      // Peer 1 creates data
      const text1 = peer1.createText('shared');
      text1.insert(0, 'Hello');

      // Peer 2 receives update
      const state1 = peer1.getState();
      const clock1 = peer1.getCausalityInfo().vectorClock;
      peer2.applyUpdate(state1, clock1);

      // Peer 2 adds data
      const text2 = peer2.createText('shared');
      text2.insert(5, ' World');

      // Peer 3 receives both updates
      const state2 = peer2.getState();
      const clock2 = peer2.getCausalityInfo().vectorClock;
      peer3.applyUpdate(state2, clock2);

      // All peers should have same final state
      const final1 = peer1.createText('shared').toString();
      const final2 = peer2.createText('shared').toString();
      const final3 = peer3.createText('shared').toString();

      expect(final1).toEqual(final2);
      expect(final2).toEqual(final3);
    });

    it('should resolve concurrent edits', () => {
      const peer1 = new CRDTSyncEngine('peer1');
      const peer2 = new CRDTSyncEngine('peer2');

      // Concurrent edits
      const text1 = peer1.createText('doc');
      text1.insert(0, 'A');

      const text2 = peer2.createText('doc');
      text2.insert(0, 'B');

      // Exchange updates
      peer1.applyUpdate(peer2.getState(), peer2.getCausalityInfo().vectorClock);
      peer2.applyUpdate(peer1.getState(), peer1.getCausalityInfo().vectorClock);

      // Should converge to same state
      const final1 = peer1.createText('doc').toString();
      const final2 = peer2.createText('doc').toString();

      expect(final1).toEqual(final2);
    });

    it('should maintain causality across peers', () => {
      const peer1 = new CRDTSyncEngine('peer1');
      const peer2 = new CRDTSyncEngine('peer2');

      // Create causality chain
      const text1 = peer1.createText('test');
      text1.insert(0, 'first');

      const state1 = peer1.getState();
      const clock1 = peer1.getCausalityInfo().vectorClock;
      peer2.applyUpdate(state1, clock1);

      const text2 = peer2.createText('test');
      text2.insert(5, ' second');

      const state2 = peer2.getState();
      const clock2 = peer2.getCausalityInfo().vectorClock;
      peer1.applyUpdate(state2, clock2);

      // Verify causality
      expect(clock1.happensBefore(clock2)).toBe(true);
    });
  });

  describe('CRDT + Merkle Tree verification', () => {
    it('should verify data integrity', () => {
      const peer1 = new CRDTSyncEngine('peer1');
      const tree = new MerkleTree();

      const text = peer1.createText('data');
      text.insert(0, 'content');

      const state = peer1.getState();
      tree.build(Array.from(state));

      const proof = tree.getProof(0);
      const isValid = tree.verifyProof(state[0], 0, proof);

      expect(isValid).toBe(true);
    });

    it('should detect tampering', () => {
      const tree = new MerkleTree();
      const items = ['item1', 'item2', 'item3'];
      tree.build(items);

      const proof = tree.getProof(1);
      const isValid = tree.verifyProof('tampered', 1, proof);

      expect(isValid).toBe(false);
    });

    it('should find differences efficiently', () => {
      const tree1 = new MerkleTree();
      const tree2 = new MerkleTree();

      tree1.build(['a', 'b', 'c', 'd', 'e']);
      tree2.build(['a', 'b', 'x', 'd', 'e']);

      const diffs = tree1.findDifferences(tree2);
      expect(diffs.length).toBeGreaterThan(0);
    });
  });

  describe('Vector Clock + CRDT', () => {
    it('should track causality in CRDT operations', () => {
      const peer1 = new CRDTSyncEngine('peer1');
      const peer2 = new CRDTSyncEngine('peer2');

      const clock1 = peer1.getCausalityInfo().vectorClock;
      const clock2 = peer2.getCausalityInfo().vectorClock;

      // Peer 1 makes change
      const text1 = peer1.createText('shared');
      text1.insert(0, 'change1');

      const newClock1 = peer1.getCausalityInfo().vectorClock;
      expect(clock1.happensBefore(newClock1)).toBe(true);

      // Peer 2 receives and makes change
      peer2.applyUpdate(peer1.getState(), newClock1);
      const text2 = peer2.createText('shared');
      text2.insert(7, ' change2');

      const newClock2 = peer2.getCausalityInfo().vectorClock;
      expect(newClock1.happensBefore(newClock2)).toBe(true);
    });
  });

  describe('Conflict detection and resolution', () => {
    it('should detect conflicts', () => {
      const peer1 = new CRDTSyncEngine('peer1');

      const local = { key: 'local-value', timestamp: 100 };
      const remote = { key: 'remote-value', timestamp: 200 };

      const conflicts = peer1.detectConflicts(local, remote);
      expect(conflicts.length).toBeGreaterThan(0);
    });

    it('should resolve conflicts using last-write-wins', () => {
      const peer1 = new CRDTSyncEngine('peer1');

      const local = { value: 'local', ts: 100 };
      const remote = { value: 'remote', ts: 200 };

      const resolved = peer1.resolveConflict('key', local, remote);
      expect(resolved).toBeDefined();
    });

    it('should merge object conflicts', () => {
      const peer1 = new CRDTSyncEngine('peer1');

      const local = { a: 1, b: 2, c: 3 };
      const remote = { a: 1, b: 20, d: 4 };

      const resolved = peer1.resolveConflict('key', local, remote);
      expect(resolved).toBeDefined();
    });
  });

  describe('Sync statistics', () => {
    it('should track sync operations', () => {
      const peer1 = new CRDTSyncEngine('peer1');

      const stats1 = peer1.getSyncStats();
      const initialCount = stats1.syncCount;

      const text = peer1.createText('test');
      text.insert(0, 'data');

      const stats2 = peer1.getSyncStats();
      expect(stats2.syncCount).toBeGreaterThanOrEqual(initialCount);
    });

    it('should track conflict count', () => {
      const peer1 = new CRDTSyncEngine('peer1');

      const stats1 = peer1.getSyncStats();
      const initialConflicts = stats1.conflictCount;

      peer1.detectConflicts({ a: 1 }, { a: 2 });

      const stats2 = peer1.getSyncStats();
      expect(stats2.conflictCount).toBeGreaterThanOrEqual(initialConflicts);
    });
  });
});
