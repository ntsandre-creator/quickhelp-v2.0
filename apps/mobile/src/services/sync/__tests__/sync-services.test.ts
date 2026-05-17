import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MessageSyncService } from '../message-sync-service';
import { TaskSyncService } from '../task-sync-service';
import { PaymentSyncService } from '../payment-sync-service';
import { UnifiedSyncManager } from '../unified-sync-manager';

describe('Message Sync Service', () => {
  let messageService: MessageSyncService;

  beforeEach(() => {
    messageService = MessageSyncService.getInstance();
  });

  afterEach(async () => {
    await messageService.clearAll();
  });

  it('should create a message', async () => {
    const message = await messageService.addMessage({
      content: 'Hello World',
      senderId: 'user-1',
      recipientId: 'user-2',
    });

    expect(message).toBeDefined();
    expect(message.content).toBe('Hello World');
    expect(message.senderId).toBe('user-1');
    expect(message.isSynced).toBe(false);
  });

  it('should get messages for a user', async () => {
    await messageService.addMessage({
      content: 'Message 1',
      senderId: 'user-1',
      recipientId: 'user-2',
    });

    await messageService.addMessage({
      content: 'Message 2',
      senderId: 'user-1',
      recipientId: 'user-3',
    });

    const messages = messageService.getMessagesForUser('user-1');
    expect(messages.length).toBe(2);
  });

  it('should get conversation between two users', async () => {
    await messageService.addMessage({
      content: 'Hello',
      senderId: 'user-1',
      recipientId: 'user-2',
    });

    await messageService.addMessage({
      content: 'Hi',
      senderId: 'user-2',
      recipientId: 'user-1',
    });

    const conversation = messageService.getConversation('user-1', 'user-2');
    expect(conversation.length).toBe(2);
  });

  it('should mark message as read', async () => {
    const message = await messageService.addMessage({
      content: 'Test',
      senderId: 'user-1',
      recipientId: 'user-2',
    });

    await messageService.markAsRead(message.id);
    const messages = messageService.getMessagesForUser('user-2');
    expect(messages[0].isRead).toBe(true);
  });

  it('should mark message as synced', async () => {
    const message = await messageService.addMessage({
      content: 'Test',
      senderId: 'user-1',
      recipientId: 'user-2',
    });

    await messageService.markAsSynced(message.id);
    const pending = messageService.getPendingMessages();
    expect(pending.length).toBe(0);
  });

  it('should get sync state', () => {
    const state = messageService.getSyncState();
    expect(state).toBeDefined();
    expect(state.pendingMessages).toBeDefined();
    expect(state.syncedMessages).toBeDefined();
  });

  it('should get statistics', async () => {
    await messageService.addMessage({
      content: 'Test 1',
      senderId: 'user-1',
      recipientId: 'user-2',
    });

    await messageService.addMessage({
      content: 'Test 2',
      senderId: 'user-1',
      recipientId: 'user-2',
    });

    const stats = messageService.getStatistics();
    expect(stats.totalMessages).toBe(2);
    expect(stats.pendingMessages).toBe(2);
  });
});

describe('Task Sync Service', () => {
  let taskService: TaskSyncService;

  beforeEach(() => {
    taskService = TaskSyncService.getInstance();
  });

  afterEach(async () => {
    await taskService.clearAll();
  });

  it('should create a task', async () => {
    const task = await taskService.createTask({
      title: 'Buy milk',
      description: 'Buy milk from store',
      createdBy: 'user-1',
      status: 'pending',
      priority: 'normal',
    });

    expect(task).toBeDefined();
    expect(task.title).toBe('Buy milk');
    expect(task.status).toBe('pending');
    expect(task.isSynced).toBe(false);
  });

  it('should update a task', async () => {
    const task = await taskService.createTask({
      title: 'Buy milk',
      description: 'Buy milk from store',
      createdBy: 'user-1',
      status: 'pending',
      priority: 'normal',
    });

    const updated = await taskService.updateTask(task.id, {
      status: 'completed',
    });

    expect(updated?.status).toBe('completed');
  });

  it('should get tasks by status', async () => {
    await taskService.createTask({
      title: 'Task 1',
      description: 'Description 1',
      createdBy: 'user-1',
      status: 'pending',
      priority: 'normal',
    });

    await taskService.createTask({
      title: 'Task 2',
      description: 'Description 2',
      createdBy: 'user-1',
      status: 'completed',
      priority: 'normal',
    });

    const pending = taskService.getTasksByStatus('pending');
    expect(pending.length).toBe(1);

    const completed = taskService.getTasksByStatus('completed');
    expect(completed.length).toBe(1);
  });

  it('should get tasks assigned to user', async () => {
    await taskService.createTask({
      title: 'Task 1',
      description: 'Description 1',
      createdBy: 'user-1',
      assignedTo: 'user-2',
      status: 'pending',
      priority: 'normal',
    });

    const tasks = taskService.getTasksAssignedTo('user-2');
    expect(tasks.length).toBe(1);
  });

  it('should mark task as synced', async () => {
    const task = await taskService.createTask({
      title: 'Task 1',
      description: 'Description 1',
      createdBy: 'user-1',
      status: 'pending',
      priority: 'normal',
    });

    await taskService.markAsSynced(task.id);
    const pending = taskService.getPendingTasks();
    expect(pending.length).toBe(0);
  });

  it('should get statistics', async () => {
    await taskService.createTask({
      title: 'Task 1',
      description: 'Description 1',
      createdBy: 'user-1',
      status: 'pending',
      priority: 'high',
    });

    const stats = taskService.getStatistics();
    expect(stats.totalTasks).toBe(1);
    expect(stats.highPriorityTasks).toBe(1);
  });
});

