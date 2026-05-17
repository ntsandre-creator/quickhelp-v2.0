/**
 * Unified Mesh Networking Service
 * Combines BLE and Wi-Fi Direct for optimal peer-to-peer connectivity
 */

import { Platform } from 'react-native';
import { BLEMeshService, Peer as BLEPeer, MeshMessage as BLEMessage } from './ble-mesh-service';
import { WiFiDirectService, WiFiDirectPeer, WiFiDirectMessage } from './wifi-direct-service';
import { MeshRoutingService, Route } from '@quickhelp/mesh';

export interface UnifiedPeer {
  id: string;
  name: string;
  transport: 'ble' | 'wifi-direct' | 'both';
  isConnected: boolean;
  lastSeen: Date;
  signalStrength: number;
  distance?: number;
  ipAddress?: string;
}

export interface MeshSyncData {
  id: string;
  type: 'messages' | 'tasks' | 'transactions' | 'reputation';
  data: any;
  timestamp: Date;
  senderId: string;
  recipientId: string;
}

export class MeshService {
  private bleService: BLEMeshService | null = null;
  private wifiService: WiFiDirectService | null = null;
  private routingService: MeshRoutingService;
  private unifiedPeers: Map<string, UnifiedPeer> = new Map();
  private syncQueue: MeshSyncData[] = [];
  private isInitialized = false;
  private syncInterval: NodeJS.Timer | null = null;

  constructor() {
    this.routingService = new MeshRoutingService();
    this.initializeServices();
  }

  /**
   * Initialize mesh services based on platform
   */
  private initializeServices(): void {
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      // Initialize BLE on both iOS and Android
      this.bleService = new BLEMeshService();

      // Initialize Wi-Fi Direct on Android
      if (Platform.OS === 'android') {
        this.wifiService = new WiFiDirectService();
      }
    }

