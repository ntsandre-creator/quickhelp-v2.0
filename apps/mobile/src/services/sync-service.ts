import axios, { AxiosInstance } from 'axios';
import { databaseService } from './database-service';

interface SyncItem {
  id: string;
  entityType: 'message' | 'task' | 'contact';
  entityId: string;
  data: any;
}

class SyncService {
  private apiClient: AxiosInstance;
  private isSyncing = false;
  private syncInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.apiClient = axios.create({
      baseURL: process.env.API_URL || 'http://localhost:3000',
      timeout: 10000,
    });
  }

  /**
   * Start periodic synchronization
   */
  startSync(intervalMs: number = 30000): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    this.syncInterval = setInterval(() => {
      this.syncPendingItems();
    }, intervalMs);

    // Initial sync
    this.syncPendingItems();
  }

  /**
   * Stop periodic synchronization
   */
  stopSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  /**
   * Sync all pending items
   */
  async syncPendingItems(): Promise<void> {
    if (this.isSyncing) return;

    this.isSyncing = true;
    try {
      const pendingItems = databaseService.getPendingSyncItems();

      for (const syncItem of pendingItems) {
        try {
          await this.syncItem(syncItem);
          this.markAsSynced(syncItem.id);
        } catch (error) {
          console.error(`Failed to sync item ${syncItem.id}:`, error);
          this.markAsFailed(syncItem.id);
        }
      }
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Sync a single item
   */
  private async syncItem(syncItem: any): Promise<void> {
    const { entityType, entityId } = syncItem;

    switch (entityType) {
      case 'message':
        await this.syncMessage(entityId);
        break;
      case 'task':
        await this.syncTask(entityId);
        break;
      case 'contact':
        await this.syncContact(entityId);
        break;
    }
  }

  /**
   * Sync a message
   */
  private async syncMessage(messageId: string): Promise<void> {
    const realm = databaseService.getRealm();
    const message = realm.objectForPrimaryKey('Message', messageId);

    if (!message) throw new Error('Message not found');

    await this.apiClient.post('/api/messages', {
      id: message.id,
      senderId: message.senderId,
      recipientId: message.recipientId,
      content: message.content,
      encrypted: message.encrypted,
      timestamp: message.timestamp,
    });
  }

  /**
   * Sync a task
   */
  private async syncTask(taskId: string): Promise<void> {
    const realm = databaseService.getRealm();
    const task = realm.objectForPrimaryKey('Task', taskId);

    if (!task) throw new Error('Task not found');

    await this.apiClient.post('/api/tasks', {
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      createdBy: task.createdBy,
      assignedTo: task.assignedTo,
      budget: task.budget,
      timestamp: task.createdAt,
    });
  }

  /**
   * Sync a contact
   */
  private async syncContact(contactId: string): Promise<void> {
    const realm = databaseService.getRealm();
    const contact = realm.objectForPrimaryKey('Contact', contactId);

    if (!contact) throw new Error('Contact not found');

    await this.apiClient.post('/api/contacts', {
      id: contact.id,
      userId: contact.userId,
      name: contact.name,
      phone: contact.phone,
      publicKey: contact.publicKey,
      isFavorite: contact.isFavorite,
    });
  }

  /**
   * Mark sync item as synced
   */
  private markAsSynced(syncStateId: string): void {
    const realm = databaseService.getRealm();
    realm.write(() => {
      const syncState = realm.objectForPrimaryKey('SyncState', syncStateId);
      if (syncState) {
        syncState.status = 'synced';
        syncState.lastAttempt = new Date();
      }
    });
  }

  /**
   * Mark sync item as failed
   */
  private markAsFailed(syncStateId: string): void {
    const realm = databaseService.getRealm();
    realm.write(() => {
      const syncState = realm.objectForPrimaryKey('SyncState', syncStateId);
      if (syncState) {
        syncState.status = 'failed';
        syncState.lastAttempt = new Date();
        syncState.attemptCount += 1;
      }
    });
  }

  /**
   * Add item to sync queue
   */
  addToSyncQueue(entityType: 'message' | 'task' | 'contact', entityId: string): void {
    const syncStateId = `${entityType}_${entityId}`;
    databaseService.saveSyncState({
      id: syncStateId,
      entityType,
      entityId,
      status: 'pending',
      lastAttempt: null,
      attemptCount: 0,
    });
  }

  /**
   * Get sync status
   */
  getSyncStatus(): {
    isSyncing: boolean;
    pendingItems: number;
  } {
    const pendingItems = databaseService.getPendingSyncItems();
    return {
      isSyncing: this.isSyncing,
      pendingItems: pendingItems.length,
    };
  }
}

export const syncService = new SyncService();
