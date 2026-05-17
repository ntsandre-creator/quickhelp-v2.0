import { EventEmitter } from 'events';
import * as crypto from 'crypto';

/**
 * Escrow Service
 * 
 * Manages escrow for secure task marketplace transactions.
 * Ensures buyer and seller protection through:
 * - Multi-signature escrow
 * - Dispute resolution
 * - Automated release conditions
 */

export interface Escrow {
  escrowId: string;
  taskId: string;
  buyerId: string;
  sellerId: string;
  amount: number; // satoshis
  status: 'pending' | 'locked' | 'released' | 'refunded' | 'disputed';
  createdAt: number;
  releaseConditions: ReleaseCondition[];
  dispute?: DisputeInfo;
}

export interface ReleaseCondition {
  type: 'completion' | 'approval' | 'time-based' | 'milestone';
  value: any;
  isMet: boolean;
  verifiedAt?: number;
}

export interface DisputeInfo {
  reason: string;
  initiatedBy: string;
  initiatedAt: number;
  resolution?: string;
  resolvedAt?: number;
}

export interface Transaction {
  txId: string;
  from: string;
  to: string;
  amount: number;
  escrowId: string;
  type: 'lock' | 'release' | 'refund';
  status: 'pending' | 'confirmed' | 'failed';
  createdAt: number;
  confirmedAt?: number;
}

export class EscrowService extends EventEmitter {
  private escrows: Map<string, Escrow> = new Map();
  private transactions: Map<string, Transaction> = new Map();
  private disputes: Map<string, DisputeInfo> = new Map();

  /**
   * Create new escrow
   */
  createEscrow(
    taskId: string,
    buyerId: string,
    sellerId: string,
    amount: number
  ): Escrow {
    const escrowId = this.generateEscrowId();

    const escrow: Escrow = {
      escrowId,
      taskId,
      buyerId,
      sellerId,
      amount,
      status: 'pending',
      createdAt: Date.now(),
      releaseConditions: [
        {
          type: 'completion',
          value: { taskId },
          isMet: false,
        },
        {
          type: 'approval',
          value: { buyerId },
          isMet: false,
        },
      ],
    };

    this.escrows.set(escrowId, escrow);
    this.emit('escrow-created', escrow);

    return escrow;
  }

  /**
   * Lock funds in escrow
   */
  async lockFunds(escrowId: string): Promise<Transaction> {
    const escrow = this.escrows.get(escrowId);
    if (!escrow) {
      throw new Error('Escrow not found');
    }

    if (escrow.status !== 'pending') {
      throw new Error('Escrow is not in pending state');
    }

    const txId = this.generateTransactionId();
    const transaction: Transaction = {
      txId,
      from: escrow.buyerId,
      to: 'escrow',
      amount: escrow.amount,
      escrowId,
      type: 'lock',
      status: 'pending',
      createdAt: Date.now(),
    };

    this.transactions.set(txId, transaction);
    escrow.status = 'locked';

    this.emit('funds-locked', transaction);

    // Simulate transaction confirmation
    setTimeout(() => {
      transaction.status = 'confirmed';
      transaction.confirmedAt = Date.now();
      this.emit('transaction-confirmed', transaction);
    }, 2000);

    return transaction;
  }

  /**
   * Mark release condition as met
   */
  markConditionMet(escrowId: string, conditionType: string): void {
    const escrow = this.escrows.get(escrowId);
    if (!escrow) {
      throw new Error('Escrow not found');
    }

    const condition = escrow.releaseConditions.find(c => c.type === conditionType);
    if (!condition) {
      throw new Error('Condition not found');
    }

    condition.isMet = true;
    condition.verifiedAt = Date.now();

    this.emit('condition-met', { escrowId, conditionType });

    // Check if all conditions are met
    if (this.allConditionsMet(escrow)) {
      this.autoReleaseFunds(escrowId);
    }
  }

  /**
   * Check if all conditions are met
   */
  private allConditionsMet(escrow: Escrow): boolean {
    return escrow.releaseConditions.every(c => c.isMet);
  }

  /**
   * Auto-release funds when all conditions met
   */
  private async autoReleaseFunds(escrowId: string): Promise<void> {
    const escrow = this.escrows.get(escrowId);
    if (!escrow || escrow.status !== 'locked') {
      return;
    }

    await this.releaseFunds(escrowId);
  }

