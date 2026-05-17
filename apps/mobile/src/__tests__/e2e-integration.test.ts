import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MessageSyncService } from '@/services/sync/message-sync-service';
import { TaskSyncService } from '@/services/sync/task-sync-service';
import { PaymentSyncService } from '@/services/sync/payment-sync-service';
import { UnifiedSyncManager } from '@/services/sync/unified-sync-manager';
import { Logger } from '@/services/monitoring/logger';
import { Analytics } from '@/services/monitoring/analytics';
import { DebugDashboard } from '@/services/monitoring/debug-dashboard';
import { PerformanceMonitor } from '@/services/monitoring/performance-monitor';

describe('E2E Integration Tests', () => {
  let messageService: MessageSyncService;
  let taskService: TaskSyncService;
  let paymentService: PaymentSyncService;
  let syncManager: UnifiedSyncManager;
  let logger: Logger;
  let analytics: Analytics;
  let dashboard: DebugDashboard;
  let monitor: PerformanceMonitor;

  beforeEach(() => {
    messageService = MessageSyncService.getInstance();
    taskService = TaskSyncService.getInstance();
    paymentService = PaymentSyncService.getInstance();
    syncManager = UnifiedSyncManager.getInstance();
    logger = Logger.getInstance();
    analytics = Analytics.getInstance();
    dashboard = DebugDashboard.getInstance();
    monitor = PerformanceMonitor.getInstance();
  });

  afterEach(async () => {
    syncManager.stop();
    await messageService.clearAll();
    await taskService.clearAll();
    await paymentService.clearAll();
    await logger.clearAll();
    await dashboard.clearAll();
    monitor.clearAll();
  });

  describe('Complete User Workflow', () => {
    it('should handle complete messaging workflow', async () => {
      // Start monitoring
      dashboard.startRecording();
      analytics.startSession();

      // Create messages
      const msg1 = await messageService.addMessage({
        content: 'Hello',
        senderId: 'user-1',
        recipientId: 'user-2',
      });

      const msg2 = await messageService.addMessage({
        content: 'Hi there',
        senderId: 'user-2',
        recipientId: 'user-1',
      });

      // Verify messages
      const conversation = messageService.getConversation('user-1', 'user-2');
      expect(conversation.length).toBe(2);

      // Mark as read
      await messageService.markAsRead(msg1.id);
      const messages = messageService.getMessagesForUser('user-2');
      expect(messages[0].isRead).toBe(true);

      // Sync messages
      await messageService.markAsSynced(msg1.id);
      await messageService.markAsSynced(msg2.id);

      const pending = messageService.getPendingMessages();
      expect(pending.length).toBe(0);

      // Stop monitoring
      const session = await dashboard.stopRecording();
      expect(session?.metrics.length).toBeGreaterThan(0);
    });

    it('should handle complete task workflow', async () => {
      dashboard.startRecording();

      // Create tasks
      const task1 = await taskService.createTask({
        title: 'Buy groceries',
        description: 'Buy milk and eggs',
        createdBy: 'user-1',
        status: 'pending',
        priority: 'high',
      });

      const task2 = await taskService.createTask({
        title: 'Clean house',
        description: 'Clean the living room',
        createdBy: 'user-1',
        assignedTo: 'user-2',
        status: 'pending',
        priority: 'normal',
      });

      // Verify tasks
      const allTasks = taskService.getAllTasks();
      expect(allTasks.length).toBe(2);

      const highPriority = taskService.getTasksByStatus('pending');
      expect(highPriority.length).toBe(2);

      // Update task
      await taskService.updateTask(task1.id, { status: 'completed' });
      const completed = taskService.getTasksByStatus('completed');
      expect(completed.length).toBe(1);

      // Sync tasks
      await taskService.markAsSynced(task1.id);
      await taskService.markAsSynced(task2.id);

      const pending = taskService.getPendingTasks();
      expect(pending.length).toBe(0);

      const session = await dashboard.stopRecording();
      expect(session?.metrics.length).toBeGreaterThan(0);
    });

    it('should handle complete payment workflow', async () => {
      dashboard.startRecording();

      // Create payment
      const payment = await paymentService.createPayment({
        fromUserId: 'user-1',
        toUserId: 'user-2',
        amount: 100,
        currency: 'QH',
        status: 'pending',
        type: 'direct',
        description: 'Payment for service',
      });

      expect(payment.status).toBe('pending');

      // Update status
      await paymentService.updatePaymentStatus(payment.id, 'confirmed', 'hash-123');
      const updated = paymentService.getAllPayments()[0];
      expect(updated.status).toBe('confirmed');

      // Sync payment
      await paymentService.markAsSynced(payment.id);
      const pending = paymentService.getPendingPayments();
      expect(pending.length).toBe(0);

      const session = await dashboard.stopRecording();
      expect(session?.metrics.length).toBeGreaterThan(0);
    });
  });

  describe('Unified Sync Manager Integration', () => {
    it('should sync all data types together', async () => {
      // Create data
      const message = await messageService.addMessage({
        content: 'Test',
        senderId: 'user-1',
        recipientId: 'user-2',
      });

      const task = await taskService.createTask({
        title: 'Test task',
        description: 'Test',
        createdBy: 'user-1',
        status: 'pending',
        priority: 'normal',
      });

      const payment = await paymentService.createPayment({
        fromUserId: 'user-1',
        toUserId: 'user-2',
        amount: 50,
        currency: 'QH',
        status: 'pending',
        type: 'direct',
        description: 'Test',
      });

      // Start sync manager
      syncManager.start(100);

      // Wait for sync
      await new Promise(resolve => setTimeout(resolve, 500));

      // Verify sync
      const stats = syncManager.getStatistics();
      expect(stats.messages.pendingMessages).toBe(0);
      expect(stats.tasks.pendingMessages).toBe(0);
      expect(stats.payments.pendingMessages).toBe(0);

      syncManager.stop();
    });

    it('should handle sync with monitoring', async () => {
      dashboard.startRecording();
      analytics.startSession();

      // Create data
      await messageService.addMessage({
        content: 'Test',
        senderId: 'user-1',
        recipientId: 'user-2',
      });

      // Measure sync
      await monitor.measureAsync('unified_sync', async () => {
        await syncManager.manualSync();
      });

      // Verify
      const stats = syncManager.getStatistics();
      expect(stats.totalSynced).toBeGreaterThan(0);

      const session = await dashboard.stopRecording();
      expect(session?.metrics.length).toBeGreaterThan(0);
    });
  });

  describe('Performance Under Load', () => {
    it('should handle 100 messages', async () => {
      dashboard.startRecording();

      const start = performance.now();

      for (let i = 0; i < 100; i++) {
        await messageService.addMessage({
          content: `Message ${i}`,
          senderId: `user-${i % 5}`,
          recipientId: `user-${(i + 1) % 5}`,
        });
      }

      const duration = performance.now() - start;

      const messages = messageService.getAllTasks();
      expect(messages.length).toBe(100);

      dashboard.recordMetric('bulk_create_messages', duration, 'performance');
      const session = await dashboard.stopRecording();
      expect(session).toBeDefined();
    });

    it('should handle 50 tasks', async () => {
      dashboard.startRecording();

      const start = performance.now();

      for (let i = 0; i < 50; i++) {
        await taskService.createTask({
          title: `Task ${i}`,
          description: `Description ${i}`,
          createdBy: 'user-1',
          status: i % 3 === 0 ? 'completed' : 'pending',
          priority: i % 2 === 0 ? 'high' : 'normal',
        });
      }

      const duration = performance.now() - start;

      const tasks = taskService.getAllTasks();
      expect(tasks.length).toBe(50);

      dashboard.recordMetric('bulk_create_tasks', duration, 'performance');
      const session = await dashboard.stopRecording();
      expect(session).toBeDefined();
    });

    it('should handle 100 payments', async () => {
      dashboard.startRecording();

      const start = performance.now();

      for (let i = 0; i < 100; i++) {
        await paymentService.createPayment({
          fromUserId: `user-${i % 10}`,
          toUserId: `user-${(i + 1) % 10}`,
          amount: 10 + (i % 100),
          currency: 'QH',
          status: 'pending',
          type: 'direct',
          description: `Payment ${i}`,
        });
      }

      const duration = performance.now() - start;

      const payments = paymentService.getAllPayments();
      expect(payments.length).toBe(100);

      dashboard.recordMetric('bulk_create_payments', duration, 'performance');
      const session = await dashboard.stopRecording();
      expect(session).toBeDefined();
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle sync failures gracefully', async () => {
      dashboard.startRecording();

      // Create data
      const message = await messageService.addMessage({
        content: 'Test',
        senderId: 'user-1',
        recipientId: 'user-2',
      });

      // Mark as failed
      await messageService.markAsFailed(message.id);

      // Verify failure recorded
      const state = messageService.getSyncState();
      expect(state.failedMessages.length).toBeGreaterThan(0);

      dashboard.recordError('Sync failure recorded');
      const session = await dashboard.stopRecording();
      expect(session?.errors.length).toBeGreaterThan(0);
    });

    it('should recover from errors', async () => {
      dashboard.startRecording();

      // Create and fail
      const message = await messageService.addMessage({
        content: 'Test',
        senderId: 'user-1',
        recipientId: 'user-2',
      });

      await messageService.markAsFailed(message.id);

      // Recover by marking as synced
      await messageService.markAsSynced(message.id);

      // Verify recovery
      const pending = messageService.getPendingMessages();
      expect(pending.length).toBe(0);

      dashboard.recordEvent('Recovery successful');
      const session = await dashboard.stopRecording();
      expect(session?.events.length).toBeGreaterThan(0);
    });
  });

  describe('Data Consistency', () => {
    it('should maintain data consistency across services', async () => {
      // Create data in all services
      const message = await messageService.addMessage({
        content: 'Test',
        senderId: 'user-1',
        recipientId: 'user-2',
      });

      const task = await taskService.createTask({
        title: 'Test',
        description: 'Test',
        createdBy: 'user-1',
        status: 'pending',
        priority: 'normal',
      });

      const payment = await paymentService.createPayment({
        fromUserId: 'user-1',
        toUserId: 'user-2',
        amount: 100,
        currency: 'QH',
        status: 'pending',
        type: 'direct',
        description: 'Test',
      });

      // Verify IDs are unique
      const ids = [message.id, task.id, payment.id];
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(3);

      // Verify timestamps
      expect(message.timestamp).toBeDefined();
      expect(task.createdAt).toBeDefined();
      expect(payment.timestamp).toBeDefined();

      // Verify sync state
      expect(message.isSynced).toBe(false);
      expect(task.isSynced).toBe(false);
      expect(payment.isSynced).toBe(false);
    });
  });

  describe('Monitoring Integration', () => {
    it('should track all operations with monitoring', async () => {
      dashboard.startRecording();
      analytics.startSession();

      // Perform operations
      await monitor.measureAsync('create_message', async () => {
        return await messageService.addMessage({
          content: 'Test',
          senderId: 'user-1',
          recipientId: 'user-2',
        });
      });

      await monitor.measureAsync('create_task', async () => {
        return await taskService.createTask({
          title: 'Test',
          description: 'Test',
          createdBy: 'user-1',
          status: 'pending',
          priority: 'normal',
        });
      });

      await monitor.measureAsync('create_payment', async () => {
        return await paymentService.createPayment({
          fromUserId: 'user-1',
          toUserId: 'user-2',
          amount: 100,
          currency: 'QH',
          status: 'pending',
          type: 'direct',
          description: 'Test',
        });
      });

      // Verify monitoring
      const perfSummary = monitor.getPerformanceSummary();
      expect(Object.keys(perfSummary).length).toBeGreaterThan(0);

      const session = await dashboard.stopRecording();
      expect(session?.metrics.length).toBeGreaterThan(0);

      const eventCount = analytics.getEventCount();
      expect(eventCount).toBeGreaterThan(0);
    });
  });
});
