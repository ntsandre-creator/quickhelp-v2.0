import { Logger } from './logger';
import { DebugDashboard } from './debug-dashboard';

export interface PerformanceMetric {
  name: string;
  duration: number;
  timestamp: Date;
  category: string;
  metadata?: Record<string, any>;
}

export interface PerformanceThresholds {
  warning: number;
  critical: number;
}

export class PerformanceMonitor {
  private static instance: PerformanceMonitor;
  private logger = Logger.getInstance();
  private dashboard = DebugDashboard.getInstance();
  private metrics: PerformanceMetric[] = [];
  private thresholds: Map<string, PerformanceThresholds> = new Map([
    ['sync', { warning: 1000, critical: 5000 }],
    ['mesh', { warning: 500, critical: 2000 }],
    ['encryption', { warning: 100, critical: 500 }],
    ['storage', { warning: 200, critical: 1000 }],
    ['ui_render', { warning: 16, critical: 100 }],
  ]);

  private constructor() {}

  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor();
    }
    return PerformanceMonitor.instance;
  }

  /**
   * Start measuring performance
   */
  startMeasure(label: string): () => void {
    const startTime = performance.now();

    return () => {
      this.endMeasure(label, startTime);
    };
  }

  /**
   * End measuring performance
   */
  private endMeasure(label: string, startTime: number, metadata?: Record<string, any>) {
    const endTime = performance.now();
    const duration = endTime - startTime;

    this.recordMetric(label, duration, metadata);
  }

  /**
   * Measure async operation
   */
  async measureAsync<T>(
    label: string,
    fn: () => Promise<T>,
    metadata?: Record<string, any>
  ): Promise<T> {
    const startTime = performance.now();

    try {
      const result = await fn();
      const duration = performance.now() - startTime;
      this.recordMetric(label, duration, metadata);
      return result;
    } catch (error) {
      const duration = performance.now() - startTime;
      this.recordMetric(label, duration, { ...metadata, error: true });
      throw error;
    }
  }

  /**
   * Measure sync operation
   */
  measureSync<T>(
    label: string,
    fn: () => T,
    metadata?: Record<string, any>
  ): T {
    const startTime = performance.now();

    try {
      const result = fn();
      const duration = performance.now() - startTime;
      this.recordMetric(label, duration, metadata);
      return result;
    } catch (error) {
      const duration = performance.now() - startTime;
      this.recordMetric(label, duration, { ...metadata, error: true });
      throw error;
    }
  }

  /**
   * Record metric
   */
  private recordMetric(name: string, duration: number, metadata?: Record<string, any>) {
    const metric: PerformanceMetric = {
      name,
      duration,
      timestamp: new Date(),
      category: this.getCategory(name),
      metadata,
    };

    this.metrics.push(metric);

    // Check thresholds
    this.checkThresholds(metric);

    // Record in dashboard
    this.dashboard.recordMetric(`perf_${name}`, duration, 'performance', 'ms');
  }

  /**
   * Get category from name
   */
  private getCategory(name: string): string {
    if (name.includes('sync')) return 'sync';
    if (name.includes('mesh')) return 'mesh';
    if (name.includes('encrypt')) return 'encryption';
    if (name.includes('storage')) return 'storage';
    if (name.includes('render')) return 'ui_render';
    return 'other';
  }

  /**
   * Check thresholds
   */
  private checkThresholds(metric: PerformanceMetric) {
    const threshold = this.thresholds.get(metric.category);
    if (!threshold) return;

    if (metric.duration >= threshold.critical) {
      this.logger.error('Performance critical', {
        name: metric.name,
        duration: metric.duration,
        threshold: threshold.critical,
      });
      this.dashboard.recordError(`Performance critical: ${metric.name} took ${metric.duration}ms`);
    } else if (metric.duration >= threshold.warning) {
      this.logger.warn('Performance warning', {
        name: metric.name,
        duration: metric.duration,
        threshold: threshold.warning,
      });
      this.dashboard.recordWarning(`Performance warning: ${metric.name} took ${metric.duration}ms`);
    }
  }

  /**
   * Get metrics by category
   */
  getMetricsByCategory(category: string): PerformanceMetric[] {
    return this.metrics.filter(m => m.category === category);
  }

  /**
   * Get average duration by name
   */
  getAverageDuration(name: string): number {
    const metrics = this.metrics.filter(m => m.name === name);
    if (metrics.length === 0) return 0;

    const total = metrics.reduce((sum, m) => sum + m.duration, 0);
    return total / metrics.length;
  }

  /**
   * Get performance summary
   */
  getPerformanceSummary() {
    const categories = Array.from(this.thresholds.keys());

    const summary: Record<string, any> = {};

    for (const category of categories) {
      const metrics = this.getMetricsByCategory(category);
      if (metrics.length === 0) continue;

      const durations = metrics.map(m => m.duration);
      summary[category] = {
        count: metrics.length,
        avg: durations.reduce((a, b) => a + b, 0) / durations.length,
        min: Math.min(...durations),
        max: Math.max(...durations),
        p95: this.getPercentile(durations, 95),
        p99: this.getPercentile(durations, 99),
      };
    }

    return summary;
  }

  /**
   * Get percentile
   */
  private getPercentile(values: number[], percentile: number): number {
    const sorted = values.sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  /**
   * Set custom threshold
   */
  setThreshold(category: string, warning: number, critical: number) {
    this.thresholds.set(category, { warning, critical });
    this.logger.info('Performance threshold updated', { category, warning, critical });
  }

  /**
   * Get all metrics
   */
  getAllMetrics(): PerformanceMetric[] {
    return this.metrics;
  }

  /**
   * Clear old metrics
   */
  clearOldMetrics(minutes: number = 60): void {
    const cutoffTime = new Date();
    cutoffTime.setMinutes(cutoffTime.getMinutes() - minutes);

    const beforeCount = this.metrics.length;
    this.metrics = this.metrics.filter(m => m.timestamp > cutoffTime);
    const removedCount = beforeCount - this.metrics.length;

    this.logger.info('Old performance metrics cleared', { removed: removedCount, minutes });
  }

  /**
   * Export metrics
   */
  exportMetrics(): string {
    return JSON.stringify({
      metrics: this.metrics,
      summary: this.getPerformanceSummary(),
      exportTime: new Date().toISOString(),
    }, null, 2);
  }

  /**
   * Clear all metrics
   */
  clearAll(): void {
    this.metrics = [];
    this.logger.info('All performance metrics cleared');
  }
}
