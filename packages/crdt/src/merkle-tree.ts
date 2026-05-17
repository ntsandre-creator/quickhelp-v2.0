import * as crypto from 'crypto';

/**
 * Merkle Tree Implementation
 * 
 * Used for efficient verification of data integrity and synchronization.
 * Allows detecting differences between two datasets without transmitting all data.
 * 
 * Properties:
 * - O(log n) verification time
 * - Efficient delta detection
 * - Tamper detection
 */

export interface MerkleNode {
  hash: string;
  left?: MerkleNode;
  right?: MerkleNode;
  data?: string; // Only for leaf nodes
  index?: number; // Only for leaf nodes
}

export class MerkleTree {
  private root: MerkleNode | null = null;
  private leaves: MerkleNode[] = [];

  /**
   * Build Merkle tree from data items
   */
  build(items: string[]): void {
    if (items.length === 0) {
      this.root = null;
      this.leaves = [];
      return;
    }

    // Create leaf nodes
    this.leaves = items.map((item, index) => ({
      hash: this.hashData(item),
      data: item,
      index,
    }));

    // Build tree bottom-up
    this.root = this.buildTree(this.leaves);
  }

  /**
   * Get the root hash
   */
  getRootHash(): string {
    return this.root?.hash || '';
  }

  /**
   * Get proof for a specific leaf index
   */
  getProof(leafIndex: number): MerkleNode[] {
    if (leafIndex >= this.leaves.length) {
      throw new Error('Leaf index out of bounds');
    }

    const proof: MerkleNode[] = [];
    this.collectProof(this.root, leafIndex, 0, this.leaves.length, proof);
    return proof;
  }

  /**
   * Verify a leaf against a proof
   */
  verifyProof(leafData: string, leafIndex: number, proof: MerkleNode[]): boolean {
    let hash = this.hashData(leafData);
    let left = leafIndex;
    let right = leafIndex + 1;

    for (const proofNode of proof) {
      if (left % 2 === 0) {
        // Proof node is on the right
        hash = this.hashCombined(hash, proofNode.hash);
      } else {
        // Proof node is on the left
        hash = this.hashCombined(proofNode.hash, hash);
      }
      left = Math.floor(left / 2);
      right = Math.ceil(right / 2);
    }

    return hash === this.getRootHash();
  }

  /**
   * Find differences between two Merkle trees
   */
  findDifferences(other: MerkleTree): number[] {
    const differences: number[] = [];
    this.findDifferenceRecursive(this.root, other.root, 0, this.leaves.length, differences);
    return differences;
  }

  /**
   * Get leaf data by index
   */
  getLeaf(index: number): string | null {
    if (index >= this.leaves.length) {
      return null;
    }
    return this.leaves[index].data || null;
  }

  /**
   * Get all leaves
   */
  getLeaves(): string[] {
    return this.leaves.map(leaf => leaf.data || '');
  }

  /**
   * Get tree size (number of leaves)
   */
  getSize(): number {
    return this.leaves.length;
  }

  /**
   * Private helper: Build tree recursively
   */
  private buildTree(nodes: MerkleNode[]): MerkleNode {
    if (nodes.length === 1) {
      return nodes[0];
    }

    const nextLevel: MerkleNode[] = [];
    for (let i = 0; i < nodes.length; i += 2) {
      const left = nodes[i];
      const right = nodes[i + 1] || left; // Duplicate last node if odd number

      const parent: MerkleNode = {
        hash: this.hashCombined(left.hash, right.hash),
        left,
        right,
      };
      nextLevel.push(parent);
    }

    return this.buildTree(nextLevel);
  }

  /**
   * Private helper: Collect proof nodes
   */
  private collectProof(
    node: MerkleNode | undefined,
    leafIndex: number,
    left: number,
    right: number,
    proof: MerkleNode[]
  ): void {
    if (!node || left >= right) {
      return;
    }

    if (right - left === 1) {
      // Leaf node
      return;
    }

    const mid = Math.floor((left + right) / 2);

    if (leafIndex < mid) {
      // Leaf is in left subtree
      if (node.right) {
        proof.push(node.right);
      }
      this.collectProof(node.left, leafIndex, left, mid, proof);
    } else {
      // Leaf is in right subtree
      if (node.left) {
        proof.push(node.left);
      }
      this.collectProof(node.right, leafIndex, mid, right, proof);
    }
  }

  /**
   * Private helper: Find differences recursively
   */
  private findDifferenceRecursive(
    node1: MerkleNode | undefined,
    node2: MerkleNode | undefined,
    left: number,
    right: number,
    differences: number[]
  ): void {
    if (!node1 || !node2) {
      return;
    }

    if (node1.hash === node2.hash) {
      return; // Subtrees are identical
    }

    if (right - left === 1) {
      // Leaf node - found a difference
      differences.push(left);
      return;
    }

    const mid = Math.floor((left + right) / 2);

    // Recursively check left and right subtrees
    this.findDifferenceRecursive(node1.left, node2.left, left, mid, differences);
    this.findDifferenceRecursive(node1.right, node2.right, mid, right, differences);
  }

  /**
   * Private helper: Hash data
   */
  private hashData(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Private helper: Hash combined hashes
   */
  private hashCombined(left: string, right: string): string {
    return crypto.createHash('sha256').update(left + right).digest('hex');
  }
}
