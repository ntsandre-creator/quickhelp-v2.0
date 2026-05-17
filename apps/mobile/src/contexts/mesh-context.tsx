import React, { createContext, useContext, useEffect, useState } from 'react';
import { getMeshService, MeshService, UnifiedPeer, MeshSyncData } from '../services/mesh/mesh-service';

interface MeshContextType {
  meshService: MeshService;
  peers: UnifiedPeer[];
  connectedPeers: UnifiedPeer[];
  isRunning: boolean;
  statistics: any;
  startMesh: () => Promise<void>;
  stopMesh: () => Promise<void>;
  connectToPeer: (peerId: string) => Promise<boolean>;
  disconnectFromPeer: (peerId: string) => Promise<void>;
  queueSync: (data: MeshSyncData) => void;
  broadcast: (data: MeshSyncData) => Promise<number>;
  refreshPeers: () => void;
}

const MeshContext = createContext<MeshContextType | undefined>(undefined);

export function MeshProvider({ children }: { children: React.ReactNode }) {
  const [meshService] = useState(() => getMeshService());
  const [peers, setPeers] = useState<UnifiedPeer[]>([]);
  const [connectedPeers, setConnectedPeers] = useState<UnifiedPeer[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [statistics, setStatistics] = useState<any>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Refresh peers periodically
  useEffect(() => {
    const interval = setInterval(() => {
      setRefreshTrigger((prev) => prev + 1);
    }, 5000); // Refresh every 5 seconds

    return () => clearInterval(interval);
  }, []);

  // Update peers when refresh is triggered
  useEffect(() => {
    if (isRunning) {
      const allPeers = meshService.getPeers();
      const connected = meshService.getConnectedPeers();
      const stats = meshService.getStatistics();

      setPeers(allPeers);
      setConnectedPeers(connected);
      setStatistics(stats);
    }
  }, [refreshTrigger, isRunning, meshService]);

  const startMesh = async () => {
    try {
      await meshService.startMesh();
      setIsRunning(true);
    } catch (err) {
      console.error('Failed to start mesh:', err);
      throw err;
    }
  };

  const stopMesh = async () => {
    try {
      await meshService.stopMesh();
      setIsRunning(false);
      setPeers([]);
      setConnectedPeers([]);
    } catch (err) {
      console.error('Failed to stop mesh:', err);
    }
  };

  const connectToPeer = async (peerId: string): Promise<boolean> => {
    try {
      const success = await meshService.connectToPeer(peerId);
      if (success) {
        setRefreshTrigger((prev) => prev + 1);
      }
      return success;
    } catch (err) {
      console.error('Failed to connect to peer:', err);
      return false;
    }
  };

  const disconnectFromPeer = async (peerId: string) => {
    try {
      await meshService.disconnectFromPeer(peerId);
      setRefreshTrigger((prev) => prev + 1);
    } catch (err) {
      console.error('Failed to disconnect from peer:', err);
    }
  };

  const queueSync = (data: MeshSyncData) => {
    meshService.queueSync(data);
  };

  const broadcast = async (data: MeshSyncData): Promise<number> => {
    return meshService.broadcast(data);
  };

  const refreshPeers = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (isRunning) {
        meshService.cleanup();
      }
    };
  }, [meshService, isRunning]);

  return (
    <MeshContext.Provider
      value={{
        meshService,
        peers,
        connectedPeers,
        isRunning,
        statistics,
        startMesh,
        stopMesh,
        connectToPeer,
        disconnectFromPeer,
        queueSync,
        broadcast,
        refreshPeers,
      }}
    >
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
