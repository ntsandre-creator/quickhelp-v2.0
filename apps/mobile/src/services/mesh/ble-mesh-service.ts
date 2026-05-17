/**
 * BLE Mesh Networking Service
 * Handles peer discovery and data synchronization over Bluetooth Low Energy
 */

import { NativeModules, NativeEventEmitter, Platform } from 'react-native';
import { BleManager } from 'react-native-ble-plx';

export interface Peer {
  id: string;
  name: string;
  rssi: number;
  lastSeen: Date;
  isConnected: boolean;
  distance?: number;
}

export interface MeshMessage {
  id: string;
  senderId: string;
  recipientId: string;
  type: 'sync' | 'payment' | 'message' | 'task';
  payload: any;
  timestamp: Date;
  signature: string;
}

export class BLEMeshService {
  private bleManager: BleManager;
  private peers: Map<string, Peer> = new Map();
  private messageQueue: MeshMessage[] = [];
  private isScanning = false;
  private connectedPeers: Set<string> = new Set();
  private eventEmitter: NativeEventEmitter | null = null;

  // BLE Configuration
  private readonly SERVICE_UUID = '0000180A-0000-1000-8000-00805F9B34FB';
  private readonly CHARACTERISTIC_UUID = '00002A29-0000-1000-8000-00805F9B34FB';
  private readonly MESH_SERVICE_UUID = 'QUICKHELP-MESH-SERVICE';
  private readonly MESH_CHAR_UUID = 'QUICKHELP-MESH-CHAR';

  constructor() {
    this.bleManager = new BleManager();
    this.setupEventListeners();
  }

  /**
   * Setup native event listeners
   */
  private setupEventListeners(): void {
    if (Platform.OS !== 'web') {
      try {
        this.eventEmitter = new NativeEventEmitter(NativeModules.BLEModule);
        this.eventEmitter.addListener('onPeerDiscovered', this.handlePeerDiscovered.bind(this));
        this.eventEmitter.addListener('onPeerLost', this.handlePeerLost.bind(this));
        this.eventEmitter.addListener('onMessageReceived', this.handleMessageReceived.bind(this));
      } catch (err) {
        console.warn('BLE native module not available:', err);
      }
    }
  }

  /**
   * Start BLE peer discovery
   */
  async startDiscovery(): Promise<void> {
    if (this.isScanning) {
      console.warn('Already scanning for peers');
      return;
    }

    try {
      this.isScanning = true;
      console.log('Starting BLE peer discovery...');

      // Start scanning for BLE devices
      this.bleManager.startDeviceScan(null, null, (error, device) => {
        if (error) {
          console.error('BLE scan error:', error);
          return;
        }

        if (!device) return;

        // Check if device is a QuickHelp peer
        if (device.name && device.name.includes('QuickHelp')) {
          this.handlePeerDiscovered({
            id: device.id,
            name: device.name,
            rssi: device.rssi || 0,
          });
        }
      });

      // Stop scanning after 30 seconds
      setTimeout(() => {
        this.stopDiscovery();
      }, 30000);
    } catch (err) {
      console.error('Failed to start BLE discovery:', err);
      this.isScanning = false;
    }
  }

  /**
   * Stop BLE peer discovery
   */
  async stopDiscovery(): Promise<void> {
    try {
      await this.bleManager.stopDeviceScan();
      this.isScanning = false;
      console.log('Stopped BLE peer discovery');
    } catch (err) {
      console.error('Failed to stop BLE discovery:', err);
    }
  }

  /**
   * Handle peer discovered
   */
  private handlePeerDiscovered(peerData: any): void {
    const peer: Peer = {
      id: peerData.id,
      name: peerData.name || 'Unknown',
      rssi: peerData.rssi || 0,
      lastSeen: new Date(),
      isConnected: false,
      distance: this.calculateDistance(peerData.rssi),
    };

    this.peers.set(peer.id, peer);
    console.log(`Peer discovered: ${peer.name} (${peer.distance}m away)`);
  }

  /**
   * Handle peer lost
   */
  private handlePeerLost(peerId: string): void {
    this.peers.delete(peerId);
    this.connectedPeers.delete(peerId);
    console.log(`Peer lost: ${peerId}`);
  }

  /**
   * Connect to peer
   */
  async connectToPeer(peerId: string): Promise<boolean> {
    try {
      const device = await this.bleManager.connectToDevice(peerId);
      await device.discoverAllServicesAndCharacteristics();

      this.connectedPeers.add(peerId);
      const peer = this.peers.get(peerId);
      if (peer) {
        peer.isConnected = true;
      }

      console.log(`Connected to peer: ${peerId}`);
      return true;
    } catch (err) {
      console.error(`Failed to connect to peer ${peerId}:`, err);
      return false;
    }
  }

