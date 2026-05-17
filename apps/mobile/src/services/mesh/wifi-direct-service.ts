/**
 * Wi-Fi Direct Mesh Networking Service
 * Handles peer discovery and data synchronization over Wi-Fi Direct
 */

import { NativeModules, NativeEventEmitter, Platform } from 'react-native';
import dgram from 'dgram';
import net from 'net';

export interface WiFiDirectPeer {
  id: string;
  name: string;
  ipAddress: string;
  port: number;
  isConnected: boolean;
  lastSeen: Date;
  signalStrength: number;
}

export interface WiFiDirectMessage {
  id: string;
  senderId: string;
  recipientId: string;
  type: 'sync' | 'payment' | 'message' | 'task';
  payload: any;
  timestamp: Date;
  signature: string;
}

export class WiFiDirectService {
  private peers: Map<string, WiFiDirectPeer> = new Map();
  private messageQueue: WiFiDirectMessage[] = [];
  private isDiscovering = false;
  private connectedPeers: Set<string> = new Set();
  private eventEmitter: NativeEventEmitter | null = null;
  private udpSocket: dgram.Socket | null = null;
  private tcpServers: Map<string, net.Server> = new Map();

  // Wi-Fi Direct Configuration
  private readonly DISCOVERY_PORT = 5555;
  private readonly DATA_PORT = 5556;
  private readonly BROADCAST_ADDRESS = '255.255.255.255';
  private readonly DISCOVERY_INTERVAL = 5000; // 5 seconds

  constructor() {
    this.setupEventListeners();
    this.initializeUDPSocket();
  }

  /**
   * Setup native event listeners
   */
  private setupEventListeners(): void {
    if (Platform.OS === 'android') {
      try {
        this.eventEmitter = new NativeEventEmitter(NativeModules.WiFiDirectModule);
        this.eventEmitter.addListener('onPeerDiscovered', this.handlePeerDiscovered.bind(this));
        this.eventEmitter.addListener('onPeerLost', this.handlePeerLost.bind(this));
        this.eventEmitter.addListener('onConnectionStateChanged', this.handleConnectionStateChanged.bind(this));
      } catch (err) {
        console.warn('Wi-Fi Direct native module not available:', err);
      }
    }
  }

  /**
   * Initialize UDP socket for discovery
   */
  private initializeUDPSocket(): void {
    if (Platform.OS === 'web') return;

    try {
      this.udpSocket = dgram.createSocket('udp4');

      this.udpSocket.on('message', (msg, rinfo) => {
        this.handleDiscoveryMessage(msg, rinfo);
      });

      this.udpSocket.on('error', (err) => {
        console.error('UDP socket error:', err);
      });

      this.udpSocket.bind(this.DISCOVERY_PORT);
      console.log('UDP socket initialized on port', this.DISCOVERY_PORT);
    } catch (err) {
      console.warn('Failed to initialize UDP socket:', err);
    }
  }

  /**
   * Start Wi-Fi Direct peer discovery
   */
  async startDiscovery(): Promise<void> {
    if (this.isDiscovering) {
      console.warn('Already discovering peers');
      return;
    }

    try {
      this.isDiscovering = true;
      console.log('Starting Wi-Fi Direct peer discovery...');

      // Send discovery broadcasts
      this.startBroadcasting();

      // Continue discovery for 60 seconds
      setTimeout(() => {
        this.stopDiscovery();
      }, 60000);
    } catch (err) {
      console.error('Failed to start Wi-Fi Direct discovery:', err);
      this.isDiscovering = false;
    }
  }

  /**
   * Stop Wi-Fi Direct peer discovery
   */
  async stopDiscovery(): Promise<void> {
    try {
      this.isDiscovering = false;
      console.log('Stopped Wi-Fi Direct peer discovery');
    } catch (err) {
      console.error('Failed to stop Wi-Fi Direct discovery:', err);
    }
  }

  /**
   * Start broadcasting discovery messages
   */
  private startBroadcasting(): void {
    if (!this.udpSocket) return;

    const broadcastInterval = setInterval(() => {
      if (!this.isDiscovering) {
        clearInterval(broadcastInterval);
        return;
      }

      const discoveryMessage = {
        type: 'discovery',
        peerId: 'current-peer-id',
        peerName: 'QuickHelp-User',
        timestamp: Date.now(),
      };

      const message = Buffer.from(JSON.stringify(discoveryMessage));

      this.udpSocket!.sendBroadcast(message, this.DISCOVERY_PORT, (err) => {
        if (err) {
          console.warn('Broadcast error:', err);
        }
      });
    }, this.DISCOVERY_INTERVAL);
  }

  /**
   * Handle discovery message
   */
  private handleDiscoveryMessage(msg: Buffer, rinfo: dgram.RemoteInfo): void {
    try {
      const message = JSON.parse(msg.toString());

      if (message.type === 'discovery') {
        this.handlePeerDiscovered({
          id: message.peerId,
          name: message.peerName,
          ipAddress: rinfo.address,
          port: this.DATA_PORT,
          signalStrength: 0,
        });
      }
    } catch (err) {
      console.warn('Failed to parse discovery message:', err);
    }
  }

