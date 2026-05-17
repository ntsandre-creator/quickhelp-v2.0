import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Logger } from '../logger';
import { Analytics } from '../analytics';
import { DebugDashboard } from '../debug-dashboard';
import { PerformanceMonitor } from '../performance-monitor';

describe('Logger Service', () => {
  let logger: Logger;

  beforeEach(() => {
    logger = Logger.getInstance();
  });

  afterEach(async () => {
    await logger.clearAll();
  });

  it('should log debug message', () => {
    logger.debug('Test debug', { key: 'value' });
    expect(logger.getLogCount()).toBeGreaterThan(0);
  });

  it('should log info message', () => {
    logger.info('Test info', { key: 'value' });
    expect(logger.getLogCount()).toBeGreaterThan(0);
  });

  it('should log warning message', () => {
    logger.warn('Test warning', { key: 'value' });
    expect(logger.getLogCount()).toBeGreaterThan(0);
  });

  it('should log error message', () => {
    logger.error('Test error', { key: 'value' });
    expect(logger.getLogCount()).toBeGreaterThan(0);
  });

  it('should get logs by level', () => {
    logger.info('Info message');
    logger.warn('Warning message');
    logger.error('Error message');

    const infoLogs = logger.getLogsByLevel('INFO');
    expect(infoLogs.length).toBeGreaterThan(0);
  });

  it('should export logs', () => {
    logger.info('Test message');
    const exported = logger.exportLogs();
    expect(exported).toBeDefined();
    expect(exported.length).toBeGreaterThan(0);
  });
});

describe('Analytics Service', () => {
  let analytics: Analytics;

  beforeEach(() => {
    analytics = Analytics.getInstance();
  });

  it('should start session', () => {
    analytics.startSession();
    expect(analytics.getSessionCount()).toBeGreaterThan(0);
  });

  it('should track event', () => {
    analytics.trackEvent('test_event');
    expect(analytics.getEventCount()).toBeGreaterThan(0);
  });

  it('should track error', () => {
    analytics.trackError('test_error');
    expect(analytics.getErrorCount()).toBeGreaterThan(0);
  });

  it('should track custom metric', () => {
    analytics.trackCustomMetric('test_metric', 100);
    const metrics = analytics.getMetrics();
    expect(metrics.length).toBeGreaterThan(0);
  });

  it('should get session count', () => {
    analytics.startSession();
    expect(analytics.getSessionCount()).toBeGreaterThan(0);
  });
});

describe('Debug Dashboard', () => {
  let dashboard: DebugDashboard;

  beforeEach(() => {
    dashboard = DebugDashboard.getInstance();
  });

  afterEach(async () => {
    await dashboard.clearAll();
  });

  it('should start recording', () => {
    const sessionId = dashboard.startRecording();
    expect(sessionId).toBeDefined();
    expect(dashboard.getCurrentSession()).toBeDefined();
  });

  it('should stop recording', async () => {
    dashboard.startRecording();
    const session = await dashboard.stopRecording();
    expect(session).toBeDefined();
    expect(session?.duration).toBeGreaterThan(0);
  });

  it('should record metric', () => {
    dashboard.startRecording();
    dashboard.recordMetric('test_metric', 100, 'test');
    const session = dashboard.getCurrentSession();
    expect(session?.metrics.length).toBeGreaterThan(0);
  });

  it('should record event', () => {
    dashboard.startRecording();
    dashboard.recordEvent('test_event');
    const session = dashboard.getCurrentSession();
    expect(session?.events.length).toBeGreaterThan(0);
  });

  it('should record error', () => {
    dashboard.startRecording();
    dashboard.recordError('test_error');
    const session = dashboard.getCurrentSession();
    expect(session?.errors.length).toBeGreaterThan(0);
  });

  it('should record warning', () => {
    dashboard.startRecording();
    dashboard.recordWarning('test_warning');
    const session = dashboard.getCurrentSession();
    expect(session?.warnings.length).toBeGreaterThan(0);
  });

  it('should get dashboard summary', () => {
    dashboard.startRecording();
    const summary = dashboard.getDashboardSummary();
    expect(summary).toBeDefined();
    expect(summary.isRecording).toBe(true);
  });

  it('should export session', async () => {
    const sessionId = dashboard.startRecording();
    dashboard.recordMetric('test', 100, 'test');
    await dashboard.stopRecording();

    const exported = dashboard.exportSession(sessionId);
    expect(exported).toBeDefined();
  });
});