  /**
   * Disconnect from peer
   */
  async disconnectFromPeer(peerId: string): Promise<void> {
    try {
      await this.bleManager.cancelDeviceConnection(peerId);
      this.connectedPeers.delete(peerId);

      const peer = this.peers.get(peerId);
      if (peer) {
        peer.isConnected = false;
      }

      console.log(`Disconnected from peer: ${peerId}`);
    } catch (err) {
      console.error(`Failed to disconnect from peer ${peerId}:`, err);
    }
  }

  /**
   * Send message to peer
   */
  async sendMessage(message: MeshMessage): Promise<boolean> {
    try {
      if (!this.connectedPeers.has(message.recipientId)) {
        // Queue message if peer not connected
        this.messageQueue.push(message);
        console.log(`Message queued for ${message.recipientId}`);
        return false;
      }

      const device = await this.bleManager.connectToDevice(message.recipientId);
      const services = await device.discoverAllServicesAndCharacteristics();

      // Find QuickHelp service
      const service = services.find((s) => s.uuid === this.MESH_SERVICE_UUID);
      if (!service) {
        console.warn('QuickHelp mesh service not found on peer');
        return false;
      }

      // Find characteristic
      const characteristic = service.characteristics.find(
        (c) => c.uuid === this.MESH_CHAR_UUID
      );
      if (!characteristic) {
        console.warn('QuickHelp mesh characteristic not found');
        return false;
      }

      // Send message
      const messageData = JSON.stringify(message);
      const base64Data = Buffer.from(messageData).toString('base64');

      await device.writeCharacteristicWithResponseForService(
        this.MESH_SERVICE_UUID,
        this.MESH_CHAR_UUID,
        base64Data
      );

      console.log(`Message sent to ${message.recipientId}`);
      return true;
    } catch (err) {
      console.error('Failed to send message:', err);
      this.messageQueue.push(message);
      return false;
    }
  }

  /**
   * Handle message received
   */
  private handleMessageReceived(messageData: any): void {
    try {
      const message: MeshMessage = JSON.parse(messageData);
      console.log(`Message received from ${message.senderId}: ${message.type}`);

      // Emit event for listeners
      // This should be connected to a global event emitter
    } catch (err) {
      console.error('Failed to parse received message:', err);
    }
  }

  /**
   * Get all discovered peers
   */
  getPeers(): Peer[] {
    return Array.from(this.peers.values());
  }

  /**
   * Get connected peers
   */
  getConnectedPeers(): Peer[] {
    return Array.from(this.peers.values()).filter((p) => p.isConnected);
  }

  /**
   * Calculate distance from RSSI
   * Formula: distance = 10^((RSSI - TxPower) / (10 * N))
   * TxPower = -59 (typical for BLE)
   * N = 2 (path loss exponent)
   */
  private calculateDistance(rssi: number): number {
    const txPower = -59;
    const n = 2;
    return Math.pow(10, (rssi - txPower) / (10 * n));
  }

  /**
   * Get pending messages
   */
  getPendingMessages(): MeshMessage[] {
    return [...this.messageQueue];
  }

  /**
   * Clear pending messages
   */
  clearPendingMessages(): void {
    this.messageQueue = [];
  }

  /**
   * Get mesh statistics
   */
  getStatistics(): {
    totalPeers: number;
    connectedPeers: number;
    pendingMessages: number;
    isScanning: boolean;
  } {
    return {
      totalPeers: this.peers.size,
      connectedPeers: this.connectedPeers.size,
      pendingMessages: this.messageQueue.length,
      isScanning: this.isScanning,
    };
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    try {
      await this.stopDiscovery();

      // Disconnect from all peers
      for (const peerId of this.connectedPeers) {
        await this.disconnectFromPeer(peerId);
      }

      if (this.eventEmitter) {
        this.eventEmitter.removeAllListeners();
      }

      console.log('BLE Mesh Service cleaned up');
    } catch (err) {
      console.error('Error during cleanup:', err);
    }
  }
}

// Singleton instance
let bleMeshServiceInstance: BLEMeshService | null = null;

export function getBLEMeshService(): BLEMeshService {
  if (!bleMeshServiceInstance) {
    bleMeshServiceInstance = new BLEMeshService();
  }
  return bleMeshServiceInstance;
}
