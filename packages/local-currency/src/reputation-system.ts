/**
 * QuickHelp Local Reputation System - P2P Trust & Ratings
 * Manages user reputation without central authority
 */

export interface ReputationRecord {
  id: string;
  fromUserId: string;
  toUserId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  taskId: string;
  timestamp: Date;
}

export interface ReputationScore {
  userId: string;
  totalRatings: number;
  averageRating: number; // 1-5
  trustScore: number; // 0-100
  completedTasks: number;
  cancelledTasks: number;
  disputesWon: number;
  disputesLost: number;
  lastUpdated: Date;
}

export class LocalReputationSystem {
  private reputationRecords: Map<string, ReputationRecord[]> = new Map();
  private reputationScores: Map<string, ReputationScore> = new Map();
  private userStats: Map<
    string,
    {
      completedTasks: number;
      cancelledTasks: number;
      disputesWon: number;
      disputesLost: number;
    }
  > = new Map();

  /**
   * Add reputation rating
   */
  addRating(
    fromUserId: string,
    toUserId: string,
    rating: 1 | 2 | 3 | 4 | 5,
    comment: string,
    taskId: string
  ): ReputationRecord {
    if (rating < 1 || rating > 5) {
      throw new Error('Rating must be between 1 and 5');
    }

    if (fromUserId === toUserId) {
      throw new Error('Cannot rate yourself');
    }

    const record: ReputationRecord = {
      id: this.generateRecordId(),
      fromUserId,
      toUserId,
      rating,
      comment,
      taskId,
      timestamp: new Date(),
    };

    if (!this.reputationRecords.has(toUserId)) {
      this.reputationRecords.set(toUserId, []);
    }

    this.reputationRecords.get(toUserId)?.push(record);

    // Update reputation score
    this.updateReputationScore(toUserId);

    return record;
  }

  /**
   * Get reputation score for user
   */
  getReputationScore(userId: string): ReputationScore {
    if (!this.reputationScores.has(userId)) {
      this.initializeReputationScore(userId);
    }

    return this.reputationScores.get(userId)!;
  }

  /**
   * Get all ratings for user
   */
  getRatings(userId: string): ReputationRecord[] {
    return this.reputationRecords.get(userId) || [];
  }

  /**
   * Record task completion
   */
  recordTaskCompletion(userId: string): void {
    if (!this.userStats.has(userId)) {
      this.userStats.set(userId, {
        completedTasks: 0,
        cancelledTasks: 0,
        disputesWon: 0,
        disputesLost: 0,
      });
    }

    const stats = this.userStats.get(userId)!;
    stats.completedTasks++;
    this.updateReputationScore(userId);
  }

  /**
   * Record task cancellation
   */
  recordTaskCancellation(userId: string): void {
    if (!this.userStats.has(userId)) {
      this.userStats.set(userId, {
        completedTasks: 0,
        cancelledTasks: 0,
        disputesWon: 0,
        disputesLost: 0,
      });
    }

    const stats = this.userStats.get(userId)!;
    stats.cancelledTasks++;
    this.updateReputationScore(userId);
  }

  /**
   * Record dispute win
   */
  recordDisputeWin(userId: string): void {
    if (!this.userStats.has(userId)) {
      this.userStats.set(userId, {
        completedTasks: 0,
        cancelledTasks: 0,
        disputesWon: 0,
        disputesLost: 0,
      });
    }

    const stats = this.userStats.get(userId)!;
    stats.disputesWon++;
    this.updateReputationScore(userId);
  }

  /**
   * Record dispute loss
   */
  recordDisputeLoss(userId: string): void {
    if (!this.userStats.has(userId)) {
      this.userStats.set(userId, {
        completedTasks: 0,
        cancelledTasks: 0,
        disputesWon: 0,
        disputesLost: 0,
      });
    }

    const stats = this.userStats.get(userId)!;
    stats.disputesLost++;
    this.updateReputationScore(userId);
  }

