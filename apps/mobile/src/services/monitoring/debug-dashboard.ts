import AsyncStorage from '@react-native-async-storage/async-storage';
import { Logger } from './logger';
import { Analytics } from './analytics';

export interface DebugMetric {
  name: string;
  value: number | string | boolean;
  unit?: string;
  timestamp: Date;
  category: string;
}

export interface DebugSession {
  id: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  metrics: DebugMetric[];
  events: string[];
  errors: string[];
  warnings: string[];
}

export interface PerformanceProfile {
  cpuUsage: number;
  memoryUsage: number;
  batteryUsage: number;
  networkUsage: number;
  timestamp: Date;
}

export class DebugDashboard {
  private static instance: DebugDashboard;
  private logger = Logger.getInstance();
  private analytics = Analytics.getInstance();
  private currentSession: DebugSession | null = null;
  private sessions: DebugSession[] = [];
  private metrics: DebugMetric[] = [];
  private performanceProfiles: PerformanceProfile[] = [];
  private isRecording = false;

  private constructor() {
    this.loadSessions();
  }

  static getInstance(): DebugDashboard {
    if (!DebugDashboard.instance) {
      DebugDashboard.instance = new DebugDashboard();
    }
    return DebugDashboard.instance;
  }

  /**
   * Load sessions from storage
   */
  private async loadSessions() {
    try {
      const stored = await AsyncStorage.getItem('debug_sessions');
      if (stored) {
        this.sessions = JSON.parse(stored);
        this.logger.debug('Debug sessions loaded', { count: this.sessions.length });
      }
    } catch (error) {
      this.logger.error('Failed to load debug sessions', { error });
    }
  }

  /**
   * Save sessions to storage
   */
  private async saveSessions() {
    try {
      await AsyncStorage.setItem('debug_sessions', JSON.stringify(this.sessions.slice(-100)));
    } catch (error) {
      this.logger.error('Failed to save debug sessions', { error });
    }
  }

