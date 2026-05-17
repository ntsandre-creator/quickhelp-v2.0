import { MessageSyncService, Message } from './message-sync-service';
import { TaskSyncService, Task } from './task-sync-service';
import { PaymentSyncService, Payment } from './payment-sync-service';
import { Logger } from '../monitoring/logger';
import { Analytics } from '../monitoring/analytics';

export type SyncItem = Message | Task | Payment;
export type SyncType = 'messages' | 'tasks' | 'payments';

export interface SyncBatch {
  id: string;
  items: SyncItem[];
  type: SyncType;
  timestamp: Date;
  status: 'pending' | 'syncing' | 'completed' | 'failed';
  retryCount: number;
}

export interface UnifiedSyncState {
  isRunning: boolean;
  isSyncing: boolean;
  lastSyncTime: Date;
  totalSynced: number;
  totalFailed: number;
  activeBatches: SyncBatch[];
  completedBatches: SyncBatch[];
}

export class UnifiedSyncManager {
  private static instance: UnifiedSyncManager;
  private logger = Logger.getInstance();
  private analytics = Analytics.getInstance();
  private messageService = MessageSyncService.getInstance();
  private taskService = TaskSyncService.getInstance();
  private paymentService = PaymentSyncService.getInstance();

  private state: UnifiedSyncState = {
    isRunning: false,
    isSyncing: false,
    lastSyncTime: new Date(),
    totalSynced: 0,
    totalFailed: 0,
    activeBatches: [],
    completedBatches: [],
  };

  private syncInterval: NodeJS.Timeout | null = null;
  private batchSize = 10;
  private maxRetries = 3;

  private constructor() {}

  static getInstance(): UnifiedSyncManager {
    if (!UnifiedSyncManager.instance) {
      UnifiedSyncManager.instance = new UnifiedSyncManager();
    }
    return UnifiedSyncManager.instance;
  }

  /**
   * Start sync manager
   */
  start(intervalMs: number = 5000): void {
    if (this.state.isRunning) {
      this.logger.warn('Sync manager already running');
      return;
    }

    this.state.isRunning = true;
    this.logger.info('Sync manager started', { intervalMs });

    // Start periodic sync
    this.syncInterval = setInterval(() => {
      this.processPendingSync();
    }, intervalMs);
  }

  /**
   * Stop sync manager
   */
  stop(): void {
    if (!this.state.isRunning) {
      this.logger.warn('Sync manager not running');
      return;
    }

    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    this.state.isRunning = false;
    this.logger.info('Sync manager stopped');
  }

  /**
   * Process pending sync items
   */
  private async processPendingSync(): Promise<void> {
    if (this.state.isSyncing) {
      return;
    }

    try {
      this.state.isSyncing = true;

      // Process messages
      await this.processBatch('messages');

      // Process tasks
      await this.processBatch('tasks');

      // Process payments
      await this.processBatch('payments');

      this.state.lastSyncTime = new Date();
    } catch (error) {
      this.logger.error('Error processing pending sync', { error });
    } finally {
      this.state.isSyncing = false;
    }
  }

  /**
   * Process sync batch for a specific type
   */
  private async processBatch(type: SyncType): Promise<void> {
    try {
      let pendingItems: SyncItem[] = [];

      if (type === 'messages') {
        pendingItems = this.messageService.getPendingMessages();
      } else if (type === 'tasks') {
        pendingItems = this.taskService.getPendingTasks();
      } else if (type === 'payments') {
        pendingItems = this.paymentService.getPendingPayments();
      }

      if (pendingItems.length === 0) {
        return;
      }

      // Create batches
      const batches = this.createBatches(pendingItems, type);

      for (const batch of batches) {
        await this.syncBatch(batch);
      }
    } catch (error) {
      this.logger.error('Error processing batch', { type, error });
    }
  }