describe('Payment Sync Service', () => {
  let paymentService: PaymentSyncService;

  beforeEach(() => {
    paymentService = PaymentSyncService.getInstance();
  });

  afterEach(async () => {
    await paymentService.clearAll();
  });

  it('should create a payment', async () => {
    const payment = await paymentService.createPayment({
      fromUserId: 'user-1',
      toUserId: 'user-2',
      amount: 100,
      currency: 'QH',
      status: 'pending',
      type: 'direct',
      description: 'Payment for service',
    });

    expect(payment).toBeDefined();
    expect(payment.amount).toBe(100);
    expect(payment.status).toBe('pending');
    expect(payment.isSynced).toBe(false);
  });

  it('should get payments from user', async () => {
    await paymentService.createPayment({
      fromUserId: 'user-1',
      toUserId: 'user-2',
      amount: 100,
      currency: 'QH',
      status: 'pending',
      type: 'direct',
      description: 'Payment 1',
    });

    const payments = paymentService.getPaymentsFrom('user-1');
    expect(payments.length).toBe(1);
  });

  it('should get payments to user', async () => {
    await paymentService.createPayment({
      fromUserId: 'user-1',
      toUserId: 'user-2',
      amount: 100,
      currency: 'QH',
      status: 'pending',
      type: 'direct',
      description: 'Payment 1',
    });

    const payments = paymentService.getPaymentsTo('user-2');
    expect(payments.length).toBe(1);
  });

  it('should update payment status', async () => {
    const payment = await paymentService.createPayment({
      fromUserId: 'user-1',
      toUserId: 'user-2',
      amount: 100,
      currency: 'QH',
      status: 'pending',
      type: 'direct',
      description: 'Payment 1',
    });

    const updated = await paymentService.updatePaymentStatus(payment.id, 'confirmed', 'hash-123');
    expect(updated?.status).toBe('confirmed');
    expect(updated?.transactionHash).toBe('hash-123');
  });

  it('should mark payment as synced', async () => {
    const payment = await paymentService.createPayment({
      fromUserId: 'user-1',
      toUserId: 'user-2',
      amount: 100,
      currency: 'QH',
      status: 'pending',
      type: 'direct',
      description: 'Payment 1',
    });

    await paymentService.markAsSynced(payment.id);
    const pending = paymentService.getPendingPayments();
    expect(pending.length).toBe(0);
  });

  it('should get statistics', async () => {
    await paymentService.createPayment({
      fromUserId: 'user-1',
      toUserId: 'user-2',
      amount: 100,
      currency: 'QH',
      status: 'confirmed',
      type: 'direct',
      description: 'Payment 1',
    });

    const stats = paymentService.getStatistics();
    expect(stats.totalPayments).toBe(1);
    expect(stats.confirmedPayments).toBe(1);
    expect(stats.totalConfirmedAmount).toBe(100);
  });
});

describe('Unified Sync Manager', () => {
  let syncManager: UnifiedSyncManager;
  let messageService: MessageSyncService;
  let taskService: TaskSyncService;
  let paymentService: PaymentSyncService;

  beforeEach(() => {
    syncManager = UnifiedSyncManager.getInstance();
    messageService = MessageSyncService.getInstance();
    taskService = TaskSyncService.getInstance();
    paymentService = PaymentSyncService.getInstance();
  });

  afterEach(async () => {
    syncManager.stop();
    await messageService.clearAll();
    await taskService.clearAll();
    await paymentService.clearAll();
  });

  it('should start and stop sync manager', () => {
    syncManager.start(1000);
    expect(syncManager.getState().isRunning).toBe(true);

    syncManager.stop();
    expect(syncManager.getState().isRunning).toBe(false);
  });

  it('should get statistics', async () => {
    await messageService.addMessage({
      content: 'Test',
      senderId: 'user-1',
      recipientId: 'user-2',
    });

    const stats = syncManager.getStatistics();
    expect(stats).toBeDefined();
    expect(stats.messages).toBeDefined();
    expect(stats.tasks).toBeDefined();
    expect(stats.payments).toBeDefined();
  });

  it('should manually trigger sync', async () => {
    await messageService.addMessage({
      content: 'Test',
      senderId: 'user-1',
      recipientId: 'user-2',
    });

    await syncManager.manualSync();
    const stats = syncManager.getStatistics();
    expect(stats.totalSynced).toBeGreaterThan(0);
  });

  it('should clear all data', async () => {
    await messageService.addMessage({
      content: 'Test',
      senderId: 'user-1',
      recipientId: 'user-2',
    });

    await taskService.createTask({
      title: 'Task',
      description: 'Description',
      createdBy: 'user-1',
      status: 'pending',
      priority: 'normal',
    });

    await syncManager.clearAll();

    const messageStats = messageService.getStatistics();
    const taskStats = taskService.getStatistics();

    expect(messageStats.totalMessages).toBe(0);
    expect(taskStats.totalTasks).toBe(0);
  });
});