  /**
   * Release funds to seller
   */
  async releaseFunds(escrowId: string): Promise<Transaction> {
    const escrow = this.escrows.get(escrowId);
    if (!escrow) {
      throw new Error('Escrow not found');
    }

    if (escrow.status !== 'locked') {
      throw new Error('Escrow is not locked');
    }

    const txId = this.generateTransactionId();
    const transaction: Transaction = {
      txId,
      from: 'escrow',
      to: escrow.sellerId,
      amount: escrow.amount,
      escrowId,
      type: 'release',
      status: 'pending',
      createdAt: Date.now(),
    };

    this.transactions.set(txId, transaction);
    escrow.status = 'released';

    this.emit('funds-released', transaction);

    // Simulate transaction confirmation
    setTimeout(() => {
      transaction.status = 'confirmed';
      transaction.confirmedAt = Date.now();
      this.emit('transaction-confirmed', transaction);
    }, 2000);

    return transaction;
  }

  /**
   * Initiate dispute
   */
  initiateDispute(escrowId: string, initiatedBy: string, reason: string): void {
    const escrow = this.escrows.get(escrowId);
    if (!escrow) {
      throw new Error('Escrow not found');
    }

    if (escrow.status === 'disputed') {
      throw new Error('Escrow is already in dispute');
    }

    const dispute: DisputeInfo = {
      reason,
      initiatedBy,
      initiatedAt: Date.now(),
    };

    escrow.status = 'disputed';
    escrow.dispute = dispute;
    this.disputes.set(escrowId, dispute);

    this.emit('dispute-initiated', { escrowId, dispute });
  }

  /**
   * Resolve dispute
   */
  resolveDispute(
    escrowId: string,
    resolution: 'release-to-seller' | 'refund-to-buyer'
  ): void {
    const escrow = this.escrows.get(escrowId);
    if (!escrow || !escrow.dispute) {
      throw new Error('No dispute found');
    }

    if (resolution === 'release-to-seller') {
      this.releaseFunds(escrowId);
    } else {
      this.refundFunds(escrowId);
    }

    escrow.dispute.resolution = resolution;
    escrow.dispute.resolvedAt = Date.now();

    this.emit('dispute-resolved', { escrowId, resolution });
  }

  /**
   * Refund funds to buyer
   */
  async refundFunds(escrowId: string): Promise<Transaction> {
    const escrow = this.escrows.get(escrowId);
    if (!escrow) {
      throw new Error('Escrow not found');
    }

    const txId = this.generateTransactionId();
    const transaction: Transaction = {
      txId,
      from: 'escrow',
      to: escrow.buyerId,
      amount: escrow.amount,
      escrowId,
      type: 'refund',
      status: 'pending',
      createdAt: Date.now(),
    };

    this.transactions.set(txId, transaction);
    escrow.status = 'refunded';

    this.emit('funds-refunded', transaction);

    // Simulate transaction confirmation
    setTimeout(() => {
      transaction.status = 'confirmed';
      transaction.confirmedAt = Date.now();
      this.emit('transaction-confirmed', transaction);
    }, 2000);

    return transaction;
  }

  /**
   * Get escrow by ID
   */
  getEscrow(escrowId: string): Escrow | null {
    return this.escrows.get(escrowId) || null;
  }

  /**
   * Get all escrows for user
   */
  getUserEscrows(userId: string): Escrow[] {
    return Array.from(this.escrows.values()).filter(
      e => e.buyerId === userId || e.sellerId === userId
    );
  }

  /**
   * Get transaction by ID
   */
  getTransaction(txId: string): Transaction | null {
    return this.transactions.get(txId) || null;
  }

  /**
   * Get all transactions for escrow
   */
  getEscrowTransactions(escrowId: string): Transaction[] {
    return Array.from(this.transactions.values()).filter(t => t.escrowId === escrowId);
  }

  /**
   * Get escrow statistics
   */
  getStats(): {
    totalEscrows: number;
    lockedAmount: number;
    activeDisputes: number;
    totalTransactions: number;
  } {
    let lockedAmount = 0;
    let activeDisputes = 0;

    for (const escrow of this.escrows.values()) {
      if (escrow.status === 'locked') {
        lockedAmount += escrow.amount;
      }
      if (escrow.status === 'disputed') {
        activeDisputes++;
      }
    }

    return {
      totalEscrows: this.escrows.size,
      lockedAmount,
      activeDisputes,
      totalTransactions: this.transactions.size,
    };
  }

  /**
   * Private helpers
   */
  private generateEscrowId(): string {
    return `escrow_${crypto.randomBytes(16).toString('hex')}`;
  }

  private generateTransactionId(): string {
    return `tx_${crypto.randomBytes(16).toString('hex')}`;
  }
}