describe('Performance Monitor', () => {
  let monitor: PerformanceMonitor;

  beforeEach(() => {
    monitor = PerformanceMonitor.getInstance();
  });

  afterEach(() => {
    monitor.clearAll();
  });

  it('should start and end measure', () => {
    const end = monitor.startMeasure('test_operation');
    setTimeout(end, 10);

    // Wait for async operation
    return new Promise(resolve => setTimeout(resolve, 20));
  });

  it('should measure async operation', async () => {
    const result = await monitor.measureAsync('test_async', async () => {
      return new Promise(resolve => setTimeout(() => resolve('result'), 10));
    });

    expect(result).toBe('result');
    const metrics = monitor.getAllMetrics();
    expect(metrics.length).toBeGreaterThan(0);
  });

  it('should measure sync operation', () => {
    const result = monitor.measureSync('test_sync', () => {
      return 'result';
    });

    expect(result).toBe('result');
    const metrics = monitor.getAllMetrics();
    expect(metrics.length).toBeGreaterThan(0);
  });

  it('should get average duration', async () => {
    await monitor.measureAsync('test_op', async () => {
      return new Promise(resolve => setTimeout(resolve, 10));
    });

    await monitor.measureAsync('test_op', async () => {
      return new Promise(resolve => setTimeout(resolve, 20));
    });

    const avg = monitor.getAverageDuration('test_op');
    expect(avg).toBeGreaterThan(0);
  });

  it('should get performance summary', async () => {
    await monitor.measureAsync('sync', async () => {
      return new Promise(resolve => setTimeout(resolve, 10));
    });

    const summary = monitor.getPerformanceSummary();
    expect(summary).toBeDefined();
  });

  it('should set custom threshold', () => {
    monitor.setThreshold('test_category', 100, 500);
    // Should not throw
  });

  it('should export metrics', async () => {
    await monitor.measureAsync('test', async () => {
      return new Promise(resolve => setTimeout(resolve, 10));
    });

    const exported = monitor.exportMetrics();
    expect(exported).toBeDefined();
    expect(exported.length).toBeGreaterThan(0);
  });

  it('should clear old metrics', async () => {
    await monitor.measureAsync('test', async () => {
      return new Promise(resolve => setTimeout(resolve, 10));
    });

    const beforeCount = monitor.getAllMetrics().length;
    monitor.clearOldMetrics(0); // Clear all
    const afterCount = monitor.getAllMetrics().length;

    expect(afterCount).toBeLessThanOrEqual(beforeCount);
  });
});

describe('Integration Tests', () => {
  let logger: Logger;
  let analytics: Analytics;
  let dashboard: DebugDashboard;
  let monitor: PerformanceMonitor;

  beforeEach(() => {
    logger = Logger.getInstance();
    analytics = Analytics.getInstance();
    dashboard = DebugDashboard.getInstance();
    monitor = PerformanceMonitor.getInstance();
  });

  afterEach(async () => {
    await logger.clearAll();
    await dashboard.clearAll();
    monitor.clearAll();
  });

  it('should integrate all monitoring services', async () => {
    // Start recording
    dashboard.startRecording();

    // Log events
    logger.info('Starting operation');
    analytics.trackEvent('operation_started');

    // Measure performance
    await monitor.measureAsync('integrated_test', async () => {
      return new Promise(resolve => setTimeout(resolve, 50));
    });

    // Record metrics
    dashboard.recordMetric('test_metric', 100, 'test');

    // Stop recording
    const session = await dashboard.stopRecording();

    expect(session).toBeDefined();
    expect(logger.getLogCount()).toBeGreaterThan(0);
    expect(analytics.getEventCount()).toBeGreaterThan(0);
    expect(monitor.getAllMetrics().length).toBeGreaterThan(0);
  });

  it('should handle errors in monitoring', async () => {
    dashboard.startRecording();

    try {
      await monitor.measureAsync('error_test', async () => {
        throw new Error('Test error');
      });
    } catch (error) {
      dashboard.recordError(error);
      analytics.trackError('test_error');
    }

    const session = await dashboard.stopRecording();
    expect(session?.errors.length).toBeGreaterThan(0);
    expect(analytics.getErrorCount()).toBeGreaterThan(0);
  });
});