  /**
   * Calculate trust score (0-100)
   */
  private calculateTrustScore(userId: string): number {
    const score = this.getReputationScore(userId);
    const stats = this.userStats.get(userId);

    if (!stats || (stats.completedTasks === 0 && score.totalRatings === 0)) {
      return 50; // Neutral score for new users
    }

    let trustScore = 50; // Base score

    // Rating impact (0-40 points)
    if (score.totalRatings > 0) {
      const ratingScore = (score.averageRating / 5) * 40;
      trustScore += ratingScore;
    }

    // Completion rate impact (0-20 points)
    if (stats && stats.completedTasks > 0) {
      const totalTasks = stats.completedTasks + stats.cancelledTasks;
      const completionRate = stats.completedTasks / totalTasks;
      trustScore += completionRate * 20;
    }

    // Dispute resolution impact (0-20 points)
    if (stats && (stats.disputesWon + stats.disputesLost) > 0) {
      const totalDisputes = stats.disputesWon + stats.disputesLost;
      const winRate = stats.disputesWon / totalDisputes;
      trustScore += winRate * 20;
    }

    return Math.min(100, Math.max(0, trustScore));
  }

  /**
   * Update reputation score for user
   */
  private updateReputationScore(userId: string): void {
    const ratings = this.reputationRecords.get(userId) || [];
    const stats = this.userStats.get(userId) || {
      completedTasks: 0,
      cancelledTasks: 0,
      disputesWon: 0,
      disputesLost: 0,
    };

    const averageRating =
      ratings.length > 0
        ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length
        : 0;

    const trustScore = this.calculateTrustScore(userId);

    const score: ReputationScore = {
      userId,
      totalRatings: ratings.length,
      averageRating,
      trustScore,
      completedTasks: stats.completedTasks,
      cancelledTasks: stats.cancelledTasks,
      disputesWon: stats.disputesWon,
      disputesLost: stats.disputesLost,
      lastUpdated: new Date(),
    };

    this.reputationScores.set(userId, score);
  }

  /**
   * Initialize reputation score for new user
   */
  private initializeReputationScore(userId: string): void {
    const score: ReputationScore = {
      userId,
      totalRatings: 0,
      averageRating: 0,
      trustScore: 50, // Neutral for new users
      completedTasks: 0,
      cancelledTasks: 0,
      disputesWon: 0,
      disputesLost: 0,
      lastUpdated: new Date(),
    };

    this.reputationScores.set(userId, score);
  }

  /**
   * Get reputation badge based on trust score
   */
  getReputationBadge(userId: string): string {
    const score = this.getReputationScore(userId);

    if (score.trustScore >= 90) return '⭐⭐⭐⭐⭐ Trusted';
    if (score.trustScore >= 75) return '⭐⭐⭐⭐ Reliable';
    if (score.trustScore >= 60) return '⭐⭐⭐ Good';
    if (score.trustScore >= 40) return '⭐⭐ Fair';
    return '⭐ New';
  }

  /**
   * Get top rated users
   */
  getTopRatedUsers(limit: number = 10): ReputationScore[] {
    return Array.from(this.reputationScores.values())
      .sort((a, b) => b.trustScore - a.trustScore)
      .slice(0, limit);
  }

  /**
   * Get system statistics
   */
  getStatistics(): {
    totalUsers: number;
    averageTrustScore: number;
    totalRatings: number;
    totalTasks: number;
    averageRating: number;
  } {
    const scores = Array.from(this.reputationScores.values());
    const stats = Array.from(this.userStats.values());

    const totalRatings = scores.reduce((sum, s) => sum + s.totalRatings, 0);
    const totalTasks = stats.reduce(
      (sum, s) => sum + s.completedTasks + s.cancelledTasks,
      0
    );
    const averageTrustScore =
      scores.length > 0 ? scores.reduce((sum, s) => sum + s.trustScore, 0) / scores.length : 0;
    const averageRating =
      scores.length > 0
        ? scores.reduce((sum, s) => sum + s.averageRating, 0) / scores.length
        : 0;

    return {
      totalUsers: scores.length,
      averageTrustScore,
      totalRatings,
      totalTasks,
      averageRating,
    };
  }

  /**
   * Generate unique record ID
   */
  private generateRecordId(): string {
    return `rep_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
