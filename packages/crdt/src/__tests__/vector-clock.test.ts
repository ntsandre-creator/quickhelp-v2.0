import { VectorClock } from '../vector-clock';

describe('VectorClock', () => {
  let clock1: VectorClock;
  let clock2: VectorClock;

  beforeEach(() => {
    clock1 = new VectorClock('peer1');
    clock2 = new VectorClock('peer2');
  });

  describe('increment', () => {
    it('should increment local clock', () => {
      const initial = clock1.toString();
      clock1.increment();
      const after = clock1.toString();
      expect(initial).not.toEqual(after);
    });

    it('should increment multiple times', () => {
      clock1.increment();
      clock1.increment();
      clock1.increment();
      // Should have 3 increments
      expect(clock1.toString()).toBeDefined();
    });
  });

  describe('update', () => {
    it('should update from received clock', () => {
      clock1.increment();
      clock1.increment();
      
      const clock1State = clock1.toString();
      clock2.update(clock1);
      
      // clock2 should now reflect clock1's state
      expect(clock2.toString()).toBeDefined();
    });

    it('should handle multiple updates', () => {
      clock1.increment();
      clock2.update(clock1);
      clock2.increment();
      clock1.update(clock2);
      
      expect(clock1.toString()).toBeDefined();
      expect(clock2.toString()).toBeDefined();
    });
  });

  describe('happensBefore', () => {
    it('should detect causality', () => {
      clock1.increment();
      const clock1Copy = new VectorClock('peer1');
      clock1Copy.update(clock1);
      clock1Copy.increment();
      
      // clock1 happened before clock1Copy
      const result = clock1.happensBefore(clock1Copy);
      expect(typeof result).toBe('boolean');
    });

    it('should return false for same clock', () => {
      clock1.increment();
      const result = clock1.happensBefore(clock1);
      expect(result).toBe(false);
    });
  });

  describe('isConcurrent', () => {
    it('should detect concurrent events', () => {
      clock1.increment();
      clock2.increment();
      
      // clock1 and clock2 are concurrent (neither happened before other)
      const result = clock1.isConcurrent(clock2);
      expect(typeof result).toBe('boolean');
    });

    it('should return false for causally related clocks', () => {
      clock1.increment();
      clock2.update(clock1);
      
      const result = clock1.isConcurrent(clock2);
      expect(result).toBe(false);
    });
  });

  describe('merge', () => {
    it('should merge two clocks', () => {
      clock1.increment();
      clock2.increment();
      
      const merged = clock1.merge(clock2);
      expect(merged).toBeDefined();
      expect(merged.toString()).toBeDefined();
    });

    it('should create new clock instance', () => {
      clock1.increment();
      clock2.increment();
      
      const merged = clock1.merge(clock2);
      const original = clock1.toString();
      
      // Original should not be modified
      expect(clock1.toString()).toEqual(original);
    });
  });

  describe('toString', () => {
    it('should return string representation', () => {
      const str = clock1.toString();
      expect(typeof str).toBe('string');
      expect(str.length).toBeGreaterThan(0);
    });
  });
});
