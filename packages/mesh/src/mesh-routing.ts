import { EventEmitter } from 'events';

/**
 * Advanced Mesh Routing Service
 * 
 * Implements Dijkstra-based routing with QoS support.
 * Handles route optimization, failover, and load balancing.
 */

export interface RouteMetrics {
  latency: number; // ms
  bandwidth: number; // Kbps
  packetLoss: number; // percentage
  reliability: number; // 0-100
  hopCount: number;
}

export interface MeshRoute {
  destination: string;
  nextHop: string;
  hops: number;
  metrics: RouteMetrics;
  quality: number; // 0-100
  lastUpdated: number;
  isActive: boolean;
}

export interface QoSRequirement {
  maxLatency: number;
  minBandwidth: number;
  minReliability: number;
  maxPacketLoss: number;
}

export class MeshRoutingService extends EventEmitter {
  private routes: Map<string, MeshRoute[]> = new Map(); // destination -> [routes]
  private routeCache: Map<string, MeshRoute> = new Map(); // destination -> best route
  private peers: Map<string, RouteMetrics> = new Map(); // peerId -> metrics
  private routingInterval: NodeJS.Timeout | null = null;
  private readonly ROUTE_UPDATE_INTERVAL = 5000; // 5 seconds

  constructor() {
    super();
  }

  /**
   * Start routing service
   */
  start(): void {
    if (this.routingInterval) {
      return;
    }

    this.routingInterval = setInterval(() => {
      this.optimizeRoutes();
    }, this.ROUTE_UPDATE_INTERVAL);

    this.emit('routing-started');
  }

  /**
   * Stop routing service
   */
  stop(): void {
    if (this.routingInterval) {
      clearInterval(this.routingInterval);
      this.routingInterval = null;
    }

    this.emit('routing-stopped');
  }

  /**
   * Add or update a peer with metrics
   */
  addPeer(peerId: string, metrics: RouteMetrics): void {
    this.peers.set(peerId, metrics);
    this.emit('peer-added', { peerId, metrics });
  }

  /**
   * Update peer metrics
   */
  updatePeerMetrics(peerId: string, metrics: Partial<RouteMetrics>): void {
    const existing = this.peers.get(peerId);
    if (existing) {
      const updated = { ...existing, ...metrics };
      this.peers.set(peerId, updated);
      this.emit('metrics-updated', { peerId, metrics: updated });
    }
  }

  /**
   * Find best route to destination using Dijkstra algorithm
   */
  findBestRoute(destination: string, qosRequirement?: QoSRequirement): MeshRoute | null {
    // Check cache first
    const cached = this.routeCache.get(destination);
    if (cached && Date.now() - cached.lastUpdated < 1000) {
      return cached;
    }

    // Run Dijkstra
    const route = this.dijkstra(destination, qosRequirement);

    if (route) {
      this.routeCache.set(destination, route);
    }

    return route;
  }

  /**
   * Dijkstra algorithm implementation
   */
  private dijkstra(destination: string, qosRequirement?: QoSRequirement): MeshRoute | null {
    const distances = new Map<string, number>();
    const previous = new Map<string, string>();
    const unvisited = new Set<string>();

    // Initialize
    for (const [peerId] of this.peers) {
      distances.set(peerId, Infinity);
      unvisited.add(peerId);
    }
    distances.set('self', 0);

    while (unvisited.size > 0) {
      // Find unvisited node with minimum distance
      let current: string | null = null;
      let minDistance = Infinity;

      for (const node of unvisited) {
        const distance = distances.get(node) || Infinity;
        if (distance < minDistance) {
          minDistance = distance;
          current = node;
        }
      }

      if (!current || minDistance === Infinity) {
        break;
      }

      unvisited.delete(current);

      // Check if we reached destination
      if (current === destination) {
        return this.buildRoute(destination, previous, distances);
      }

      // Update neighbors
      const currentMetrics = this.peers.get(current);
      if (currentMetrics) {
        for (const [neighbor] of this.peers) {
          if (!unvisited.has(neighbor)) {
            continue;
          }

          const cost = this.calculateCost(currentMetrics, qosRequirement);
          const newDistance = (distances.get(current) || Infinity) + cost;

          if (newDistance < (distances.get(neighbor) || Infinity)) {
            distances.set(neighbor, newDistance);
            previous.set(neighbor, current);
          }
        }
      }
    }

    return null;
  }

