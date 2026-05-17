import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Logger } from '@/services/monitoring/logger';
import { Analytics } from '@/services/monitoring/analytics';
import { DebugDashboard } from '@/services/monitoring/debug-dashboard';
import { PerformanceMonitor } from '@/services/monitoring/performance-monitor';

export default function MonitoringDashboardScreen() {
  const logger = Logger.getInstance();
  const analytics = Analytics.getInstance();
  const dashboard = DebugDashboard.getInstance();
  const performanceMonitor = PerformanceMonitor.getInstance();

  const [dashboardSummary, setDashboardSummary] = useState<any>(null);
  const [performanceSummary, setPerformanceSummary] = useState<any>(null);
  const [logCount, setLogCount] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    updateDashboard();
    const interval = setInterval(updateDashboard, 2000);
    return () => clearInterval(interval);
  }, []);

  const updateDashboard = () => {
    setDashboardSummary(dashboard.getDashboardSummary());
    setPerformanceSummary(performanceMonitor.getPerformanceSummary());
    setLogCount(logger.getLogCount());
    setIsRecording(dashboard.getCurrentSession() !== null);
    setRefreshKey(prev => prev + 1);
  };

  const handleStartRecording = () => {
    const sessionId = dashboard.startRecording();
    Alert.alert('Recording Started', `Session ID: ${sessionId}`);
    updateDashboard();
  };

  const handleStopRecording = async () => {
    const session = await dashboard.stopRecording();
    if (session) {
      Alert.alert('Recording Stopped', `Duration: ${session.duration}ms\nMetrics: ${session.metrics.length}`);
    }
    updateDashboard();
  };

  const handleExportLogs = () => {
    const logs = logger.exportLogs();
    Alert.alert('Logs Exported', `Total logs: ${logCount}\nSize: ${logs.length} bytes`);
  };

  const handleExportSession = () => {
    const currentSession = dashboard.getCurrentSession();
    if (!currentSession) {
      Alert.alert('No Active Session', 'Start recording first');
      return;
    }

    const exported = dashboard.exportSession(currentSession.id);
    if (exported) {
      Alert.alert('Session Exported', `Size: ${exported.length} bytes`);
    }
  };

  const handleClearLogs = () => {
    Alert.alert('Clear Logs', 'Are you sure?', [
      { text: 'Cancel', onPress: () => {} },
      {
        text: 'Clear',
        onPress: async () => {
          await logger.clearAll();
          updateDashboard();
          Alert.alert('Logs Cleared');
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>📊 Monitoring Dashboard</Text>
      </View>

      {/* Recording Status */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🔴 Recording Status</Text>
        <Text style={styles.status}>
          {isRecording ? '🔴 RECORDING' : '⚫ STOPPED'}
        </Text>
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.button, isRecording && styles.buttonDisabled]}
            onPress={handleStartRecording}
            disabled={isRecording}
          >
            <Text style={styles.buttonText}>Start Recording</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.button, !isRecording && styles.buttonDisabled]}
            onPress={handleStopRecording}
            disabled={!isRecording}
          >
            <Text style={styles.buttonText}>Stop Recording</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Current Session */}
      {dashboardSummary?.currentSession && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📝 Current Session</Text>
          <Text style={styles.metric}>Duration: {dashboardSummary.currentSession.duration}ms</Text>
          <Text style={styles.metric}>Metrics: {dashboardSummary.currentSession.metrics}</Text>
          <Text style={styles.metric}>Events: {dashboardSummary.currentSession.events}</Text>
          <Text style={styles.metric}>Errors: {dashboardSummary.currentSession.errors}</Text>
          <Text style={styles.metric}>Warnings: {dashboardSummary.currentSession.warnings}</Text>
        </View>
      )}

      {/* Performance Summary */}
      {performanceSummary && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>⚡ Performance Metrics</Text>
          {Object.entries(performanceSummary).map(([category, stats]: [string, any]) => (
            <View key={category} style={styles.metricGroup}>
              <Text style={styles.metricCategory}>{category.toUpperCase()}</Text>
              <Text style={styles.metric}>Avg: {stats.avg.toFixed(2)}ms</Text>
              <Text style={styles.metric}>Min: {stats.min.toFixed(2)}ms</Text>
              <Text style={styles.metric}>Max: {stats.max.toFixed(2)}ms</Text>
              <Text style={styles.metric}>P95: {stats.p95.toFixed(2)}ms</Text>
            </View>
          ))}
        </View>
      )}

      {/* Logging */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📋 Logging</Text>
        <Text style={styles.metric}>Total Logs: {logCount}</Text>
        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.button} onPress={handleExportLogs}>
            <Text style={styles.buttonText}>Export Logs</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.button, styles.buttonDanger]} onPress={handleClearLogs}>
            <Text style={styles.buttonText}>Clear Logs</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Session Management */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>💾 Session Management</Text>
        <Text style={styles.metric}>Total Sessions: {dashboardSummary?.totalSessions || 0}</Text>
        <TouchableOpacity style={styles.button} onPress={handleExportSession}>
          <Text style={styles.buttonText}>Export Current Session</Text>
        </TouchableOpacity>
      </View>

      {/* Analytics */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📈 Analytics</Text>
        <Text style={styles.metric}>Sessions: {analytics.getSessionCount()}</Text>
        <Text style={styles.metric}>Events: {analytics.getEventCount()}</Text>
        <Text style={styles.metric}>Errors: {analytics.getErrorCount()}</Text>
      </View>

      {/* Performance Stats */}
      {dashboardSummary?.performanceStats && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🖥️ System Performance</Text>
          <Text style={styles.metric}>
            CPU Avg: {dashboardSummary.performanceStats.cpu.avg.toFixed(1)}%
          </Text>
          <Text style={styles.metric}>
            Memory Avg: {dashboardSummary.performanceStats.memory.avg.toFixed(1)}MB
          </Text>
          <Text style={styles.metric}>
            Battery Avg: {dashboardSummary.performanceStats.battery.avg.toFixed(1)}%
          </Text>
          <Text style={styles.metric}>
            Network Avg: {dashboardSummary.performanceStats.network.avg.toFixed(1)}KB/s
          </Text>
        </View>
      )}

      <View style={styles.spacer} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    padding: 16,
    backgroundColor: '#2c3e50',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  card: {
    margin: 12,
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    color: '#2c3e50',
  },
  status: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
    color: '#e74c3c',
  },
  metric: {
    fontSize: 14,
    marginVertical: 4,
    color: '#555',
  },
  metricGroup: {
    marginVertical: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  metricCategory: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3498db',
    marginBottom: 4,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#3498db',
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonDanger: {
    backgroundColor: '#e74c3c',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 12,
  },
  spacer: {
    height: 20,
  },
});