  /**
   * Start recording debug session
   */
  startRecording(): string {
    const sessionId = `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    this.currentSession = {
      id: sessionId,
      startTime: new Date(),
      metrics: [],
      events: [],
      errors: [],
      warnings: [],
    };

    this.isRecording = true;
    this.logger.info('Debug recording started', { sessionId });

    return sessionId;
  }

  /**
   * Stop recording debug session
   */
  async stopRecording(): Promise<DebugSession | null> {
    if (!this.currentSession) {
      this.logger.warn('No active recording session');
      return null;
    }

    this.currentSession.endTime = new Date();
    this.currentSession.duration = this.currentSession.endTime.getTime() - this.currentSession.startTime.getTime();

    this.sessions.push(this.currentSession);
    await this.saveSessions();

    const session = this.currentSession;
    this.currentSession = null;
    this.isRecording = false;

    this.logger.info('Debug recording stopped', {
      sessionId: session.id,
      duration: session.duration,
      metrics: session.metrics.length,
    });

    return session;
  }

  /**
   * Record metric
   */
  recordMetric(name: string, value: number | string | boolean, category: string, unit?: string) {
    const metric: DebugMetric = {
      name,
      value,
      unit,
      timestamp: new Date(),
      category,
    };

    this.metrics.push(metric);

    if (this.currentSession) {
      this.currentSession.metrics.push(metric);
    }

    this.logger.debug('Metric recorded', { name, value, category });
  }

  /**
   * Record event
   */
  recordEvent(event: string) {
    if (this.currentSession) {
      this.currentSession.events.push(`[${new Date().toISOString()}] ${event}`);
    }

    this.logger.debug('Event recorded', { event });
  }

  /**
   * Record error
   */
  recordError(error: string | Error) {
    const errorMsg = error instanceof Error ? error.message : error;

    if (this.currentSession) {
      this.currentSession.errors.push(`[${new Date().toISOString()}] ${errorMsg}`);
    }

    this.logger.error('Error recorded', { error: errorMsg });
  }

  /**
   * Record warning
   */
  recordWarning(warning: string) {
    if (this.currentSession) {
      this.currentSession.warnings.push(`[${new Date().toISOString()}] ${warning}`);
    }

    this.logger.warn('Warning recorded', { warning });
  }

  /**
   * Record performance profile
   */
  recordPerformanceProfile(profile: Omit<PerformanceProfile, 'timestamp'>) {
    const fullProfile: PerformanceProfile = {
      ...profile,
      timestamp: new Date(),
    };

    this.performanceProfiles.push(fullProfile);

    this.recordMetric(`cpu_${profile.cpuUsage}`, profile.cpuUsage, 'performance', '%');
    this.recordMetric(`memory_${profile.memoryUsage}`, profile.memoryUsage, 'performance', 'MB');
    this.recordMetric(`battery_${profile.batteryUsage}`, profile.batteryUsage, 'performance', '%');
    this.recordMetric(`network_${profile.networkUsage}`, profile.networkUsage, 'performance', 'KB/s');
  }

  /**
   * Get current session
   */
  getCurrentSession(): DebugSession | null {
    return this.currentSession;
  }

  /**
   * Get session by ID
   */
  getSession(sessionId: string): DebugSession | undefined {
    return this.sessions.find(s => s.id === sessionId);
  }

  /**
   * Get all sessions
   */
  getAllSessions(): DebugSession[] {
    return this.sessions;
  }

  /**
   * Get metrics by category
   */
  getMetricsByCategory(category: string): DebugMetric[] {
    return this.metrics.filter(m => m.category === category);
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats() {
    if (this.performanceProfiles.length === 0) {
      return null;
    }

    const cpuValues = this.performanceProfiles.map(p => p.cpuUsage);
    const memoryValues = this.performanceProfiles.map(p => p.memoryUsage);
    const batteryValues = this.performanceProfiles.map(p => p.batteryUsage);
    const networkValues = this.performanceProfiles.map(p => p.networkUsage);

    return {
      cpu: {
        avg: cpuValues.reduce((a, b) => a + b, 0) / cpuValues.length,
        max: Math.max(...cpuValues),
        min: Math.min(...cpuValues),
      },
      memory: {
        avg: memoryValues.reduce((a, b) => a + b, 0) / memoryValues.length,
        max: Math.max(...memoryValues),
        min: Math.min(...memoryValues),
      },
      battery: {
        avg: batteryValues.reduce((a, b) => a + b, 0) / batteryValues.length,
        max: Math.max(...batteryValues),
        min: Math.min(...batteryValues),
      },
      network: {
        avg: networkValues.reduce((a, b) => a + b, 0) / networkValues.length,
        max: Math.max(...networkValues),
        min: Math.min(...networkValues),
      },
    };
  }

  /**
   * Get dashboard summary
   */
  getDashboardSummary() {
    const currentSession = this.currentSession;
    const lastSession = this.sessions[this.sessions.length - 1];
    const performanceStats = this.getPerformanceStats();

    return {
      isRecording: this.isRecording,
      currentSession: currentSession ? {
        id: currentSession.id,
        duration: new Date().getTime() - currentSession.startTime.getTime(),
        metrics: currentSession.metrics.length,
        events: currentSession.events.length,
        errors: currentSession.errors.length,
        warnings: currentSession.warnings.length,
      } : null,
      lastSession: lastSession ? {
        id: lastSession.id,
        duration: lastSession.duration,
        metrics: lastSession.metrics.length,
        events: lastSession.events.length,
        errors: lastSession.errors.length,
        warnings: lastSession.warnings.length,
      } : null,
      totalSessions: this.sessions.length,
      performanceStats,
    };
  }

  /**
   * Export session as JSON
   */
  exportSession(sessionId: string): string | null {
    const session = this.getSession(sessionId);
    if (!session) return null;

    return JSON.stringify({
      session,
      performance: this.getPerformanceStats(),
      exportTime: new Date().toISOString(),
    }, null, 2);
  }

  /**
   * Export all sessions
   */
  exportAllSessions(): string {
    return JSON.stringify({
      sessions: this.sessions,
      performance: this.getPerformanceStats(),
      exportTime: new Date().toISOString(),
    }, null, 2);
  }

  /**
   * Clear old sessions (older than days)
   */
  async clearOldSessions(days: number = 7): Promise<void> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      const beforeCount = this.sessions.length;
      this.sessions = this.sessions.filter(s => s.startTime > cutoffDate);
      const removedCount = beforeCount - this.sessions.length;

      await this.saveSessions();
      this.logger.info('Old debug sessions cleared', { removed: removedCount, days });
    } catch (error) {
      this.logger.error('Failed to clear old sessions', { error });
    }
  }

  /**
   * Clear all data
   */
  async clearAll(): Promise<void> {
    try {
      this.sessions = [];
      this.metrics = [];
      this.performanceProfiles = [];
      this.currentSession = null;
      this.isRecording = false;

      await AsyncStorage.removeItem('debug_sessions');
      this.logger.info('All debug data cleared');
    } catch (error) {
      this.logger.error('Failed to clear debug data', { error });
    }
  }
}
