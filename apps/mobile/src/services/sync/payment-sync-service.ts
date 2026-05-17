import AsyncStorage from '@react-native-async-storage/async-storage';
import { Logger } from '../monitoring/logger';
import { Analytics } from '../monitoring/analytics';

export interface Payment {
  id: string;
  fromUserId: string;
  toUserId: string;
  amount: number;
  currency: string;
  status: 'pending' | 'confirmed' | 'failed' | 'cancelled';
  type: 'direct' | 'escrow' | 'marketplace';
  description: string;
  transactionHash?: string;
  timestamp: Date;
  isSynced: boolean;
  signature?: string;
  encryptedData?: string;
}

export interface PaymentSyncState {
  lastSyncTime: Date;
  pendingPayments: Payment[];
  syncedPayments: Payment[];
  failedPayments: Payment[];
  totalSynced: number;
  totalAmount: number;
}

export class PaymentSyncService {
  private static instance: PaymentSyncService;
  private logger = Logger.getInstance();
  private analytics = Analytics.getInstance();
  private payments: Payment[] = [];
  private syncState: PaymentSyncState = {
    lastSyncTime: new Date(),
    pendingPayments: [],
    syncedPayments: [],
    failedPayments: [],
    totalSynced: 0,
    totalAmount: 0,
  };

  private constructor() {
    this.loadPayments();
  }

  static getInstance(): PaymentSyncService {
    if (!PaymentSyncService.instance) {
      PaymentSyncService.instance = new PaymentSyncService();
    }
    return PaymentSyncService.instance;
  }

  /**
   * Load payments from storage
   */
  private async loadPayments() {
    try {
      const stored = await AsyncStorage.getItem('payments');
      if (stored) {
        this.payments = JSON.parse(stored);
        this.calculateTotalAmount();
        this.logger.debug('Payments loaded from storage', { count: this.payments.length });
      }
    } catch (error) {
      this.logger.error('Failed to load payments', { error });
    }
  }

  /**
   * Save payments to storage
   */
  private async savePayments() {
    try {
      await AsyncStorage.setItem('payments', JSON.stringify(this.payments));
    } catch (error) {
      this.logger.error('Failed to save payments', { error });
    }
  }

  /**
   * Calculate total amount
   */
  private calculateTotalAmount() {
    this.syncState.totalAmount = this.payments
      .filter(p => p.status === 'confirmed')
      .reduce((sum, p) => sum + p.amount, 0);
  }

