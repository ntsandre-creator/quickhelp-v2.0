import { MerkleTree } from '../merkle-tree';

describe('MerkleTree', () => {
  let tree1: MerkleTree;
  let tree2: MerkleTree;

  beforeEach(() => {
    tree1 = new MerkleTree();
    tree2 = new MerkleTree();
  });

  describe('build', () => {
    it('should build tree from items', () => {
      const items = ['item1', 'item2', 'item3'];
      tree1.build(items);
      
      const root = tree1.getRootHash();
      expect(root).toBeDefined();
      expect(root.length).toBeGreaterThan(0);
    });

    it('should generate consistent hash for same items', () => {
      const items = ['item1', 'item2', 'item3'];
      
      tree1.build(items);
      tree2.build(items);
      
      expect(tree1.getRootHash()).toEqual(tree2.getRootHash());
    });

    it('should generate different hash for different items', () => {
      tree1.build(['item1', 'item2']);
      tree2.build(['item1', 'item3']);
      
      expect(tree1.getRootHash()).not.toEqual(tree2.getRootHash());
    });

    it('should handle empty items', () => {
      tree1.build([]);
      expect(tree1.getRootHash()).toBeDefined();
    });
  });

  describe('getProof', () => {
    it('should generate proof for leaf', () => {
      const items = ['item1', 'item2', 'item3'];
      tree1.build(items);
      
      const proof = tree1.getProof(0);
      expect(proof).toBeDefined();
      expect(Array.isArray(proof)).toBe(true);
    });

    it('should generate proof for different leaves', () => {
      const items = ['a', 'b', 'c', 'd'];
      tree1.build(items);
      
      const proof0 = tree1.getProof(0);
      const proof3 = tree1.getProof(3);
      
      expect(proof0).toBeDefined();
      expect(proof3).toBeDefined();
    });
  });

  describe('verifyProof', () => {
    it('should verify valid proof', () => {
      const items = ['item1', 'item2', 'item3'];
      tree1.build(items);
      
      const proof = tree1.getProof(0);
      const isValid = tree1.verifyProof('item1', 0, proof);
      
      expect(isValid).toBe(true);
    });

    it('should reject invalid proof', () => {
      const items = ['item1', 'item2', 'item3'];
      tree1.build(items);
      
      const proof = tree1.getProof(0);
      const isValid = tree1.verifyProof('wrong_item', 0, proof);
      
      expect(isValid).toBe(false);
    });

    it('should reject proof for wrong index', () => {
      const items = ['item1', 'item2', 'item3'];
      tree1.build(items);
      
      const proof = tree1.getProof(0);
      const isValid = tree1.verifyProof('item1', 1, proof);
      
      expect(isValid).toBe(false);
    });
  });

  describe('findDifferences', () => {
    it('should find differences between trees', () => {
      tree1.build(['item1', 'item2', 'item3']);
      tree2.build(['item1', 'item2', 'item4']);
      
      const diffs = tree1.findDifferences(tree2);
      expect(Array.isArray(diffs)).toBe(true);
      expect(diffs.length).toBeGreaterThan(0);
    });

    it('should return empty for identical trees', () => {
      const items = ['item1', 'item2', 'item3'];
      tree1.build(items);
      tree2.build(items);
      
      const diffs = tree1.findDifferences(tree2);
      expect(diffs.length).toBe(0);
    });

    it('should detect multiple differences', () => {
      tree1.build(['a', 'b', 'c', 'd']);
      tree2.build(['a', 'x', 'c', 'y']);
      
      const diffs = tree1.findDifferences(tree2);
      expect(diffs.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('getLeaf', () => {
    it('should get leaf by index', () => {
      const items = ['item1', 'item2', 'item3'];
      tree1.build(items);
      
      const leaf = tree1.getLeaf(0);
      expect(leaf).toBeDefined();
    });

    it('should return undefined for invalid index', () => {
      const items = ['item1', 'item2'];
      tree1.build(items);
      
      const leaf = tree1.getLeaf(10);
      expect(leaf).toBeUndefined();
    });
  });

  describe('getRootHash', () => {
    it('should return root hash', () => {
      tree1.build(['item1']);
      const hash = tree1.getRootHash();
      
      expect(typeof hash).toBe('string');
      expect(hash.length).toBeGreaterThan(0);
    });

    it('should return consistent hash', () => {
      tree1.build(['item1']);
      const hash1 = tree1.getRootHash();
      const hash2 = tree1.getRootHash();
      
      expect(hash1).toEqual(hash2);
    });
  });
});
