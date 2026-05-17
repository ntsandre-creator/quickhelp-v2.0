import React, { createContext, useContext, useState } from 'react';
import { LocalEscrowService, Escrow, DisputeRecord } from '@quickhelp/local-currency';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface EscrowContextType {
  escrowService: LocalEscrowService;
  createEscrow: (
    buyerId: string,
    sellerId: string,
    taskId: string,
    amount: number
  ) => Promise<Escrow>;
  getEscrow: (escrowId: string) => Escrow | null;
  approveRelease: (escrowId: string, buyerId: string) => Promise<void>;
  requestRefund: (escrowId: string, initiatedBy: string, reason: string) => Promise<DisputeRecord>;
  addEvidence: (disputeId: string, userId: string, evidence: string) => Promise<void>;
  voteOnDispute: (
    disputeId: string,
    voterId: string,
    vote: 'refund' | 'release' | 'split'
  ) => Promise<void>;
  getUserEscrows: (userId: string) => Escrow[];
  getStatistics: () => any;
}

const EscrowContext = createContext<EscrowContextType | undefined>(undefined);

export function EscrowProvider({ children }: { children: React.ReactNode }) {
  const [escrowService] = useState(() => new LocalEscrowService());

  const createEscrow = async (
    buyerId: string,
    sellerId: string,
    taskId: string,
    amount: number
  ): Promise<Escrow> => {
    try {
      const escrow = escrowService.createEscrow(buyerId, sellerId, taskId, amount);

      // Save to storage
      const escrows = await AsyncStorage.getItem('escrows');
      const escrowsList = escrows ? JSON.parse(escrows) : [];
      escrowsList.push(escrow);
      await AsyncStorage.setItem('escrows', JSON.stringify(escrowsList));

      return escrow;
    } catch (err) {
      console.error('Failed to create escrow:', err);
      throw err;
    }
  };

  const getEscrow = (escrowId: string): Escrow | null => {
    return escrowService.getEscrow(escrowId);
  };

  const approveRelease = async (escrowId: string, buyerId: string): Promise<void> => {
    try {
      escrowService.approveRelease(escrowId, buyerId);

      // Update storage
      const escrows = await AsyncStorage.getItem('escrows');
      const escrowsList = escrows ? JSON.parse(escrows) : [];
      const updatedList = escrowsList.map((e: Escrow) =>
        e.id === escrowId ? { ...e, status: 'released' as const } : e
      );
      await AsyncStorage.setItem('escrows', JSON.stringify(updatedList));
    } catch (err) {
      console.error('Failed to approve release:', err);
      throw err;
    }
  };

  const requestRefund = async (
    escrowId: string,
    initiatedBy: string,
    reason: string
  ): Promise<DisputeRecord> => {
    try {
      const dispute = escrowService.requestRefund(escrowId, initiatedBy, reason);

      // Save to storage
      const disputes = await AsyncStorage.getItem('disputes');
      const disputesList = disputes ? JSON.parse(disputes) : [];
      disputesList.push(dispute);
      await AsyncStorage.setItem('disputes', JSON.stringify(disputesList));

      return dispute;
    } catch (err) {
      console.error('Failed to request refund:', err);
      throw err;
    }
  };

  const addEvidence = async (disputeId: string, userId: string, evidence: string): Promise<void> => {
    try {
      escrowService.addEvidence(disputeId, userId, evidence);

      // Update storage
      const disputes = await AsyncStorage.getItem('disputes');
      const disputesList = disputes ? JSON.parse(disputes) : [];
      const updatedList = disputesList.map((d: DisputeRecord) =>
        d.id === disputeId ? { ...d, evidence: [...d.evidence, `${userId}: ${evidence}`] } : d
      );
      await AsyncStorage.setItem('disputes', JSON.stringify(updatedList));
    } catch (err) {
      console.error('Failed to add evidence:', err);
      throw err;
    }
  };

  const voteOnDispute = async (
    disputeId: string,
    voterId: string,
    vote: 'refund' | 'release' | 'split'
  ): Promise<void> => {
    try {
      escrowService.voteOnDispute(disputeId, voterId, vote);

      // Update storage
      const disputes = await AsyncStorage.getItem('disputes');
      const disputesList = disputes ? JSON.parse(disputes) : [];
      const updatedList = disputesList.map((d: DisputeRecord) =>
        d.id === disputeId
          ? {
              ...d,
              votes: [...(d.votes || []), { voterId, vote, timestamp: new Date() }],
            }
          : d
      );
      await AsyncStorage.setItem('disputes', JSON.stringify(updatedList));
    } catch (err) {
      console.error('Failed to vote on dispute:', err);
      throw err;
    }
  };

  const getUserEscrows = (userId: string): Escrow[] => {
    return escrowService.getUserEscrows(userId);
  };

  const getStatistics = () => {
    return escrowService.getStatistics();
  };

  return (
    <EscrowContext.Provider
      value={{
        escrowService,
        createEscrow,
        getEscrow,
        approveRelease,
        requestRefund,
        addEvidence,
        voteOnDispute,
        getUserEscrows,
        getStatistics,
      }}
    >
      {children}
    </EscrowContext.Provider>
  );
}

export function useEscrow() {
  const context = useContext(EscrowContext);
  if (!context) {
    throw new Error('useEscrow must be used within EscrowProvider');
  }
  return context;
}
