import AsyncStorage from '@react-native-async-storage/async-storage';
import { Logger } from '../monitoring/logger';
import { Analytics } from '../monitoring/analytics';

export interface Task {
  id: string;
  title: string;
  description: string;
  createdBy: string;
  assignedTo?: string;
  status: 'pending' | 'in-progress' | 'completed' | 'cancelled';
  priority: 'low' | 'normal' | 'high';
  dueDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  isSynced: boolean;
  encryptedData?: string;
}

export interface TaskSyncState {
  lastSyncTime: Date;
  pendingTasks: Task[];
  syncedTasks: Task[];
  failedTasks: Task[];
  totalSynced: number;
}

export class TaskSyncService {
  private static instance: TaskSyncService;
  private logger = Logger.getInstance();
  private analytics = Analytics.getInstance();
  private tasks: Task[] = [];
  private syncState: TaskSyncState = {
    lastSyncTime: new Date(),
    pendingTasks: [],
    syncedTasks: [],
    failedTasks: [],
    totalSynced: 0,
  };

  private constructor() {
    this.loadTasks();
  }

  static getInstance(): TaskSyncService {
    if (!TaskSyncService.instance) {
      TaskSyncService.instance = new TaskSyncService();
    }
    return TaskSyncService.instance;
  }

  /**
   * Load tasks from storage
   */
  private async loadTasks() {
    try {
      const stored = await AsyncStorage.getItem('tasks');
      if (stored) {
        this.tasks = JSON.parse(stored);
        this.logger.debug('Tasks loaded from storage', { count: this.tasks.length });
      }
    } catch (error) {
      this.logger.error('Failed to load tasks', { error });
    }
  }

  /**
   * Save tasks to storage
   */
  private async saveTasks() {
    try {
      await AsyncStorage.setItem('tasks', JSON.stringify(this.tasks));
    } catch (error) {
      this.logger.error('Failed to save tasks', { error });
    }
  }

  /**
   * Create a new task
   */
  async createTask(task: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'isSynced'>): Promise<Task> {
    try {
      const newTask: Task = {
        ...task,
        id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        createdAt: new Date(),
        updatedAt: new Date(),
        isSynced: false,
      };

      this.tasks.push(newTask);
      this.syncState.pendingTasks.push(newTask);
      await this.saveTasks();

      this.logger.info('Task created', { taskId: newTask.id });
      return newTask;
    } catch (error) {
      this.logger.error('Failed to create task', { error });
      throw error;
    }
  }

  /**
   * Update a task
   */
  async updateTask(taskId: string, updates: Partial<Task>): Promise<Task | null> {
    try {
      const task = this.tasks.find(t => t.id === taskId);
      if (!task) {
        this.logger.warn('Task not found', { taskId });
        return null;
      }

      const updatedTask = {
        ...task,
        ...updates,
        updatedAt: new Date(),
        isSynced: false,
      };

      const index = this.tasks.findIndex(t => t.id === taskId);
      this.tasks[index] = updatedTask;
      this.syncState.pendingTasks.push(updatedTask);
      await this.saveTasks();

      this.logger.info('Task updated', { taskId });
      return updatedTask;
    } catch (error) {
      this.logger.error('Failed to update task', { error });
      throw error;
    }
  }

  /**
   * Get all tasks
   */
  getAllTasks(): Task[] {
    return this.tasks;
  }

  /**
   * Get tasks by status
   */
  getTasksByStatus(status: Task['status']): Task[] {
    return this.tasks.filter(t => t.status === status);
  }

  /**
   * Get tasks assigned to user
   */
  getTasksAssignedTo(userId: string): Task[] {
    return this.tasks.filter(t => t.assignedTo === userId);
  }

  /**
   * Get tasks created by user
   */
  getTasksCreatedBy(userId: string): Task[] {
    return this.tasks.filter(t => t.createdBy === userId);
  }

  /**
   * Get pending tasks for sync
   */
  getPendingTasks(): Task[] {
    return this.tasks.filter(t => !t.isSynced);
  }

  /**
   * Mark task as synced
   */
  async markAsSynced(taskId: string): Promise<void> {
    try {
      const task = this.tasks.find(t => t.id === taskId);
      if (task) {
        task.isSynced = true;
        await this.saveTasks();

        // Update sync state
        this.syncState.pendingTasks = this.syncState.pendingTasks.filter(
          t => t.id !== taskId
        );
        this.syncState.syncedTasks.push(task);
        this.syncState.totalSynced += 1;

        // Track analytics
        this.analytics.trackTaskSynced();

        this.logger.debug('Task marked as synced', { taskId });
      }
    } catch (error) {
      this.logger.error('Failed to mark task as synced', { error });
    }
  }

  /**
   * Mark task as failed
   */
  async markAsFailed(taskId: string): Promise<void> {
    try {
      const task = this.tasks.find(t => t.id === taskId);
      if (task) {
        this.syncState.failedTasks.push(task);
        this.logger.warn('Task sync failed', { taskId });
      }
    } catch (error) {
      this.logger.error('Failed to mark task as failed', { error });
    }
  }

  /**
   * Get sync state
   */
  getSyncState(): TaskSyncState {
    return {
      ...this.syncState,
      lastSyncTime: new Date(),
      pendingTasks: this.getPendingTasks(),
    };
  }

  /**
   * Get task statistics
   */
  getStatistics() {
    return {
      totalTasks: this.tasks.length,
      pendingTasks: this.getPendingTasks().length,
      syncedTasks: this.syncState.syncedTasks.length,
      failedTasks: this.syncState.failedTasks.length,
      totalSynced: this.syncState.totalSynced,
      completedTasks: this.getTasksByStatus('completed').length,
      inProgressTasks: this.getTasksByStatus('in-progress').length,
      highPriorityTasks: this.tasks.filter(t => t.priority === 'high').length,
    };
  }

  /**
   * Clear completed tasks older than days
   */
  async clearCompletedTasks(days: number = 30): Promise<void> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      const beforeCount = this.tasks.length;
      this.tasks = this.tasks.filter(
        t => !(t.status === 'completed' && t.updatedAt < cutoffDate)
      );
      const removedCount = beforeCount - this.tasks.length;

      await this.saveTasks();
      this.logger.info('Completed tasks cleared', { removed: removedCount, days });
    } catch (error) {
      this.logger.error('Failed to clear completed tasks', { error });
    }
  }

  /**
   * Export tasks
   */
  exportTasks(): string {
    return JSON.stringify({
      tasks: this.tasks,
      syncState: this.syncState,
      statistics: this.getStatistics(),
    }, null, 2);
  }

  /**
   * Clear all tasks
   */
  async clearAll(): Promise<void> {
    try {
      this.tasks = [];
      this.syncState = {
        lastSyncTime: new Date(),
        pendingTasks: [],
        syncedTasks: [],
        failedTasks: [],
        totalSynced: 0,
      };
      await AsyncStorage.removeItem('tasks');
      this.logger.info('All tasks cleared');
    } catch (error) {
      this.logger.error('Failed to clear all tasks', { error });
    }
  }
}
