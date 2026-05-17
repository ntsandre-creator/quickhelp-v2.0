/**
 * QuickHelp Local Escrow Service - P2P Escrow Management
 * Manages secure transactions between peers without central authority
 */

export interface ReleaseCondition {
  type: 'buyer-approval' | 'time-based' | 'community-vote';
  value?: any;
  met: boolean;
}

export interface Escrow {
  id: string;
  buyerId: string;
  sellerId: string;
  taskId: string;
  amount: number;
  status: 'locked' | 'released' | 'refunded' | 'disputed';
  releaseConditions: ReleaseCondition[];
  createdDate: Date;
  resolvedDate?: Date;
  dispute?: DisputeRecord;
}

export interface DisputeRecord {
  id: string;
  initiatedBy: string;
  reason: string;
  evidence: string[];
  status: 'open' | 'resolved';
  resolution?: 'refund' | 'release' | 'split';
  votes?: VoteRecord[];
  createdDate: Date;
  resolvedDate?: Date;
}

export interface VoteRecord {
  voterId: string;
  vote: 'refund' | 'release' | 'split';
  timestamp: Date;
}

export class LocalEscrowService {
  private escrows: Map<string, Escrow> = new Map();
  private disputes: Map<string, DisputeRecord> = new Map();

  /**
   * Create new escrow
   */
  createEscrow(
    buyerId: string,
    sellerId: string,
    taskId: string,
    amount: number
  ): Escrow {
    const escrowId = this.generateEscrowId();

    const escrow: Escrow = {
      id: escrowId,
      buyerId,
      sellerId,
      taskId,
      amount,
      status: 'locked',
      releaseConditions: [
        {
          type: 'buyer-approval',
          met: false,
        },
      ],
      createdDate: new Date(),
    };

    this.escrows.set(escrowId, escrow);
    return escrow;
  }

  /**
   * Get escrow by ID
   */
  getEscrow(escrowId: string): Escrow | null {
    return this.escrows.get(escrowId) || null;
  }

  /**
   * Approve escrow release (buyer approval)
   */
  approveRelease(escrowId: string, buyerId: string): void {
    const escrow = this.escrows.get(escrowId);
    if (!escrow) {
      throw new Error('Escrow not found');
    }

    if (escrow.buyerId !== buyerId) {
      throw new Error('Only buyer can approve release');
    }

    if (escrow.status !== 'locked') {
      throw new Error('Escrow is not locked');
    }

    // Mark buyer approval condition as met
    const approvalCondition = escrow.releaseConditions.find(
      (c) => c.type === 'buyer-approval'
    );
    if (approvalCondition) {
      approvalCondition.met = true;
    }

    // Check if all conditions are met
    if (this.areAllConditionsMet(escrow)) {
      escrow.status = 'released';
      escrow.resolvedDate = new Date();
    }
  }

  /**
   * Request refund (initiate dispute)
   */
  requestRefund(escrowId: string, initiatedBy: string, reason: string): DisputeRecord {
    const escrow = this.escrows.get(escrowId);
    if (!escrow) {
      throw new Error('Escrow not found');
    }

    if (escrow.status !== 'locked') {
      throw new Error('Can only dispute locked escrow');
    }

    const disputeId = this.generateDisputeId();
    const dispute: DisputeRecord = {
      id: disputeId,
      initiatedBy,
      reason,
      evidence: [],
      status: 'open',
      votes: [],
      createdDate: new Date(),
    };

    this.disputes.set(disputeId, dispute);
    escrow.dispute = dispute;
    escrow.status = 'disputed';

    return dispute;
  }

  /**
   * Add evidence to dispute
   */
  addEvidence(disputeId: string, userId: string, evidence: string): void {
    const dispute = this.disputes.get(disputeId);
    if (!dispute) {
      throw new Error('Dispute not found');
    }

    if (dispute.status !== 'open') {
      throw new Error('Dispute is not open');
    }

    dispute.evidence.push(`${userId}: ${evidence}`);
  }

  /**
   * Vote on dispute resolution
   */
  voteOnDispute(
    disputeId: string,
    voterId: string,
    vote: 'refund' | 'release' | 'split'
  ): void {
    const dispute = this.disputes.get(disputeId);
    if (!dispute) {
      throw new Error('Dispute not found');
    }

    if (dispute.status !== 'open') {
      throw new Error('Dispute is not open');
    }

    // Check if voter already voted
    if (dispute.votes?.some((v) => v.voterId === voterId)) {
      throw new Error('Voter has already voted');
    }

    dispute.votes?.push({
      voterId,
      vote,
      timestamp: new Date(),
    });

    // Check if consensus reached (simple majority)
    if (dispute.votes && dispute.votes.length >= 3) {
      this.resolveDispute(disputeId);
    }
  }

  /**
   * Resolve dispute based on votes
   */
  private resolveDispute(disputeId: string): void {
    const dispute = this.disputes.get(disputeId);
    if (!dispute || !dispute.votes) {
      return;
    }

    // Count votes
    const voteCounts = {
      refund: 0,
      release: 0,
      split: 0,
    };

    dispute.votes.forEach((v) => {
      voteCounts[v.vote]++;
    });

    // Determine majority
    let resolution: 'refund' | 'release' | 'split' = 'split';
    const maxVotes = Math.max(voteCounts.refund, voteCounts.release, voteCounts.split);

    if (voteCounts.refund === maxVotes) {
      resolution = 'refund';
    } else if (voteCounts.release === maxVotes) {
      resolution = 'release';
    }

    dispute.resolution = resolution;
    dispute.status = 'resolved';
    dispute.resolvedDate = new Date();

    // Update escrow based on resolution
    const escrow = Array.from(this.escrows.values()).find(
      (e) => e.dispute?.id === disputeId
    );
    if (escrow) {
      if (resolution === 'refund') {
        escrow.status = 'refunded';
      } else if (resolution === 'release') {
        escrow.status = 'released';
      } else {
        // Split: half to each party
        escrow.status = 'released'; // Mark as partially released
      }
      escrow.resolvedDate = new Date();
    }
  }

  /**
   * Check if all conditions are met
   */
  private areAllConditionsMet(escrow: Escrow): boolean {
    return escrow.releaseConditions.every((c) => c.met);
  }

  /**
   * Get escrow statistics
   */
  getStatistics(): {
    totalEscrows: number;
    lockedAmount: number;
    releasedAmount: number;
    refundedAmount: number;
    disputeRate: number;
  } {
    const escrows = Array.from(this.escrows.values());
    const locked = escrows.filter((e) => e.status === 'locked');
    const released = escrows.filter((e) => e.status === 'released');
    const refunded = escrows.filter((e) => e.status === 'refunded');
    const disputed = escrows.filter((e) => e.status === 'disputed');

    return {
      totalEscrows: escrows.length,
      lockedAmount: locked.reduce((sum, e) => sum + e.amount, 0),
      releasedAmount: released.reduce((sum, e) => sum + e.amount, 0),
      refundedAmount: refunded.reduce((sum, e) => sum + e.amount, 0),
      disputeRate: escrows.length > 0 ? disputed.length / escrows.length : 0,
    };
  }

  /**
   * Get user's escrows
   */
  getUserEscrows(userId: string): Escrow[] {
    return Array.from(this.escrows.values()).filter(
      (e) => e.buyerId === userId || e.sellerId === userId
    );
  }

  /**
   * Generate unique escrow ID
   */
  private generateEscrowId(): string {
    return `esc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate unique dispute ID
   */
  private generateDisputeId(): string {
    return `dis_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
