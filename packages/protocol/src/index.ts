/**
 * Protocol definitions for QuickHelp messaging
 * Defines message formats, sync protocols, and encryption schemes
 */

export enum MessageType {
  TEXT = 'TEXT',
  AUDIO = 'AUDIO',
  IMAGE = 'IMAGE',
  FILE = 'FILE',
  SYSTEM = 'SYSTEM',
}

export enum MessageStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  DELIVERED = 'DELIVERED',
  READ = 'READ',
  FAILED = 'FAILED',
}

export interface MessagePayload {
  id: string;
  type: MessageType;
  senderId: string;
  recipientId: string;
  content: string;
  timestamp: number;
  vectorClock: Record<string, number>;
  lamportClock: number;
  encrypted: boolean;
  signature?: string;
}

export interface SyncMessage {
  type: 'sync-request' | 'sync-response' | 'sync-ack';
  peerId: string;
  vectorClock: Record<string, number>;
  lamportClock: number;
  changes: MessagePayload[];
  merkleRoot?: string;
}

export interface EncryptedPayload {
  nonce: string;
  ciphertext: string;
  publicKey: string;
  algorithm: 'curve25519' | 'chacha20-poly1305';
}

export interface SignedPayload {
  payload: string;
  signature: string;
  publicKey: string;
  algorithm: 'ed25519';
}

export interface PeerDiscoveryMessage {
  type: 'hello' | 'goodbye';
  peerId: string;
  publicKey: string;
  timestamp: number;
  rssi?: number;
}

export interface RouteAdvertisement {
  destination: string;
  nextHop: string;
  hops: number;
  quality: number;
  timestamp: number;
}

export interface TaskPayload {
  id: string;
  title: string;
  description: string;
  category: string;
  budget: number;
  currency: string;
  creatorId: string;
  status: 'open' | 'assigned' | 'in-progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  dueDate: number;
  location?: {
    latitude: number;
    longitude: number;
    address: string;
  };
  timestamp: number;
  vectorClock: Record<string, number>;
  lamportClock: number;
}

export class ProtocolCodec {
  static encodeMessage(message: MessagePayload): string {
    return JSON.stringify(message);
  }

  static decodeMessage(data: string): MessagePayload {
    return JSON.parse(data);
  }

  static encodeSyncMessage(sync: SyncMessage): string {
    return JSON.stringify(sync);
  }

  static decodeSyncMessage(data: string): SyncMessage {
    return JSON.parse(data);
  }

  static encodeEncrypted(payload: EncryptedPayload): string {
    return JSON.stringify(payload);
  }

  static decodeEncrypted(data: string): EncryptedPayload {
    return JSON.parse(data);
  }

  static encodeSigned(payload: SignedPayload): string {
    return JSON.stringify(payload);
  }

  static decodeSigned(data: string): SignedPayload {
    return JSON.parse(data);
  }

  static encodePeerDiscovery(message: PeerDiscoveryMessage): string {
    return JSON.stringify(message);
  }

  static decodePeerDiscovery(data: string): PeerDiscoveryMessage {
    return JSON.parse(data);
  }

  static encodeRouteAdvertisement(route: RouteAdvertisement): string {
    return JSON.stringify(route);
  }

  static decodeRouteAdvertisement(data: string): RouteAdvertisement {
    return JSON.parse(data);
  }

  static encodeTask(task: TaskPayload): string {
    return JSON.stringify(task);
  }

  static decodeTask(data: string): TaskPayload {
    return JSON.parse(data);
  }
}

export default ProtocolCodec;
