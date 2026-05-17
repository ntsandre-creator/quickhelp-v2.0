/**
 * Mesh networking module using BLE and Wi-Fi Direct
 * Handles peer discovery, routing, and message relay
 */

import { EventEmitter } from 'events';

export interface MeshPeer {
  id: string;
  address: string;
  type: 'ble' | 'wifi-direct' | 'internet';
  rssi?: number;
  lastSeen: Date;
  isReachable: boolean;
}

export interface MeshRoute {
  destination: string;
  nextHop: string;
  hops: number;
  quality: number;
  lastUpdated: Date;
}

export interface MeshMessage {
  id: string;
  from: string;
  to: string;
  payload: string;
  timestamp: number;
  ttl: number;
  relayed: boolean;
}

export class MeshNetworkService extends EventEmitter {
  private peers: Map<string, MeshPeer> = new Map();
  private routes: Map<string, MeshRoute> = new Map();
  private messageQueue: MeshMessage[] = [];
  private isRunning = false;

  async initialize(): Promise<void> {
    this.isRunning = true;
    this.startPeerDiscovery();
    this.startRouteOptimization();
  }

  async shutdown(): Promise<void> {
    this.isRunning = false;
  }

  private startPeerDiscovery(): void {
    // BLE discovery would go here
    // Wi-Fi Direct discovery would go here
    const discoveryInterval = setInterval(() => {
      if (!this.isRunning) {
        clearInterval(discoveryInterval);
        return;
      }
      this.discoverPeers();
    }, 5000);
  }

  private async discoverPeers(): Promise<void> {
    // Placeholder for actual BLE/Wi-Fi Direct discovery
    this.emit('peers-updated', Array.from(this.peers.values()));
  }

  private startRouteOptimization(): void {
    const optimizationInterval = setInterval(() => {
      if (!this.isRunning) {
        clearInterval(optimizationInterval);
        return;
      }
      this.optimizeRoutes();
    }, 10000);
  }

  private optimizeRoutes(): void {
    // Dijkstra-based route optimization
    for (const [destination, route] of this.routes.entries()) {
      const bestRoute = this.findBestRoute(destination);
      if (bestRoute && bestRoute.quality > route.quality) {
        this.routes.set(destination, bestRoute);
        this.emit('route-updated', bestRoute);
      }
    }
  }

  private findBestRoute(destination: string): MeshRoute | null {
    let bestRoute: MeshRoute | null = null;
    let bestScore = -1;

    for (const peer of this.peers.values()) {
      if (!peer.isReachable) continue;

      const score = this.calculateRouteScore(peer, destination);
      if (score > bestScore) {
        bestScore = score;
        bestRoute = {
          destination,
          nextHop: peer.id,
          hops: 1,
          quality: score,
          lastUpdated: new Date(),
        };
      }
    }

    return bestRoute;
  }

  private calculateRouteScore(peer: MeshPeer, destination: string): number {
    let score = 100;

    // Signal strength factor
    if (peer.rssi) {
      score += Math.max(-100, Math.min(0, peer.rssi));
    }

    // Recency factor
    const ageMs = Date.now() - peer.lastSeen.getTime();
    score -= Math.min(50, ageMs / 1000);

    return Math.max(0, score);
  }

  async sendMessage(message: MeshMessage): Promise<void> {
    const route = this.routes.get(message.to);

    if (route) {
      // Send directly to next hop
      this.emit('message-send', {
        ...message,
        nextHop: route.nextHop,
      });
    } else {
      // Queue for later delivery
      this.messageQueue.push(message);
      this.emit('message-queued', message);
    }
  }

  async relayMessage(message: MeshMessage): Promise<void> {
    if (message.ttl <= 0) return;

    const relayed: MeshMessage = {
      ...message,
      ttl: message.ttl - 1,
      relayed: true,
    };

    await this.sendMessage(relayed);
  }

  getPeers(): MeshPeer[] {
    return Array.from(this.peers.values());
  }

  getRoutes(): MeshRoute[] {
    return Array.from(this.routes.values());
  }

  getMessageQueue(): MeshMessage[] {
    return [...this.messageQueue];
  }

  clearMessageQueue(): void {
    this.messageQueue = [];
  }

  addPeer(peer: MeshPeer): void {
    this.peers.set(peer.id, peer);
    this.emit('peer-added', peer);
  }

  removePeer(peerId: string): void {
    this.peers.delete(peerId);
    this.routes.delete(peerId);
    this.emit('peer-removed', peerId);
  }

  updatePeerHealth(peerId: string, isReachable: boolean): void {
    const peer = this.peers.get(peerId);
    if (peer) {
      peer.isReachable = isReachable;
      peer.lastSeen = new Date();
      this.emit('peer-health-updated', peer);
    }
  }
}

export default MeshNetworkService;
