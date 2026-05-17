/**
 * Common types and utilities shared across QuickHelp
 */

export interface User {
  id: string;
  phone: string;
  name: string;
  avatar?: string;
  publicKey: string;
  verified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Message {
  id: string;
  senderId: string;
  recipientId: string;
  content: string;
  contentType: 'text' | 'audio' | 'image' | 'file';
  encrypted: boolean;
  encryptionKey?: string;
  timestamp: Date;
  deliveredAt?: Date;
  readAt?: Date;
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
  replyTo?: string;
  reactions?: Record<string, string[]>;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  category: string;
  budget: number;
  currency: string;
  creatorId: string;
  assigneeId?: string;
  status: 'open' | 'assigned' | 'in-progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  dueDate: Date;
  location?: {
    latitude: number;
    longitude: number;
    address: string;
  };
  attachments: string[];
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export interface Contact {
  id: string;
  userId: string;
  name: string;
  phone: string;
  publicKey: string;
  avatar?: string;
  lastMessageAt?: Date;
  isFavorite: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CRDTMessage {
  id: string;
  senderId: string;
  recipientId: string;
  content: string;
  timestamp: number;
  vectorClock: Record<string, number>;
  lamportClock: number;
}

export interface SyncState {
  lastSyncTimestamp: number;
  vectorClock: Record<string, number>;
  lamportClock: number;
  pendingChanges: number;
}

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

export interface EncryptionKey {
  id: string;
  publicKey: string;
  privateKey: string;
  algorithm: 'curve25519' | 'ed25519';
  createdAt: Date;
  rotatedAt?: Date;
  expiresAt?: Date;
}

export interface DeviceFingerprint {
  deviceId: string;
  osVersion: string;
  appVersion: string;
  buildNumber: string;
  manufacturer: string;
  model: string;
  isRooted: boolean;
  isEmulator: boolean;
}

export interface APIResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  timestamp: Date;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}