  /**
   * Create batches from items
   */
  private createBatches(items: SyncItem[], type: SyncType): SyncBatch[] {
    const batches: SyncBatch[] = [];

    for (let i = 0; i < items.length; i += this.batchSize) {
      const batch: SyncBatch = {
        id: `batch-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        items: items.slice(i, i + this.batchSize),
        type,
        timestamp: new Date(),
        status: 'pending',
        retryCount: 0,
      };

      batches.push(batch);
    }

    return batches;
  }

  /**
   * Sync a batch
   */
  private async syncBatch(batch: SyncBatch): Promise<void> {
    try {
      batch.status = 'syncing';
      this.state.activeBatches.push(batch);

      this.logger.debug('Syncing batch', { batchId: batch.id, itemCount: batch.items.length });

      // Simulate sync (in real app, this would send to mesh network)
      await this.simulateSyncDelay();

      // Mark items as synced
      for (const item of batch.items) {
        if (batch.type === 'messages') {
          await this.messageService.markAsSynced(item.id);
        } else if (batch.type === 'tasks') {
          await this.taskService.markAsSynced(item.id);
        } else if (batch.type === 'payments') {
          await this.paymentService.markAsSynced(item.id);
        }
      }

      batch.status = 'completed';
      this.state.totalSynced += batch.items.length;

      this.logger.info('Batch synced', { batchId: batch.id, itemCount: batch.items.length });
    } catch (error) {
      batch.retryCount += 1;

      if (batch.retryCount >= this.maxRetries) {
        batch.status = 'failed';
        this.state.totalFailed += batch.items.length;

        // Mark items as failed
        for (const item of batch.items) {
          if (batch.type === 'messages') {
            await this.messageService.markAsFailed(item.id);
          } else if (batch.type === 'tasks') {
            await this.taskService.markAsFailed(item.id);
          } else if (batch.type === 'payments') {
            await this.paymentService.markAsFailed(item.id);
          }
        }

        this.logger.error('Batch failed after retries', { batchId: batch.id, error });
      } else {
        batch.status = 'pending';
        this.logger.warn('Batch sync failed, will retry', { batchId: batch.id, retryCount: batch.retryCount });
      }
    } finally {
      // Move to completed batches
      this.state.activeBatches = this.state.activeBatches.filter(b => b.id !== batch.id);
      this.state.completedBatches.push(batch);

      // Keep only last 100 completed batches
      if (this.state.completedBatches.length > 100) {
        this.state.completedBatches = this.state.completedBatches.slice(-100);
      }
    }
  }

  /**
   * Simulate sync delay
   */
  private simulateSyncDelay(): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * Get sync state
   */
  getState(): UnifiedSyncState {
    return { ...this.state };
  }

  /**
   * Get statistics
   */
  getStatistics() {
    return {
      isRunning: this.state.isRunning,
      isSyncing: this.state.isSyncing,
      lastSyncTime: this.state.lastSyncTime,
      totalSynced: this.state.totalSynced,
      totalFailed: this.state.totalFailed,
      activeBatches: this.state.activeBatches.length,
      completedBatches: this.state.completedBatches.length,
      messages: this.messageService.getStatistics(),
      tasks: this.taskService.getStatistics(),
      payments: this.paymentService.getStatistics(),
    };
  }

  /**
   * Manually trigger sync
   */
  async manualSync(): Promise<void> {
    this.logger.info('Manual sync triggered');
    await this.processPendingSync();
  }

  /**
   * Clear all data
   */
  async clearAll(): Promise<void> {
    try {
      await this.messageService.clearAll();
      await this.taskService.clearAll();
      await this.paymentService.clearAll();

      this.state = {
        isRunning: this.state.isRunning,
        isSyncing: false,
        lastSyncTime: new Date(),
        totalSynced: 0,
        totalFailed: 0,
        activeBatches: [],
        completedBatches: [],
      };

      this.logger.info('All sync data cleared');
    } catch (error) {
      this.logger.error('Failed to clear all sync data', { error });
    }
  }
}
