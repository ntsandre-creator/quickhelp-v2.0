import { EventEmitter } from 'events';

/**
 * Reputation System
 * 
 * Manages user reputation and trust scores for the marketplace.
 * Features:
 * - Rating system (1-5 stars)
 * - Review history
 * - Trust score calculation
 * - Fraud detection
 */

export interface Rating {
  ratingId: string;
  from: string;
  to: string;
  taskId: string;
  score: number; // 1-5
  comment: string;
  categories: RatingCategory[];
  createdAt: number;
}

export interface RatingCategory {
  name: 'communication' | 'quality' | 'timeliness' | 'professionalism';
  score: number; // 1-5
}

export interface UserReputation {
  userId: string;
  averageRating: number;
  totalRatings: number;
  trustScore: number; // 0-100
  completedTasks: number;
  cancelledTasks: number;
  disputesWon: number;
  disputesLost: number;
  lastUpdated: number;
}

export interface Review {
  reviewId: string;
  rating: Rating;
  verified: boolean;
  helpful: number;
  unhelpful: number;
}

export class ReputationSystem extends EventEmitter {
  private ratings: Map<string, Rating> = new Map();
  private reviews: Map<string, Review> = new Map();
  private userReputation: Map<string, UserReputation> = new Map();
  private readonly MIN_RATINGS_FOR_SCORE = 3;

  /**
   * Submit rating
   */
  submitRating(
    from: string,
    to: string,
    taskId: string,
    score: number,
    comment: string,
    categories: RatingCategory[]
  ): Rating {
    if (score < 1 || score > 5) {
      throw new Error('Score must be between 1 and 5');
    }

    const ratingId = this.generateRatingId();
    const rating: Rating = {
      ratingId,
      from,
      to,
      taskId,
      score,
      comment,
      categories,
      createdAt: Date.now(),
    };

    this.ratings.set(ratingId, rating);

    // Create review
    const review: Review = {
      reviewId: `review_${ratingId}`,
      rating,
      verified: true,
      helpful: 0,
      unhelpful: 0,
    };

    this.reviews.set(review.reviewId, review);

    // Update reputation
    this.updateUserReputation(to);

    this.emit('rating-submitted', rating);

    return rating;
  }

  /**
   * Get user reputation
   */
  getUserReputation(userId: string): UserReputation {
    let reputation = this.userReputation.get(userId);

    if (!reputation) {
      reputation = {
        userId,
        averageRating: 0,
        totalRatings: 0,
        trustScore: 50, // Start with neutral score
        completedTasks: 0,
        cancelledTasks: 0,
        disputesWon: 0,
        disputesLost: 0,
        lastUpdated: Date.now(),
      };
      this.userReputation.set(userId, reputation);
    }

    return reputation;
  }

  /**
   * Update user reputation
   */
  private updateUserReputation(userId: string): void {
    const userRatings = Array.from(this.ratings.values()).filter(r => r.to === userId);

    if (userRatings.length === 0) {
      return;
    }

    const reputation = this.getUserReputation(userId);

    // Calculate average rating
    const totalScore = userRatings.reduce((sum, r) => sum + r.score, 0);
    reputation.averageRating = totalScore / userRatings.length;
    reputation.totalRatings = userRatings.length;

    // Calculate trust score
    reputation.trustScore = this.calculateTrustScore(reputation);
    reputation.lastUpdated = Date.now();

    this.emit('reputation-updated', reputation);
  }