  /**
   * Create a new payment
   */
  async createPayment(payment: Omit<Payment, 'id' | 'timestamp' | 'isSynced'>): Promise<Payment> {
    try {
      const newPayment: Payment = {
        ...payment,
        id: `pay-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        timestamp: new Date(),
        isSynced: false,
      };

      this.payments.push(newPayment);
      this.syncState.pendingPayments.push(newPayment);
      await this.savePayments();

      this.logger.info('Payment created', { paymentId: newPayment.id, amount: newPayment.amount });
      return newPayment;
    } catch (error) {
      this.logger.error('Failed to create payment', { error });
      throw error;
    }
  }

  /**
   * Get all payments
   */
  getAllPayments(): Payment[] {
    return this.payments;
  }

  /**
   * Get payments by status
   */
  getPaymentsByStatus(status: Payment['status']): Payment[] {
    return this.payments.filter(p => p.status === status);
  }

  /**
   * Get payments from user
   */
  getPaymentsFrom(userId: string): Payment[] {
    return this.payments.filter(p => p.fromUserId === userId);
  }

  /**
   * Get payments to user
   */
  getPaymentsTo(userId: string): Payment[] {
    return this.payments.filter(p => p.toUserId === userId);
  }

  /**
   * Get payment history between two users
   */
  getPaymentHistory(userId1: string, userId2: string): Payment[] {
    return this.payments.filter(
      p => (p.fromUserId === userId1 && p.toUserId === userId2) ||
           (p.fromUserId === userId2 && p.toUserId === userId1)
    ).sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  /**
   * Get pending payments for sync
   */
  getPendingPayments(): Payment[] {
    return this.payments.filter(p => !p.isSynced);
  }

  /**
   * Update payment status
   */
  async updatePaymentStatus(paymentId: string, status: Payment['status'], transactionHash?: string): Promise<Payment | null> {
    try {
      const payment = this.payments.find(p => p.id === paymentId);
      if (!payment) {
        this.logger.warn('Payment not found', { paymentId });
        return null;
      }

      payment.status = status;
      if (transactionHash) {
        payment.transactionHash = transactionHash;
      }
      payment.isSynced = false;

      await this.savePayments();
      this.calculateTotalAmount();

      this.logger.info('Payment status updated', { paymentId, status });
      return payment;
    } catch (error) {
      this.logger.error('Failed to update payment status', { error });
      throw error;
    }
  }

  /**
   * Mark payment as synced
   */
  async markAsSynced(paymentId: string): Promise<void> {
    try {
      const payment = this.payments.find(p => p.id === paymentId);
      if (payment) {
        payment.isSynced = true;
        await this.savePayments();

        // Update sync state
        this.syncState.pendingPayments = this.syncState.pendingPayments.filter(
          p => p.id !== paymentId
        );
        this.syncState.syncedPayments.push(payment);
        this.syncState.totalSynced += 1;

        // Track analytics
        this.analytics.trackPaymentSynced();

        this.logger.debug('Payment marked as synced', { paymentId });
      }
    } catch (error) {
      this.logger.error('Failed to mark payment as synced', { error });
    }
  }

  /**
   * Mark payment as failed
   */
  async markAsFailed(paymentId: string): Promise<void> {
    try {
      const payment = this.payments.find(p => p.id === paymentId);
      if (payment) {
        this.syncState.failedPayments.push(payment);
        this.logger.warn('Payment sync failed', { paymentId });
      }
    } catch (error) {
      this.logger.error('Failed to mark payment as failed', { error });
    }
  }

  /**
   * Get sync state
   */
  getSyncState(): PaymentSyncState {
    this.calculateTotalAmount();
    return {
      ...this.syncState,
      lastSyncTime: new Date(),
      pendingPayments: this.getPendingPayments(),
    };
  }

  /**
   * Get payment statistics
   */
  getStatistics() {
    const confirmedPayments = this.getPaymentsByStatus('confirmed');
    const totalConfirmed = confirmedPayments.reduce((sum, p) => sum + p.amount, 0);

    return {
      totalPayments: this.payments.length,
      pendingPayments: this.getPendingPayments().length,
      syncedPayments: this.syncState.syncedPayments.length,
      failedPayments: this.syncState.failedPayments.length,
      totalSynced: this.syncState.totalSynced,
      confirmedPayments: confirmedPayments.length,
      totalConfirmedAmount: totalConfirmed,
      pendingAmount: this.getPaymentsByStatus('pending').reduce((sum, p) => sum + p.amount, 0),
      directPayments: this.payments.filter(p => p.type === 'direct').length,
      escrowPayments: this.payments.filter(p => p.type === 'escrow').length,
      marketplacePayments: this.payments.filter(p => p.type === 'marketplace').length,
    };
  }

  /**
   * Clear old payments (older than days)
   */
  async clearOldPayments(days: number = 90): Promise<void> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      const beforeCount = this.payments.length;
      this.payments = this.payments.filter(
        p => p.timestamp > cutoffDate || p.status === 'pending'
      );
      const removedCount = beforeCount - this.payments.length;

      await this.savePayments();
      this.calculateTotalAmount();
      this.logger.info('Old payments cleared', { removed: removedCount, days });
    } catch (error) {
      this.logger.error('Failed to clear old payments', { error });
    }
  }

  /**
   * Export payments
   */
  exportPayments(): string {
    return JSON.stringify({
      payments: this.payments,
      syncState: this.syncState,
      statistics: this.getStatistics(),
    }, null, 2);
  }

  /**
   * Clear all payments
   */
  async clearAll(): Promise<void> {
    try {
      this.payments = [];
      this.syncState = {
        lastSyncTime: new Date(),
        pendingPayments: [],
        syncedPayments: [],
        failedPayments: [],
        totalSynced: 0,
        totalAmount: 0,
      };
      await AsyncStorage.removeItem('payments');
      this.logger.info('All payments cleared');
    } catch (error) {
      this.logger.error('Failed to clear all payments', { error });
    }
  }
}