  /**
   * Calculate cost for a route based on metrics and QoS
   */
  private calculateCost(metrics: RouteMetrics, qosRequirement?: QoSRequirement): number {
    // Base cost: lower is better
    let cost = metrics.hopCount * 10;

    // Latency factor
    cost += Math.min(metrics.latency, 1000) / 10;

    // Reliability factor (inverse)
    cost += (100 - metrics.reliability) * 2;

    // Packet loss factor
    cost += metrics.packetLoss * 5;

    // Check QoS requirements
    if (qosRequirement) {
      if (metrics.latency > qosRequirement.maxLatency) {
        cost += 1000; // Penalize heavily
      }
      if (metrics.bandwidth < qosRequirement.minBandwidth) {
        cost += 1000;
      }
      if (metrics.reliability < qosRequirement.minReliability) {
        cost += 1000;
      }
      if (metrics.packetLoss > qosRequirement.maxPacketLoss) {
        cost += 1000;
      }
    }

    return cost;
  }

  /**
   * Build route from previous map
   */
  private buildRoute(
    destination: string,
    previous: Map<string, string>,
    distances: Map<string, number>
  ): MeshRoute | null {
    const path: string[] = [];
    let current: string | undefined = destination;

    while (current) {
      path.unshift(current);
      current = previous.get(current);
    }

    if (path.length < 2) {
      return null;
    }

    const nextHop = path[1];
    const metrics = this.peers.get(nextHop);

    if (!metrics) {
      return null;
    }

    const quality = this.calculateQuality(metrics);

    return {
      destination,
      nextHop,
      hops: path.length - 1,
      metrics,
      quality,
      lastUpdated: Date.now(),
      isActive: true,
    };
  }

  /**
   * Calculate route quality score (0-100)
   */
  private calculateQuality(metrics: RouteMetrics): number {
    let quality = 100;

    // Latency impact (max 30 points)
    quality -= Math.min(30, metrics.latency / 10);

    // Reliability impact (max 30 points)
    quality -= (100 - metrics.reliability) * 0.3;

    // Packet loss impact (max 20 points)
    quality -= Math.min(20, metrics.packetLoss * 2);

    // Hop count impact (max 20 points)
    quality -= Math.min(20, metrics.hopCount * 5);

    return Math.max(0, quality);
  }

  /**
   * Find alternative routes for failover
   */
  findAlternativeRoutes(destination: string, count: number = 3): MeshRoute[] {
    const routes: MeshRoute[] = [];
    const stored = this.routes.get(destination) || [];

    // Return up to 'count' alternative routes
    return stored.slice(0, count);
  }

  /**
   * Optimize all routes
   */
  private optimizeRoutes(): void {
    const optimizedRoutes = new Map<string, MeshRoute[]>();

    for (const destination of this.routes.keys()) {
      const bestRoute = this.findBestRoute(destination);
      if (bestRoute) {
        optimizedRoutes.set(destination, [bestRoute]);
      }
    }

    this.routes = optimizedRoutes;
    this.emit('routes-optimized', Array.from(optimizedRoutes.values()).flat());
  }

  /**
   * Get all active routes
   */
  getActiveRoutes(): MeshRoute[] {
    const routes: MeshRoute[] = [];
    for (const routeList of this.routes.values()) {
      routes.push(...routeList.filter(r => r.isActive));
    }
    return routes;
  }

  /**
   * Get route to destination
   */
  getRoute(destination: string): MeshRoute | null {
    return this.routeCache.get(destination) || null;
  }

  /**
   * Remove peer and invalidate routes
   */
  removePeer(peerId: string): void {
    this.peers.delete(peerId);

    // Invalidate routes through this peer
    for (const [destination, routes] of this.routes) {
      const filtered = routes.filter(r => r.nextHop !== peerId);
      if (filtered.length === 0) {
        this.routes.delete(destination);
        this.routeCache.delete(destination);
      } else {
        this.routes.set(destination, filtered);
      }
    }

    this.emit('peer-removed', peerId);
  }

  /**
   * Get routing statistics
   */
  getStats(): {
    peersCount: number;
    routesCount: number;
    cacheSize: number;
    avgQuality: number;
  } {
    const routes = this.getActiveRoutes();
    const avgQuality = routes.length > 0 ? routes.reduce((sum, r) => sum + r.quality, 0) / routes.length : 0;

    return {
      peersCount: this.peers.size,
      routesCount: this.routes.size,
      cacheSize: this.routeCache.size,
      avgQuality: Math.round(avgQuality),
    };
  }
}