  /**
   * Calculate trust score (0-100)
   */
  private calculateTrustScore(reputation: UserReputation): number {
    let score = 50; // Base score

    // Rating impact (max 40 points)
    if (reputation.totalRatings >= this.MIN_RATINGS_FOR_SCORE) {
      score += (reputation.averageRating / 5) * 40;
    }

    // Completed tasks impact (max 20 points)
    const completionRate = reputation.completedTasks / (reputation.completedTasks + reputation.cancelledTasks || 1);
    score += completionRate * 20;

    // Disputes impact (max 20 points)
    const disputeRate = reputation.disputesWon / (reputation.disputesWon + reputation.disputesLost || 1);
    score += disputeRate * 20;

    // Penalty for low ratings
    if (reputation.averageRating < 2) {
      score -= 20;
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Record completed task
   */
  recordCompletedTask(userId: string): void {
    const reputation = this.getUserReputation(userId);
    reputation.completedTasks++;
    this.updateUserReputation(userId);
    this.emit('task-completed', { userId });
  }

  /**
   * Record cancelled task
   */
  recordCancelledTask(userId: string): void {
    const reputation = this.getUserReputation(userId);
    reputation.cancelledTasks++;
    this.updateUserReputation(userId);
    this.emit('task-cancelled', { userId });
  }

  /**
   * Record dispute resolution
   */
  recordDisputeResolution(userId: string, won: boolean): void {
    const reputation = this.getUserReputation(userId);
    if (won) {
      reputation.disputesWon++;
    } else {
      reputation.disputesLost++;
    }
    this.updateUserReputation(userId);
    this.emit('dispute-recorded', { userId, won });
  }

  /**
   * Mark review as helpful
   */
  markReviewHelpful(reviewId: string): void {
    const review = this.reviews.get(reviewId);
    if (review) {
      review.helpful++;
      this.emit('review-marked-helpful', reviewId);
    }
  }

  /**
   * Mark review as unhelpful
   */
  markReviewUnhelpful(reviewId: string): void {
    const review = this.reviews.get(reviewId);
    if (review) {
      review.unhelpful++;
      this.emit('review-marked-unhelpful', reviewId);
    }
  }

  /**
   * Get user ratings
   */
  getUserRatings(userId: string): Rating[] {
    return Array.from(this.ratings.values()).filter(r => r.to === userId);
  }

  /**
   * Get user reviews
   */
  getUserReviews(userId: string): Review[] {
    const userRatings = this.getUserRatings(userId);
    return userRatings
      .map(r => this.reviews.get(`review_${r.ratingId}`))
      .filter((r): r is Review => r !== undefined);
  }

  /**
   * Get top-rated users
   */
  getTopRatedUsers(limit: number = 10): UserReputation[] {
    return Array.from(this.userReputation.values())
      .filter(r => r.totalRatings >= this.MIN_RATINGS_FOR_SCORE)
      .sort((a, b) => b.trustScore - a.trustScore)
      .slice(0, limit);
  }

  /**
   * Get flagged users (low reputation)
   */
  getFlaggedUsers(trustScoreThreshold: number = 30): UserReputation[] {
    return Array.from(this.userReputation.values())
      .filter(r => r.trustScore < trustScoreThreshold && r.totalRatings >= this.MIN_RATINGS_FOR_SCORE)
      .sort((a, b) => a.trustScore - b.trustScore);
  }

  /**
   * Get reputation statistics
   */
  getStats(): {
    totalRatings: number;
    totalReviews: number;
    averageRating: number;
    usersWithReputation: number;
    averageTrustScore: number;
  } {
    const reputations = Array.from(this.userReputation.values());
    const ratings = Array.from(this.ratings.values());

    const averageRating = ratings.length > 0 ? ratings.reduce((sum, r) => sum + r.score, 0) / ratings.length : 0;
    const averageTrustScore = reputations.length > 0 ? reputations.reduce((sum, r) => sum + r.trustScore, 0) / reputations.length : 0;

    return {
      totalRatings: this.ratings.size,
      totalReviews: this.reviews.size,
      averageRating,
      usersWithReputation: reputations.length,
      averageTrustScore,
    };
  }

  /**
   * Private helpers
   */
  private generateRatingId(): string {
    return `rating_${Date.now()}_${Math.random().toString(36).substring(7)}`;
  }
}
