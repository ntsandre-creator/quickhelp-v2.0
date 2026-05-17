import AsyncStorage from '@react-native-async-storage/async-storage';
import { Logger } from '../monitoring/logger';
import { Analytics } from '../monitoring/analytics';

export interface Message {
  id: string;
  content: string;
  senderId: string;
  recipientId: string;
  timestamp: Date;
  isRead: boolean;
  isSynced: boolean;
  encryptedContent?: string;
}

export interface MessageSyncState {
  lastSyncTime: Date;
  pendingMessages: Message[];
  syncedMessages: Message[];
  failedMessages: Message[];
  totalSynced: number;
}

export class MessageSyncService {
  private static instance: MessageSyncService;
  private logger = Logger.getInstance();
  private analytics = Analytics.getInstance();
  private messages: Message[] = [];
  private syncState: MessageSyncState = {
    lastSyncTime: new Date(),
    pendingMessages: [],
    syncedMessages: [],
    failedMessages: [],
    totalSynced: 0,
  };

  private constructor() {
    this.loadMessages();
  }

  static getInstance(): MessageSyncService {
    if (!MessageSyncService.instance) {
      MessageSyncService.instance = new MessageSyncService();
    }
    return MessageSyncService.instance;
  }

  /**
   * Load messages from storage
   */
  private async loadMessages() {
    try {
      const stored = await AsyncStorage.getItem('messages');
      if (stored) {
        this.messages = JSON.parse(stored);
        this.logger.debug('Messages loaded from storage', { count: this.messages.length });
      }
    } catch (error) {
      this.logger.error('Failed to load messages', { error });
    }
  }

  /**
   * Save messages to storage
   */
  private async saveMessages() {
    try {
      await AsyncStorage.setItem('messages', JSON.stringify(this.messages));
    } catch (error) {
      this.logger.error('Failed to save messages', { error });
    }
  }

  /**
   * Add a new message
   */
  async addMessage(message: Omit<Message, 'id' | 'timestamp' | 'isSynced' | 'isRead'>): Promise<Message> {
    try {
      const newMessage: Message = {
        ...message,
        id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        timestamp: new Date(),
        isSynced: false,
        isRead: false,
      };

      this.messages.push(newMessage);
      this.syncState.pendingMessages.push(newMessage);
      await this.saveMessages();

      this.logger.info('Message added', { messageId: newMessage.id });
      return newMessage;
    } catch (error) {
      this.logger.error('Failed to add message', { error });
      throw error;
    }
  }

  /**
   * Get messages for a user
   */
  getMessagesForUser(userId: string): Message[] {
    return this.messages.filter(
      m => m.recipientId === userId || m.senderId === userId
    );
  }

  /**
   * Get conversation between two users
   */
  getConversation(userId1: string, userId2: string): Message[] {
    return this.messages.filter(
      m => (m.senderId === userId1 && m.recipientId === userId2) ||
           (m.senderId === userId2 && m.recipientId === userId1)
    ).sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  /**
   * Mark message as read
   */
  async markAsRead(messageId: string): Promise<void> {
    try {
      const message = this.messages.find(m => m.id === messageId);
      if (message) {
        message.isRead = true;
        await this.saveMessages();
        this.logger.debug('Message marked as read', { messageId });
      }
    } catch (error) {
      this.logger.error('Failed to mark message as read', { error });
    }
  }

  /**
   * Get pending messages for sync
   */
  getPendingMessages(): Message[] {
    return this.messages.filter(m => !m.isSynced);
  }

  /**
   * Mark message as synced
   */
  async markAsSynced(messageId: string): Promise<void> {
    try {
      const message = this.messages.find(m => m.id === messageId);
      if (message) {
        message.isSynced = true;
        await this.saveMessages();

        // Update sync state
        this.syncState.pendingMessages = this.syncState.pendingMessages.filter(
          m => m.id !== messageId
        );
        this.syncState.syncedMessages.push(message);
        this.syncState.totalSynced += 1;

        // Track analytics
        this.analytics.trackMessageSynced();

        this.logger.debug('Message marked as synced', { messageId });
      }
    } catch (error) {
      this.logger.error('Failed to mark message as synced', { error });
    }
  }

  /**
   * Mark message as failed
   */
  async markAsFailed(messageId: string): Promise<void> {
    try {
      const message = this.messages.find(m => m.id === messageId);
      if (message) {
        this.syncState.failedMessages.push(message);
        this.logger.warn('Message sync failed', { messageId });
      }
    } catch (error) {
      this.logger.error('Failed to mark message as failed', { error });
    }
  }

  /**
   * Retry failed messages
   */
  async retryFailedMessages(): Promise<void> {
    try {
      const failedCount = this.syncState.failedMessages.length;
      this.syncState.failedMessages = [];
      this.logger.info('Retrying failed messages', { count: failedCount });
    } catch (error) {
      this.logger.error('Failed to retry messages', { error });
    }
  }

  /**
   * Get sync state
   */
  getSyncState(): MessageSyncState {
    return {
      ...this.syncState,
      lastSyncTime: new Date(),
      pendingMessages: this.getPendingMessages(),
    };
  }

  /**
   * Clear old messages (older than days)
   */
  async clearOldMessages(days: number = 30): Promise<void> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      const beforeCount = this.messages.length;
      this.messages = this.messages.filter(m => m.timestamp > cutoffDate);
      const removedCount = beforeCount - this.messages.length;

      await this.saveMessages();
      this.logger.info('Old messages cleared', { removed: removedCount, days });
    } catch (error) {
      this.logger.error('Failed to clear old messages', { error });
    }
  }

  /**
   * Get message statistics
   */
  getStatistics() {
    return {
      totalMessages: this.messages.length,
      pendingMessages: this.getPendingMessages().length,
      syncedMessages: this.syncState.syncedMessages.length,
      failedMessages: this.syncState.failedMessages.length,
      totalSynced: this.syncState.totalSynced,
      readMessages: this.messages.filter(m => m.isRead).length,
      unreadMessages: this.messages.filter(m => !m.isRead).length,
    };
  }

  /**
   * Export messages
   */
  exportMessages(): string {
    return JSON.stringify({
      messages: this.messages,
      syncState: this.syncState,
      statistics: this.getStatistics(),
    }, null, 2);
  }

  /**
   * Clear all messages
   */
  async clearAll(): Promise<void> {
    try {
      this.messages = [];
      this.syncState = {
        lastSyncTime: new Date(),
        pendingMessages: [],
        syncedMessages: [],
        failedMessages: [],
        totalSynced: 0,
      };
      await AsyncStorage.removeItem('messages');
      this.logger.info('All messages cleared');
    } catch (error) {
      this.logger.error('Failed to clear all messages', { error });
    }
  }
}