    this.isInitialized = true;
    console.log('Mesh Service initialized');
  }

  /**
   * Start mesh networking
   */
  async startMesh(): Promise<void> {
    if (!this.isInitialized) {
      throw new Error('Mesh Service not initialized');
    }

    try {
      console.log('Starting mesh networking...');

      // Start BLE discovery
      if (this.bleService) {
        await this.bleService.startDiscovery();
      }

      // Start Wi-Fi Direct discovery
      if (this.wifiService) {
        await this.wifiService.startDiscovery();
      }

      // Start sync loop
      this.startSyncLoop();

      console.log('Mesh networking started');
    } catch (err) {
      console.error('Failed to start mesh networking:', err);
      throw err;
    }
  }

  /**
   * Stop mesh networking
   */
  async stopMesh(): Promise<void> {
    try {
      console.log('Stopping mesh networking...');

      // Stop BLE
      if (this.bleService) {
        await this.bleService.stopDiscovery();
      }

      // Stop Wi-Fi Direct
      if (this.wifiService) {
        await this.wifiService.stopDiscovery();
      }

      // Stop sync loop
      this.stopSyncLoop();

      console.log('Mesh networking stopped');
    } catch (err) {
      console.error('Failed to stop mesh networking:', err);
    }
  }

  /**
   * Get all discovered peers
   */
  getPeers(): UnifiedPeer[] {
    const peers: UnifiedPeer[] = [];

    // Collect BLE peers
    if (this.bleService) {
      const blePeers = this.bleService.getPeers();
      blePeers.forEach((blePeer) => {
        const existing = this.unifiedPeers.get(blePeer.id);
        if (existing) {
          existing.transport = 'both';
        } else {
          const unified: UnifiedPeer = {
            id: blePeer.id,
            name: blePeer.name,
            transport: 'ble',
            isConnected: blePeer.isConnected,
            lastSeen: blePeer.lastSeen,
            signalStrength: blePeer.rssi || 0,
            distance: blePeer.distance,
          };
          this.unifiedPeers.set(blePeer.id, unified);
        }
      });
    }

    // Collect Wi-Fi Direct peers
    if (this.wifiService) {
      const wifiPeers = this.wifiService.getPeers();
      wifiPeers.forEach((wifiPeer) => {
        const existing = this.unifiedPeers.get(wifiPeer.id);
        if (existing) {
          existing.transport = 'both';
          existing.ipAddress = wifiPeer.ipAddress;
        } else {
          const unified: UnifiedPeer = {
            id: wifiPeer.id,
            name: wifiPeer.name,
            transport: 'wifi-direct',
            isConnected: wifiPeer.isConnected,
            lastSeen: wifiPeer.lastSeen,
            signalStrength: wifiPeer.signalStrength,
            ipAddress: wifiPeer.ipAddress,
          };
          this.unifiedPeers.set(wifiPeer.id, unified);
        }
      });
    }

    return Array.from(this.unifiedPeers.values());
  }

  /**
   * Get connected peers
   */
  getConnectedPeers(): UnifiedPeer[] {
    return this.getPeers().filter((p) => p.isConnected);
  }

  /**
   * Connect to peer (use best available transport)
   */
  async connectToPeer(peerId: string): Promise<boolean> {
    try {
      const peer = this.unifiedPeers.get(peerId);
      if (!peer) {
        console.warn(`Peer ${peerId} not found`);
        return false;
      }

      // Try Wi-Fi Direct first (faster)
      if (peer.transport === 'wifi-direct' || peer.transport === 'both') {
        if (this.wifiService) {
          const success = await this.wifiService.connectToPeer(peerId);
          if (success) {
            peer.isConnected = true;
            return true;
          }
        }
      }

      // Fallback to BLE
      if (peer.transport === 'ble' || peer.transport === 'both') {
        if (this.bleService) {
          const success = await this.bleService.connectToPeer(peerId);
          if (success) {
            peer.isConnected = true;
            return true;
          }
        }
      }

      return false;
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
      if (this.bleService) {
        await this.bleService.disconnectFromPeer(peerId);
      }

      if (this.wifiService) {
        await this.wifiService.disconnectFromPeer(peerId);
      }

      const peer = this.unifiedPeers.get(peerId);
      if (peer) {
        peer.isConnected = false;
      }
    } catch (err) {
      console.error(`Failed to disconnect from peer ${peerId}:`, err);
    }
  }

  /**
   * Queue data for synchronization
   */
  queueSync(data: MeshSyncData): void {
    this.syncQueue.push(data);
    console.log(`Sync queued: ${data.type} to ${data.recipientId}`);
  }

  /**
   * Start synchronization loop
   */
  private startSyncLoop(): void {
    this.syncInterval = setInterval(() => {
      this.processSyncQueue();
    }, 5000); // Sync every 5 seconds
  }

  /**
   * Stop synchronization loop
   */
  private stopSyncLoop(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  /**
   * Process sync queue
   */
  private async processSyncQueue(): Promise<void> {
    if (this.syncQueue.length === 0) {
      return;
    }

    console.log(`Processing ${this.syncQueue.length} sync items...`);

    const itemsToRemove: number[] = [];

    for (let i = 0; i < this.syncQueue.length; i++) {
      const syncData = this.syncQueue[i];

      // Find route to recipient
      const peers = this.getPeers();
      const peerIds = peers.map((p) => p.id);
      const route = this.routingService.findRoute(syncData.recipientId, peerIds);

      if (route && route.length > 0) {
        // Send through route
        const success = await this.sendThroughRoute(syncData, route);
        if (success) {
          itemsToRemove.push(i);
        }
      }
    }

    // Remove successfully sent items
    for (let i = itemsToRemove.length - 1; i >= 0; i--) {
      this.syncQueue.splice(itemsToRemove[i], 1);
    }
  }

  /**
   * Send data through route
   */
  private async sendThroughRoute(syncData: MeshSyncData, route: string[]): Promise<boolean> {
    try {
      for (let i = 0; i < route.length - 1; i++) {
        const fromPeerId = route[i];
        const toPeerId = route[i + 1];

        // Send via BLE or Wi-Fi Direct
        const peer = this.unifiedPeers.get(toPeerId);
        if (!peer) continue;

        if (peer.transport === 'wifi-direct' && this.wifiService) {
          const message: WiFiDirectMessage = {
            id: syncData.id,
            senderId: syncData.senderId,
            recipientId: syncData.recipientId,
            type: syncData.type as any,
            payload: syncData.data,
            timestamp: syncData.timestamp,
            signature: '', // Should be signed
          };

          const success = await this.wifiService.sendMessage(message);
          if (!success) return false;
        } else if (peer.transport === 'ble' && this.bleService) {
          const message: BLEMessage = {
            id: syncData.id,
            senderId: syncData.senderId,
            recipientId: syncData.recipientId,
            type: syncData.type as any,
            payload: syncData.data,
            timestamp: syncData.timestamp,
            signature: '', // Should be signed
          };

          const success = await this.bleService.sendMessage(message);
          if (!success) return false;
        }
      }

      console.log(`Sync sent to ${syncData.recipientId} via route`);
      return true;
    } catch (err) {
      console.error('Failed to send through route:', err);
      return false;
    }
  }

  /**
   * Broadcast data to all connected peers
   */
  async broadcast(data: MeshSyncData): Promise<number> {
    const connectedPeers = this.getConnectedPeers();
    let sentCount = 0;

    for (const peer of connectedPeers) {
      data.recipientId = peer.id;
      this.queueSync(data);
      sentCount++;
    }

    return sentCount;
  }

  /**
   * Get mesh statistics
   */
  getStatistics(): {
    totalPeers: number;
    connectedPeers: number;
    pendingSyncItems: number;
    bleStats?: any;
    wifiStats?: any;
  } {
    return {
      totalPeers: this.unifiedPeers.size,
      connectedPeers: this.getConnectedPeers().length,
      pendingSyncItems: this.syncQueue.length,
      bleStats: this.bleService?.getStatistics(),
      wifiStats: this.wifiService?.getStatistics(),
    };
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    try {
      await this.stopMesh();

      if (this.bleService) {
        await this.bleService.cleanup();
      }

      if (this.wifiService) {
        await this.wifiService.cleanup();
      }

      this.unifiedPeers.clear();
      this.syncQueue = [];

      console.log('Mesh Service cleaned up');
    } catch (err) {
      console.error('Error during cleanup:', err);
    }
  }
}

// Singleton instance
let meshServiceInstance: MeshService | null = null;

export function getMeshService(): MeshService {
  if (!meshServiceInstance) {
    meshServiceInstance = new MeshService();
  }
  return meshServiceInstance;
}