  /**
   * Handle peer discovered
   */
  private handlePeerDiscovered(peerData: any): void {
    const peer: WiFiDirectPeer = {
      id: peerData.id,
      name: peerData.name || 'Unknown',
      ipAddress: peerData.ipAddress,
      port: peerData.port || this.DATA_PORT,
      isConnected: false,
      lastSeen: new Date(),
      signalStrength: peerData.signalStrength || 0,
    };

    this.peers.set(peer.id, peer);
    console.log(`Wi-Fi Direct peer discovered: ${peer.name} (${peer.ipAddress})`);
  }

  /**
   * Handle peer lost
   */
  private handlePeerLost(peerId: string): void {
    this.peers.delete(peerId);
    this.connectedPeers.delete(peerId);
    console.log(`Wi-Fi Direct peer lost: ${peerId}`);
  }

  /**
   * Handle connection state changed
   */
  private handleConnectionStateChanged(data: any): void {
    const { peerId, isConnected } = data;
    const peer = this.peers.get(peerId);

    if (peer) {
      peer.isConnected = isConnected;
      if (isConnected) {
        this.connectedPeers.add(peerId);
      } else {
        this.connectedPeers.delete(peerId);
      }
    }
  }

  /**
   * Connect to peer
   */
  async connectToPeer(peerId: string): Promise<boolean> {
    try {
      const peer = this.peers.get(peerId);
      if (!peer) {
        console.error(`Peer ${peerId} not found`);
        return false;
      }

      // Create TCP connection
      const client = net.createConnection(
        {
          host: peer.ipAddress,
          port: peer.port,
        },
        () => {
          console.log(`Connected to Wi-Fi Direct peer: ${peerId}`);
          this.connectedPeers.add(peerId);
          peer.isConnected = true;
        }
      );

      client.on('error', (err) => {
        console.error(`Connection error with ${peerId}:`, err);
        this.connectedPeers.delete(peerId);
        peer.isConnected = false;
      });

      client.on('close', () => {
        console.log(`Disconnected from Wi-Fi Direct peer: ${peerId}`);
        this.connectedPeers.delete(peerId);
        peer.isConnected = false;
      });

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
      this.connectedPeers.delete(peerId);
      const peer = this.peers.get(peerId);
      if (peer) {
        peer.isConnected = false;
      }
      console.log(`Disconnected from Wi-Fi Direct peer: ${peerId}`);
    } catch (err) {
      console.error(`Failed to disconnect from peer ${peerId}:`, err);
    }
  }

  /**
   * Send message to peer
   */
  async sendMessage(message: WiFiDirectMessage): Promise<boolean> {
    try {
      const peer = this.peers.get(message.recipientId);
      if (!peer) {
        console.warn(`Peer ${message.recipientId} not found`);
        this.messageQueue.push(message);
        return false;
      }

      if (!peer.isConnected) {
        // Queue message if peer not connected
        this.messageQueue.push(message);
        console.log(`Message queued for ${message.recipientId}`);
        return false;
      }

      // Send via TCP
      const client = net.createConnection(
        {
          host: peer.ipAddress,
          port: peer.port,
        },
        () => {
          const messageData = JSON.stringify(message);
          client.write(messageData);
          client.end();
          console.log(`Message sent to ${message.recipientId}`);
        }
      );

      client.on('error', (err) => {
        console.error('Failed to send message:', err);
        this.messageQueue.push(message);
      });

      return true;
    } catch (err) {
      console.error('Failed to send message:', err);
      this.messageQueue.push(message);
      return false;
    }
  }

  /**
   * Get all discovered peers
   */
  getPeers(): WiFiDirectPeer[] {
    return Array.from(this.peers.values());
  }

  /**
   * Get connected peers
   */
  getConnectedPeers(): WiFiDirectPeer[] {
    return Array.from(this.peers.values()).filter((p) => p.isConnected);
  }

  /**
   * Get pending messages
   */
  getPendingMessages(): WiFiDirectMessage[] {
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
    isDiscovering: boolean;
  } {
    return {
      totalPeers: this.peers.size,
      connectedPeers: this.connectedPeers.size,
      pendingMessages: this.messageQueue.length,
      isDiscovering: this.isDiscovering,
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

      // Close UDP socket
      if (this.udpSocket) {
        this.udpSocket.close();
      }

      // Close TCP servers
      for (const server of this.tcpServers.values()) {
        server.close();
      }

      if (this.eventEmitter) {
        this.eventEmitter.removeAllListeners();
      }

      console.log('Wi-Fi Direct Service cleaned up');
    } catch (err) {
      console.error('Error during cleanup:', err);
    }
  }
}

// Singleton instance
let wifiDirectServiceInstance: WiFiDirectService | null = null;

export function getWiFiDirectService(): WiFiDirectService {
  if (!wifiDirectServiceInstance) {
    wifiDirectServiceInstance = new WiFiDirectService();
  }
  return wifiDirectServiceInstance;
}
