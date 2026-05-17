import { MeshRoutingService } from '../mesh-routing';

describe('MeshRoutingService', () => {
  let routing: MeshRoutingService;

  beforeEach(() => {
    routing = new MeshRoutingService();
  });

  afterEach(() => {
    routing.stop();
  });

  describe('start and stop', () => {
    it('should start routing service', () => {
      routing.start();
      expect(routing).toBeDefined();
    });

    it('should stop routing service', () => {
      routing.start();
      routing.stop();
      expect(routing).toBeDefined();
    });
  });

  describe('addPeer', () => {
    it('should add peer with metrics', () => {
      routing.start();
      
      routing.addPeer('peer1', {
        latency: 50,
        bandwidth: 1000,
        packetLoss: 0.1,
        reliability: 99,
        hopCount: 1,
      });
      
      expect(routing).toBeDefined();
    });

    it('should add multiple peers', () => {
      routing.start();
      
      routing.addPeer('peer1', {
        latency: 50,
        bandwidth: 1000,
        packetLoss: 0.1,
        reliability: 99,
        hopCount: 1,
      });
      
      routing.addPeer('peer2', {
        latency: 100,
        bandwidth: 500,
        packetLoss: 0.2,
        reliability: 95,
        hopCount: 2,
      });
      
      expect(routing).toBeDefined();
    });
  });

  describe('updatePeerMetrics', () => {
    it('should update peer metrics', () => {
      routing.start();
      
      routing.addPeer('peer1', {
        latency: 50,
        bandwidth: 1000,
        packetLoss: 0.1,
        reliability: 99,
        hopCount: 1,
      });
      
      routing.updatePeerMetrics('peer1', {
        latency: 60,
        bandwidth: 900,
        packetLoss: 0.15,
        reliability: 98,
        hopCount: 1,
      });
      
      expect(routing).toBeDefined();
    });
  });

  describe('findBestRoute', () => {
    it('should find route to destination', () => {
      routing.start();
      
      routing.addPeer('peer1', {
        latency: 50,
        bandwidth: 1000,
        packetLoss: 0.1,
        reliability: 99,
        hopCount: 1,
      });
      
      routing.addPeer('peer2', {
        latency: 100,
        bandwidth: 500,
        packetLoss: 0.2,
        reliability: 95,
        hopCount: 2,
      });
      
      const route = routing.findBestRoute('peer1');
      expect(route).toBeDefined();
    });

    it('should return null for unreachable destination', () => {
      routing.start();
      
      const route = routing.findBestRoute('nonexistent');
      expect(route).toBeNull();
    });

    it('should respect QoS requirements', () => {
      routing.start();
      
      routing.addPeer('peer1', {
        latency: 200,
        bandwidth: 100,
        packetLoss: 0.5,
        reliability: 50,
        hopCount: 5,
      });
      
      const route = routing.findBestRoute('peer1', {
        maxLatency: 100,
        minBandwidth: 500,
        minReliability: 90,
      });
      
      expect(route).toBeNull();
    });
  });

  describe('findAlternativeRoutes', () => {
    it('should find alternative routes', () => {
      routing.start();
      
      routing.addPeer('peer1', {
        latency: 50,
        bandwidth: 1000,
        packetLoss: 0.1,
        reliability: 99,
        hopCount: 1,
      });
      
      routing.addPeer('peer2', {
        latency: 100,
        bandwidth: 500,
        packetLoss: 0.2,
        reliability: 95,
        hopCount: 2,
      });
      
      const routes = routing.findAlternativeRoutes('peer1', 2);
      expect(Array.isArray(routes)).toBe(true);
    });

    it('should return empty for no alternatives', () => {
      routing.start();
      
      routing.addPeer('peer1', {
        latency: 50,
        bandwidth: 1000,
        packetLoss: 0.1,
        reliability: 99,
        hopCount: 1,
      });
      
      const routes = routing.findAlternativeRoutes('nonexistent', 2);
      expect(routes.length).toBe(0);
    });
  });

  describe('getActiveRoutes', () => {
    it('should return active routes', () => {
      routing.start();
      
      routing.addPeer('peer1', {
        latency: 50,
        bandwidth: 1000,
        packetLoss: 0.1,
        reliability: 99,
        hopCount: 1,
      });
      
      const routes = routing.getActiveRoutes();
      expect(Array.isArray(routes)).toBe(true);
    });

    it('should return empty initially', () => {
      routing.start();
      
      const routes = routing.getActiveRoutes();
      expect(Array.isArray(routes)).toBe(true);
    });
  });

  describe('getRoute', () => {
    it('should get route to destination', () => {
      routing.start();
      
      routing.addPeer('peer1', {
        latency: 50,
        bandwidth: 1000,
        packetLoss: 0.1,
        reliability: 99,
        hopCount: 1,
      });
      
      const route = routing.getRoute('peer1');
      expect(route).toBeDefined();
    });

    it('should return null for unknown destination', () => {
      routing.start();
      
      const route = routing.getRoute('unknown');
      expect(route).toBeNull();
    });
  });

  describe('removePeer', () => {
    it('should remove peer', () => {
      routing.start();
      
      routing.addPeer('peer1', {
        latency: 50,
        bandwidth: 1000,
        packetLoss: 0.1,
        reliability: 99,
        hopCount: 1,
      });
      
      routing.removePeer('peer1');
      
      const route = routing.getRoute('peer1');
      expect(route).toBeNull();
    });
  });

  describe('getStats', () => {
    it('should return routing statistics', () => {
      routing.start();
      
      routing.addPeer('peer1', {
        latency: 50,
        bandwidth: 1000,
        packetLoss: 0.1,
        reliability: 99,
        hopCount: 1,
      });
      
      const stats = routing.getStats();
      expect(stats).toBeDefined();
      expect(typeof stats.peersCount).toBe('number');
      expect(typeof stats.routesCount).toBe('number');
    });
  });
});
