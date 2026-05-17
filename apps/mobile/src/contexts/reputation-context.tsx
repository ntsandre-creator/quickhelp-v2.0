import React, { createContext, useContext, useState } from 'react';
import { LocalReputationSystem, ReputationScore, ReputationRecord } from '@quickhelp/local-currency';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface ReputationContextType {
  reputationSystem: LocalReputationSystem;
  addRating: (
    fromUserId: string,
    toUserId: string,
    rating: 1 | 2 | 3 | 4 | 5,
    comment: string,
    taskId: string
  ) => Promise<void>;
  getReputationScore: (userId: string) => ReputationScore;
  getRatings: (userId: string) => ReputationRecord[];
  getReputationBadge: (userId: string) => string;
  getTopRatedUsers: (limit?: number) => ReputationScore[];
  getStatistics: () => any;
  recordTaskCompletion: (userId: string) => void;
  recordTaskCancellation: (userId: string) => void;
  recordDisputeWin: (userId: string) => void;
  recordDisputeLoss: (userId: string) => void;
}

const ReputationContext = createContext<ReputationContextType | undefined>(undefined);

export function ReputationProvider({ children }: { children: React.ReactNode }) {
  const [reputationSystem] = useState(() => new LocalReputationSystem());

  const addRating = async (
    fromUserId: string,
    toUserId: string,
    rating: 1 | 2 | 3 | 4 | 5,
    comment: string,
    taskId: string
  ) => {
    try {
      const record = reputationSystem.addRating(fromUserId, toUserId, rating, comment, taskId);

      // Save to storage
      const ratings = await AsyncStorage.getItem(`ratings_${toUserId}`);
      const ratingsList = ratings ? JSON.parse(ratings) : [];
      ratingsList.push(record);
      await AsyncStorage.setItem(`ratings_${toUserId}`, JSON.stringify(ratingsList));
    } catch (err) {
      console.error('Failed to add rating:', err);
      throw err;
    }
  };

  const getReputationScore = (userId: string): ReputationScore => {
    return reputationSystem.getReputationScore(userId);
  };

  const getRatings = (userId: string): ReputationRecord[] => {
    return reputationSystem.getRatings(userId);
  };

  const getReputationBadge = (userId: string): string => {
    return reputationSystem.getReputationBadge(userId);
  };

  const getTopRatedUsers = (limit: number = 10): ReputationScore[] => {
    return reputationSystem.getTopRatedUsers(limit);
  };

  const getStatistics = () => {
    return reputationSystem.getStatistics();
  };

  const recordTaskCompletion = (userId: string) => {
    reputationSystem.recordTaskCompletion(userId);
  };

  const recordTaskCancellation = (userId: string) => {
    reputationSystem.recordTaskCancellation(userId);
  };

  const recordDisputeWin = (userId: string) => {
    reputationSystem.recordDisputeWin(userId);
  };

  const recordDisputeLoss = (userId: string) => {
    reputationSystem.recordDisputeLoss(userId);
  };

  return (
    <ReputationContext.Provider
      value={{
        reputationSystem,
        addRating,
        getReputationScore,
        getRatings,
        getReputationBadge,
        getTopRatedUsers,
        getStatistics,
        recordTaskCompletion,
        recordTaskCancellation,
        recordDisputeWin,
        recordDisputeLoss,
      }}
    >
      {children}
    </ReputationContext.Provider>
  );
}

export function useReputation() {
  const context = useContext(ReputationContext);
  if (!context) {
    throw new Error('useReputation must be used within ReputationProvider');
  }
  return context;
}
