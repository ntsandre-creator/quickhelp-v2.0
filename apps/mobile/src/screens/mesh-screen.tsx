import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  FlatList,
  Alert,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { useMesh } from '../contexts/mesh-context';
import { UnifiedPeer } from '../services/mesh/mesh-service';

export function MeshScreen() {
  const {
    peers,
    connectedPeers,
    isRunning,
    statistics,
    startMesh,
    stopMesh,
    connectToPeer,
    disconnectFromPeer,
    refreshPeers,
  } = useMesh();

  const [isLoading, setIsLoading] = useState(false);
  const [selectedPeer, setSelectedPeer] = useState<UnifiedPeer | null>(null);

  const handleToggleMesh = async () => {
    try {
      setIsLoading(true);
      if (isRunning) {
        await stopMesh();
        Alert.alert('Success', 'Mesh networking stopped');
      } else {
        await startMesh();
        Alert.alert('Success', 'Mesh networking started');
      }
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to toggle mesh');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnectToPeer = async (peerId: string) => {
    try {
      setIsLoading(true);
      const success = await connectToPeer(peerId);
      if (success) {
        Alert.alert('Success', 'Connected to peer');
      } else {
        Alert.alert('Error', 'Failed to connect to peer');
      }
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Connection failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnectFromPeer = async (peerId: string) => {
    try {
      setIsLoading(true);
      await disconnectFromPeer(peerId);
      Alert.alert('Success', 'Disconnected from peer');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Disconnection failed');
    } finally {
      setIsLoading(false);
    }
  };

  const getTransportLabel = (transport: string): string => {
    switch (transport) {
      case 'ble':
        return '📡 BLE';
      case 'wifi-direct':
        return '📶 Wi-Fi Direct';
      case 'both':
        return '📡📶 Both';
      default:
        return 'Unknown';
    }
  };

  const getSignalStrengthBar = (strength: number): string => {
    const bars = Math.ceil((strength + 100) / 20); // Convert RSSI to bars
    return '▓'.repeat(Math.max(1, Math.min(5, bars)));
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#fff' }}>
      {/* Mesh Status */}
      <View style={{ padding: 16, backgroundColor: '#f5f5f5', margin: 16, borderRadius: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 4 }}>Mesh Status</Text>
            <Text style={{ fontSize: 14, color: isRunning ? '#4caf50' : '#999' }}>
              {isRunning ? '🟢 Running' : '🔴 Stopped'}
            </Text>
          </View>

          <Switch
            value={isRunning}
            onValueChange={handleToggleMesh}
            disabled={isLoading}
            trackColor={{ false: '#ccc', true: '#81c784' }}
            thumbColor={isRunning ? '#4caf50' : '#f5f5f5'}
          />
        </View>
      </View>

      {/* Statistics */}
      {statistics && (
        <View style={{ padding: 16, backgroundColor: '#f5f5f5', margin: 16, borderRadius: 12 }}>
          <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 12 }}>Statistics</Text>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 14 }}>Total Peers:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>{statistics.totalPeers}</Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 14 }}>Connected:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#4caf50' }}>
              {statistics.connectedPeers}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 14 }}>Pending Sync:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>{statistics.pendingSyncItems}</Text>
          </View>

          {statistics.bleStats && (
            <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#ddd' }}>
              <Text style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>BLE:</Text>
              <Text style={{ fontSize: 12, color: '#666' }}>
                Scanning: {statistics.bleStats.isScanning ? 'Yes' : 'No'}
              </Text>
            </View>
          )}

          {statistics.wifiStats && (
            <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#ddd' }}>
              <Text style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>Wi-Fi Direct:</Text>
              <Text style={{ fontSize: 12, color: '#666' }}>
                Discovering: {statistics.wifiStats.isDiscovering ? 'Yes' : 'No'}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Connected Peers */}
      {connectedPeers.length > 0 && (
        <View style={{ padding: 16, margin: 16 }}>
          <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 12 }}>
            Connected Peers ({connectedPeers.length})
          </Text>

          <FlatList
            data={connectedPeers}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            renderItem={({ item }) => (
              <View
                style={{
                  padding: 12,
                  backgroundColor: '#e8f5e9',
                  borderRadius: 8,
                  marginBottom: 8,
                  borderLeftWidth: 4,
                  borderLeftColor: '#4caf50',
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={{ fontWeight: 'bold', flex: 1 }}>{item.name}</Text>
                  <Text style={{ fontSize: 12, color: '#666' }}>{getTransportLabel(item.transport)}</Text>
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={{ fontSize: 12, color: '#666' }}>ID: {item.id.slice(0, 8)}...</Text>
                  <Text style={{ fontSize: 12, color: '#666' }}>
                    Signal: {getSignalStrengthBar(item.signalStrength)}
                  </Text>
                </View>

                {item.distance && (
                  <Text style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
                    Distance: {item.distance.toFixed(1)}m
                  </Text>
                )}

                <TouchableOpacity
                  onPress={() => handleDisconnectFromPeer(item.id)}
                  disabled={isLoading}
                  style={{
                    backgroundColor: '#f44336',
                    padding: 8,
                    borderRadius: 6,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>Disconnect</Text>
                </TouchableOpacity>
              </View>
            )}
          />
        </View>
      )}

      {/* Available Peers */}
      {peers.length > 0 && (
        <View style={{ padding: 16, margin: 16 }}>
          <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 12 }}>
            Available Peers ({peers.filter((p) => !p.isConnected).length})
          </Text>

          <FlatList
            data={peers.filter((p) => !p.isConnected)}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => setSelectedPeer(item)}
                style={{
                  padding: 12,
                  backgroundColor: '#f5f5f5',
                  borderRadius: 8,
                  marginBottom: 8,
                  borderLeftWidth: 4,
                  borderLeftColor: '#0a7ea4',
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={{ fontWeight: 'bold', flex: 1 }}>{item.name}</Text>
                  <Text style={{ fontSize: 12, color: '#666' }}>{getTransportLabel(item.transport)}</Text>
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={{ fontSize: 12, color: '#666' }}>ID: {item.id.slice(0, 8)}...</Text>
                  <Text style={{ fontSize: 12, color: '#666' }}>
                    Signal: {getSignalStrengthBar(item.signalStrength)}
                  </Text>
                </View>

                {item.distance && (
                  <Text style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
                    Distance: {item.distance.toFixed(1)}m
                  </Text>
                )}

                <TouchableOpacity
                  onPress={() => handleConnectToPeer(item.id)}
                  disabled={isLoading}
                  style={{
                    backgroundColor: '#0a7ea4',
                    padding: 8,
                    borderRadius: 6,
                    alignItems: 'center',
                  }}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>Connect</Text>
                  )}
                </TouchableOpacity>
              </TouchableOpacity>
            )}
          />
        </View>
      )}

      {/* No Peers */}
      {isRunning && peers.length === 0 && (
        <View style={{ padding: 16, margin: 16, alignItems: 'center' }}>
          <Text style={{ fontSize: 14, color: '#999', marginBottom: 8 }}>No peers discovered</Text>
          <Text style={{ fontSize: 12, color: '#999' }}>
            Make sure other QuickHelp users are nearby and have mesh networking enabled
          </Text>
        </View>
      )}

      {/* Mesh Not Running */}
      {!isRunning && (
        <View style={{ padding: 16, margin: 16, alignItems: 'center' }}>
          <Text style={{ fontSize: 14, color: '#999', marginBottom: 8 }}>Mesh networking is off</Text>
          <Text style={{ fontSize: 12, color: '#999' }}>
            Enable mesh networking to discover and connect with nearby peers
          </Text>
        </View>
      )}

      {/* Refresh Button */}
      <TouchableOpacity
        onPress={refreshPeers}
        disabled={isLoading}
        style={{
          backgroundColor: '#0a7ea4',
          margin: 16,
          padding: 12,
          borderRadius: 8,
          alignItems: 'center',
        }}
      >
        {isLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={{ color: '#fff', fontWeight: 'bold' }}>Refresh Peers</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}
