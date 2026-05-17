import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMeshService } from '@/services/mesh/mesh-service';
import { CRDTSyncEngine } from '@quickhelp/crdt';
import { LocalWallet } from '@quickhelp/local-currency';
import { SignalProtocol } from '@quickhelp/signal-crypto';
import { Logger } from '@/services/monitoring/logger';

export interface UnifiedPeer {
  id: string;
  name: string;
  transport: 'ble' | 'wifi-direct' | 'both';
  isConnected: boolean;
  signalStrength: number;
  distance: number;
  lastSeen: Date;
  capabilities: string[];
}

export interface SyncData {
  id: string;
  type: 'messages' | 'tasks' | 'payments' | 'reputation';
  data: any;
  timestamp: Date;
  senderId: string;
  recipientId: string;
  priority: 'high' | 'normal' | 'low';
}

export interface MeshStatistics {
  connectedPeers: number;
  totalPeers: number;
  pendingSyncItems: number;
  messagesReceived: number;
  messagesSent: number;
  bytesReceived: number;
  bytesSent: number;
  averageLatency: number;
  uptime: number;
}

interface MeshContextType {
  // Peer Management
  peers: UnifiedPeer[];
  connectedPeers: UnifiedPeer[];
  isRunning: boolean;
  
  // Mesh Control
  startMesh: () => Promise<void>;
  stopMesh: () => Promise<void>;
  connectToPeer: (peerId: string) => Promise<boolean>;
  disconnectFromPeer: (peerId: string) => Promise<void>;
  
  // Data Sync
  queueSync: (data: SyncData) => Promise<void>;
  getPendingSync: () => SyncData[];
  clearPendingSync: () => Promise<void>;
  
  // Statistics
  getStatistics: () => MeshStatistics;
  resetStatistics: () => void;
  
  // Monitoring
  isMonitoring: boolean;
  startMonitoring: () => void;
  stopMonitoring: () => void;
}

const MeshContext = createContext<MeshContextType | undefined>(undefined);

interface MeshProviderProps {
  children: React.ReactNode;
  userId: string;
}

