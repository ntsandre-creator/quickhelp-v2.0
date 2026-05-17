/**
 * Mesh Networking Module
 * 
 * Comprehensive mesh networking implementation with:
 * - BLE peer discovery
 * - Advanced routing (Dijkstra)
 * - QoS support
 * - Failover and load balancing
 */

export { MeshNetworkService, type MeshPeer, type MeshRoute, type MeshMessage } from './index';
export { BLEDiscoveryService, type BLEPeer, type BLECharacteristic } from './ble-discovery';
export {
  MeshRoutingService,
  type RouteMetrics,
  type MeshRoute as AdvancedMeshRoute,
  type QoSRequirement,
} from './mesh-routing';
