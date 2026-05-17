import AsyncStorage from '@react-native-async-storage/async-storage';
import { Logger } from './logger';

export interface AnalyticsEvent {
  name: string;
  timestamp: Date;
  properties: Record<string, any>;
}

export interface AnalyticsMetrics {
  appSessions: number;
  totalUsageTime: number;
  peersDiscovered: number;
  messagesSync: number;
  tasksSynced: number;
  paymentsSynced: number;
  averageLatency: number;
  batteryUsage: number;
  dataUsage: number;
}

export class Analytics {
  private static instance: Analytics;
  private events: AnalyticsEvent[] = [];
  private metrics: AnalyticsMetrics = {
    appSessions: 0,
    totalUsageTime: 0,
    peersDiscovered: 0,
    messagesSync: 0,
    tasksSynced: 0,
    paymentsSynced: 0,
    averageLatency: 0,
    batteryUsage: 0,
    dataUsage: 0,
  };
  private logger = Logger.getInstance();
  private sessionStartTime: number = 0;

  private constructor() {
    this.loadMetrics();
  }

  static getInstance(): Analytics {
    if (!Analytics.instance) {
      Analytics.instance = new Analytics();
    }
    return Analytics.instance;
  }

  private async loadMetrics() {
    try {
      const stored = await AsyncStorage.getItem('analytics_metrics');
      if (stored) {
        this.metrics = JSON.parse(stored);
      }
    } catch (error) {
      this.logger.error('Failed to load analytics metrics', { error });
    }
  }

  private async saveMetrics() {
    try {
      await AsyncStorage.setItem('analytics_metrics', JSON.stringify(this.metrics));
    } catch (error) {
      this.logger.error('Failed to save analytics metrics', { error });
    }
  }

  startSession() {
    this.sessionStartTime = Date.now();
    this.metrics.appSessions += 1;
    this.saveMetrics();
    this.logger.info('Analytics session started');
  }

  endSession() {
    if (this.sessionStartTime > 0) {
      const sessionDuration = Date.now() - this.sessionStartTime;
      this.metrics.totalUsageTime += sessionDuration;
      this.saveMetrics();
      this.logger.info('Analytics session ended', { duration: sessionDuration });
    }
  }

  trackEvent(name: string, properties?: Record<string, any>) {
    const event: AnalyticsEvent = {
      name,
      timestamp: new Date(),
      properties: properties || {},
    };

    this.events.push(event);
    this.logger.debug('Analytics event tracked', { event });
  }

  trackPeerDiscovered() {
    this.metrics.peersDiscovered += 1;
    this.trackEvent('peer_discovered');
    this.saveMetrics();
  }

  trackMessageSynced() {
    this.metrics.messagesSync += 1;
    this.trackEvent('message_synced');
    this.saveMetrics();
  }

  trackTaskSynced() {
    this.metrics.tasksSynced += 1;
    this.trackEvent('task_synced');
    this.saveMetrics();
  }

  trackPaymentSynced() {
    this.metrics.paymentsSynced += 1;
    this.trackEvent('payment_synced');
    this.saveMetrics();
  }

  updateLatency(latency: number) {
    // Calculate running average
    const totalEvents = this.metrics.messagesSync + this.metrics.tasksSynced + this.metrics.paymentsSynced;
    if (totalEvents > 0) {
      this.metrics.averageLatency = 
        (this.metrics.averageLatency * (totalEvents - 1) + latency) / totalEvents;
    } else {
      this.metrics.averageLatency = latency;
    }
    this.saveMetrics();
  }

  updateBatteryUsage(percentage: number) {
    this.metrics.batteryUsage = percentage;
    this.saveMetrics();
  }

  updateDataUsage(bytes: number) {
    this.metrics.dataUsage += bytes;
    this.saveMetrics();
  }

  getMetrics(): AnalyticsMetrics {
    return { ...this.metrics };
  }

  getEvents(count: number = 100): AnalyticsEvent[] {
    return this.events.slice(-count);
  }

  getEventsByName(name: string): AnalyticsEvent[] {
    return this.events.filter(e => e.name === name);
  }

  resetMetrics() {
    this.metrics = {
      appSessions: 0,
      totalUsageTime: 0,
      peersDiscovered: 0,
      messagesSync: 0,
      tasksSynced: 0,
      paymentsSynced: 0,
      averageLatency: 0,
      batteryUsage: 0,
      dataUsage: 0,
    };
    this.events = [];
    this.saveMetrics();
    this.logger.info('Analytics metrics reset');
  }

  exportMetrics(): string {
    return JSON.stringify({
      metrics: this.metrics,
      events: this.events,
    }, null, 2);
  }
}
