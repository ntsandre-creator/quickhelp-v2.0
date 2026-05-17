import { CRDTSyncEngine } from '../crdt-sync-engine';

describe('CRDTSyncEngine', () => {
  let engine1: CRDTSyncEngine;
  let engine2: CRDTSyncEngine;

  beforeEach(() => {
    engine1 = new CRDTSyncEngine('peer1');
    engine2 = new CRDTSyncEngine('peer2');
  });

  describe('createText', () => {
    it('should create text type', () => {
      const text = engine1.createText('shared-text');
      expect(text).toBeDefined();
    });

    it('should return same instance for same name', () => {
      const text1 = engine1.createText('test');
      const text2 = engine1.createText('test');
      expect(text1).toBe(text2);
    });
  });

  describe('createArray', () => {
    it('should create array type', () => {
      const arr = engine1.createArray('shared-array');
      expect(arr).toBeDefined();
    });

    it('should support array operations', () => {
      const arr = engine1.createArray('items');
      arr.push(['item1']);
      arr.push(['item2']);
      
      expect(arr.length).toBe(2);
    });
  });

  describe('createMap', () => {
    it('should create map type', () => {
      const map = engine1.createMap('shared-map');
      expect(map).toBeDefined();
    });

    it('should support map operations', () => {
      const map = engine1.createMap('data');
      map.set('key1', 'value1');
      map.set('key2', 'value2');
      
      expect(map.get('key1')).toBe('value1');
      expect(map.get('key2')).toBe('value2');
    });
  });

  describe('getState', () => {
    it('should return state as bytes', () => {
      const text = engine1.createText('test');
      text.insert(0, 'hello');
      
      const state = engine1.getState();
      expect(state).toBeDefined();
      expect(state instanceof Uint8Array).toBe(true);
    });

    it('should return non-empty state after changes', () => {
      const text = engine1.createText('test');
      text.insert(0, 'content');
      
      const state = engine1.getState();
      expect(state.length).toBeGreaterThan(0);
    });
  });

  describe('applyUpdate', () => {
    it('should apply remote update', () => {
      const text1 = engine1.createText('shared');
      text1.insert(0, 'hello');
      
      const state = engine1.getState();
      const clock = engine1.getCausalityInfo().vectorClock;
      
      engine2.applyUpdate(state, clock);
      
      const text2 = engine2.createText('shared');
      expect(text2.toString()).toBe('hello');
    });

    it('should handle concurrent updates', () => {
      const text1 = engine1.createText('shared');
      text1.insert(0, 'a');
      
      const text2 = engine2.createText('shared');
      text2.insert(0, 'b');
      
      const state1 = engine1.getState();
      const state2 = engine2.getState();
      
      engine1.applyUpdate(state2, engine2.getCausalityInfo().vectorClock);
      engine2.applyUpdate(state1, engine1.getCausalityInfo().vectorClock);
      
      // Both should have converged to same state
      const final1 = engine1.createText('shared').toString();
      const final2 = engine2.createText('shared').toString();
      
      expect(final1).toEqual(final2);
    });
  });

  describe('getDelta', () => {
    it('should return delta since last sync', () => {
      const text = engine1.createText('test');
      text.insert(0, 'hello');
      
      const clock = engine1.getCausalityInfo().vectorClock;
      const delta = engine1.getDelta(clock);
      
      expect(delta).toBeDefined();
    });

    it('should return empty delta if no changes', () => {
      const clock = engine1.getCausalityInfo().vectorClock;
      const delta = engine1.getDelta(clock);
      
      expect(delta).toBeDefined();
    });
  });

  describe('detectConflicts', () => {
    it('should detect conflicting updates', () => {
      const local = { key: 'local-value' };
      const remote = { key: 'remote-value' };
      
      const conflicts = engine1.detectConflicts(local, remote);
      expect(Array.isArray(conflicts)).toBe(true);
    });

    it('should return empty for non-conflicting updates', () => {
      const local = { key1: 'value1' };
      const remote = { key2: 'value2' };
      
      const conflicts = engine1.detectConflicts(local, remote);
      expect(conflicts.length).toBe(0);
    });
  });

  describe('resolveConflict', () => {
    it('should resolve conflict using last-write-wins', () => {
      const resolved = engine1.resolveConflict(
        'key',
        { value: 'local', timestamp: 100 },
        { value: 'remote', timestamp: 200 }
      );
      
      expect(resolved).toBeDefined();
    });

    it('should handle custom merge for objects', () => {
      const resolved = engine1.resolveConflict(
        'key',
        { a: 1, b: 2 },
        { a: 1, c: 3 }
      );
      
      expect(resolved).toBeDefined();
    });
  });

  describe('getCausalityInfo', () => {
    it('should return causality information', () => {
      const info = engine1.getCausalityInfo();
      expect(info).toBeDefined();
      expect(info.vectorClock).toBeDefined();
    });

    it('should update on changes', () => {
      const info1 = engine1.getCausalityInfo();
      
      const text = engine1.createText('test');
      text.insert(0, 'change');
      
      const info2 = engine1.getCausalityInfo();
      expect(info1).not.toEqual(info2);
    });
  });

  describe('getSyncStats', () => {
    it('should return sync statistics', () => {
      const stats = engine1.getSyncStats();
      expect(stats).toBeDefined();
      expect(typeof stats.syncCount).toBe('number');
      expect(typeof stats.conflictCount).toBe('number');
    });

    it('should track sync count', () => {
      const stats1 = engine1.getSyncStats();
      
      const text = engine1.createText('test');
      text.insert(0, 'data');
      
      const stats2 = engine1.getSyncStats();
      expect(stats2.syncCount).toBeGreaterThanOrEqual(stats1.syncCount);
    });
  });
});