export function MeshProvider({ children, userId }: MeshProviderProps) {
  const logger = Logger.getInstance();
  const meshService = useRef(getMeshService()).current;
  const crdtEngine = useRef(new CRDTSyncEngine()).current;
  const wallet = useRef(new LocalWallet(userId)).current;
  const signalProtocol = useRef(new SignalProtocol()).current;

  // State
  const [peers, setPeers] = useState<UnifiedPeer[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [syncQueue, setSyncQueue] = useState<SyncData[]>([]);
  const [statistics, setStatistics] = useState<MeshStatistics>({
    connectedPeers: 0,
    totalPeers: 0,
    pendingSyncItems: 0,
    messagesReceived: 0,
    messagesSent: 0,
    bytesReceived: 0,
    bytesSent: 0,
    averageLatency: 0,
    uptime: 0,
  });

  // Refs for tracking
  const startTimeRef = useRef<number>(0);
  const statsRef = useRef<MeshStatistics>(statistics);
  const monitoringIntervalRef = useRef<NodeJS.Timeout>();

  // Initialize mesh service
  useEffect(() => {
    const initializeMesh = async () => {
      try {
        logger.info('Initializing mesh service', { userId });
        
        // Initialize CRDT engine
        await crdtEngine.initialize();
        
        // Initialize Signal Protocol
        await signalProtocol.initialize(userId);
        
        // Load cached peers
        const cachedPeers = await AsyncStorage.getItem('mesh_peers');
        if (cachedPeers) {
          const peers = JSON.parse(cachedPeers);
          setPeers(peers);
          logger.debug('Loaded cached peers', { count: peers.length });
        }
        
        logger.info('Mesh service initialized');
      } catch (error) {
        logger.error('Failed to initialize mesh service', { error });
      }
    };

    initializeMesh();

    return () => {
      meshService.cleanup();
    };
  }, [userId, crdtEngine, signalProtocol, meshService, logger]);

  // Start mesh networking
  const startMesh = useCallback(async () => {
    try {
      logger.info('Starting mesh networking');
      startTimeRef.current = Date.now();
      
      await meshService.startMesh();
      setIsRunning(true);
      
      // Start peer discovery
      const discoveryInterval = setInterval(async () => {
        try {
          const discoveredPeers = await meshService.discoverPeers();
          setPeers(discoveredPeers);
          
          // Cache peers
          await AsyncStorage.setItem('mesh_peers', JSON.stringify(discoveredPeers));
          
          // Update statistics
          setStatistics(prev => ({
            ...prev,
            totalPeers: discoveredPeers.length,
            connectedPeers: discoveredPeers.filter(p => p.isConnected).length,
          }));
          
          logger.debug('Peer discovery completed', { count: discoveredPeers.length });
        } catch (error) {
          logger.error('Peer discovery failed', { error });
        }
      }, 5000); // Discover every 5 seconds

      // Start sync processing
      const syncInterval = setInterval(async () => {
        await processSyncQueue();
      }, 1000); // Process sync every 1 second

      // Store intervals for cleanup
      (meshService as any).discoveryInterval = discoveryInterval;
      (meshService as any).syncInterval = syncInterval;
      
      logger.info('Mesh networking started');
    } catch (error) {
      logger.error('Failed to start mesh networking', { error });
      setIsRunning(false);
    }
  }, [meshService, logger]);

  // Stop mesh networking
  const stopMesh = useCallback(async () => {
    try {
      logger.info('Stopping mesh networking');
      
      await meshService.stopMesh();
      
      // Clear intervals
      if ((meshService as any).discoveryInterval) {
        clearInterval((meshService as any).discoveryInterval);
      }
      if ((meshService as any).syncInterval) {
        clearInterval((meshService as any).syncInterval);
      }
      
      setIsRunning(false);
      logger.info('Mesh networking stopped');
    } catch (error) {
      logger.error('Failed to stop mesh networking', { error });
    }
  }, [meshService, logger]);

  // Connect to peer
  const connectToPeer = useCallback(async (peerId: string): Promise<boolean> => {
    try {
      logger.info('Connecting to peer', { peerId });
      
      const peer = peers.find(p => p.id === peerId);
      if (!peer) {
        logger.warn('Peer not found', { peerId });
        return false;
      }
      
      const success = await meshService.connectToPeer(peerId);
      
      if (success) {
        // Update peer connection status
        setPeers(prev => prev.map(p => 
          p.id === peerId ? { ...p, isConnected: true } : p
        ));
        
        // Exchange encryption keys
        await signalProtocol.exchangeKeys(peerId);
        
        logger.info('Connected to peer', { peerId });
      } else {
        logger.warn('Failed to connect to peer', { peerId });
      }
      
      return success;
    } catch (error) {
      logger.error('Error connecting to peer', { peerId, error });
      return false;
    }
  }, [peers, meshService, signalProtocol, logger]);

  // Disconnect from peer
  const disconnectFromPeer = useCallback(async (peerId: string) => {
    try {
      logger.info('Disconnecting from peer', { peerId });
      
      await meshService.disconnectFromPeer(peerId);
      
      setPeers(prev => prev.map(p => 
        p.id === peerId ? { ...p, isConnected: false } : p
      ));
      
      logger.info('Disconnected from peer', { peerId });
    } catch (error) {
      logger.error('Error disconnecting from peer', { peerId, error });
    }
  }, [meshService, logger]);

  // Queue sync data
  const queueSync = useCallback(async (data: SyncData) => {
    try {
      // Encrypt data using Signal Protocol
      const encrypted = await signalProtocol.encrypt(data.recipientId, JSON.stringify(data.data));
      
      const syncItem: SyncData = {
        ...data,
        data: encrypted,
      };
      
      setSyncQueue(prev => [...prev, syncItem]);
      
      // Update statistics
      setStatistics(prev => ({
        ...prev,
        pendingSyncItems: prev.pendingSyncItems + 1,
      }));
      
      logger.debug('Sync data queued', { type: data.type, recipientId: data.recipientId });
    } catch (error) {
      logger.error('Failed to queue sync data', { error });
    }
  }, [signalProtocol, logger]);

  // Process sync queue
  const processSyncQueue = useCallback(async () => {
    if (syncQueue.length === 0) return;

    try {
      const itemsToProcess = syncQueue.slice(0, 10); // Process 10 items at a time
      
      for (const item of itemsToProcess) {
        try {
          // Send to peer
          await meshService.sendMessage(item.recipientId, item);
          
          // Update CRDT
          if (item.type === 'messages' || item.type === 'tasks') {
            await crdtEngine.addUpdate(item.data);
          }
          
          // Update statistics
          setStatistics(prev => ({
            ...prev,
            messagesSent: prev.messagesSent + 1,
            bytesSent: prev.bytesSent + JSON.stringify(item).length,
          }));
          
          logger.debug('Sync item sent', { type: item.type, recipientId: item.recipientId });
        } catch (error) {
          logger.error('Failed to send sync item', { error });
        }
      }
      
      // Remove processed items from queue
      setSyncQueue(prev => prev.slice(itemsToProcess.length));
      
      setStatistics(prev => ({
        ...prev,
        pendingSyncItems: prev.pendingSyncItems - itemsToProcess.length,
      }));
    } catch (error) {
      logger.error('Error processing sync queue', { error });
    }
  }, [syncQueue, meshService, crdtEngine, logger]);

  // Get pending sync items
  const getPendingSync = useCallback(() => {
    return syncQueue;
  }, [syncQueue]);

  // Clear pending sync
  const clearPendingSync = useCallback(async () => {
    try {
      setSyncQueue([]);
      setStatistics(prev => ({
        ...prev,
        pendingSyncItems: 0,
      }));
      logger.info('Pending sync cleared');
    } catch (error) {
      logger.error('Failed to clear pending sync', { error });
    }
  }, [logger]);

  // Get statistics
  const getStatistics = useCallback(() => {
    return {
      ...statistics,
      uptime: startTimeRef.current ? Date.now() - startTimeRef.current : 0,
    };
  }, [statistics]);

  // Reset statistics
  const resetStatistics = useCallback(() => {
    setStatistics({
      connectedPeers: 0,
      totalPeers: 0,
      pendingSyncItems: 0,
      messagesReceived: 0,
      messagesSent: 0,
      bytesReceived: 0,
      bytesSent: 0,
      averageLatency: 0,
      uptime: 0,
    });
    startTimeRef.current = Date.now();
    logger.info('Statistics reset');
  }, [logger]);

  // Start monitoring
  const startMonitoring = useCallback(() => {
    if (isMonitoring) return;

    setIsMonitoring(true);
    
    monitoringIntervalRef.current = setInterval(() => {
      const stats = getStatistics();
      logger.debug('Mesh statistics', stats);
      
      // Check for issues
      if (stats.connectedPeers === 0 && isRunning) {
        logger.warn('No connected peers');
      }
      if (stats.pendingSyncItems > 1000) {
        logger.warn('Large sync queue', { items: stats.pendingSyncItems });
      }
    }, 10000); // Log every 10 seconds

    logger.info('Monitoring started');
  }, [isMonitoring, isRunning, getStatistics, logger]);

  // Stop monitoring
  const stopMonitoring = useCallback(() => {
    if (monitoringIntervalRef.current) {
      clearInterval(monitoringIntervalRef.current);
    }
    setIsMonitoring(false);
    logger.info('Monitoring stopped');
  }, [logger]);

  // Connected peers
  const connectedPeers = peers.filter(p => p.isConnected);

  const value: MeshContextType = {
    peers,
    connectedPeers,
    isRunning,
    startMesh,
    stopMesh,
    connectToPeer,
    disconnectFromPeer,
    queueSync,
    getPendingSync,
    clearPendingSync,
    getStatistics,
    resetStatistics,
    isMonitoring,
    startMonitoring,
    stopMonitoring,
  };

  return (
    <MeshContext.Provider value={value}>
      {children}
    </MeshContext.Provider>
  );
}

export function useMesh() {
  const context = useContext(MeshContext);
  if (!context) {
    throw new Error('useMesh must be used within MeshProvider');
  }
  return context;
}
