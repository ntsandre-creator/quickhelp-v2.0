import React, { createContext, useContext, useEffect, useState } from 'react';
import { LocalWallet, WalletFactory, Transaction } from '@quickhelp/local-currency';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface WalletContextType {
  wallet: LocalWallet | null;
  balance: number;
  isLoading: boolean;
  error: string | null;
  sendPayment: (toUserId: string, amount: number) => Promise<Transaction>;
  receivePayment: (transaction: Transaction) => Promise<void>;
  getTransactionHistory: (limit?: number) => Transaction[];
  getStatistics: () => any;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export function WalletProvider({ children, userId }: { children: React.ReactNode; userId: string }) {
  const [wallet, setWallet] = useState<LocalWallet | null>(null);
  const [balance, setBalance] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Initialize wallet on mount
  useEffect(() => {
    initializeWallet();
  }, [userId]);

  const initializeWallet = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Check if wallet exists in storage
      const savedWallet = await AsyncStorage.getItem(`wallet_${userId}`);

      if (savedWallet) {
        const walletData = JSON.parse(savedWallet);
        const newWallet = new LocalWallet(
          userId,
          walletData.privateKey,
          walletData.publicKey
        );
        setWallet(newWallet);
        setBalance(newWallet.getBalance());
      } else {
        // Create new wallet
        const newWallet = WalletFactory.createWallet(userId);
        setWallet(newWallet);
        setBalance(newWallet.getBalance());

        // Save to storage (don't save private key for security)
        const walletInfo = newWallet.getWalletInfo();
        await AsyncStorage.setItem(
          `wallet_${userId}`,
          JSON.stringify({
            userId,
            publicKey: walletInfo.publicKey,
            createdDate: new Date().toISOString(),
          })
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize wallet');
    } finally {
      setIsLoading(false);
    }
  };

  const sendPayment = async (toUserId: string, amount: number): Promise<Transaction> => {
    if (!wallet) throw new Error('Wallet not initialized');

    try {
      const transaction = wallet.sendPayment(toUserId, amount);
      setBalance(wallet.getBalance());

      // Save transaction history
      await saveTransactionHistory(transaction);

      return transaction;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Payment failed';
      setError(errorMsg);
      throw err;
    }
  };

  const receivePayment = async (transaction: Transaction): Promise<void> => {
    if (!wallet) throw new Error('Wallet not initialized');

    try {
      wallet.receivePayment(transaction.fromUserId, transaction.amount, transaction);
      setBalance(wallet.getBalance());

      // Save transaction history
      await saveTransactionHistory(transaction);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to receive payment';
      setError(errorMsg);
      throw err;
    }
  };

  const getTransactionHistory = (limit: number = 50): Transaction[] => {
    if (!wallet) return [];
    return wallet.getTransactionHistory(limit);
  };

  const getStatistics = () => {
    if (!wallet) return null;
    return wallet.getStatistics();
  };

  const saveTransactionHistory = async (transaction: Transaction) => {
    const history = await AsyncStorage.getItem(`transactions_${userId}`);
    const transactions = history ? JSON.parse(history) : [];
    transactions.push(transaction);
    await AsyncStorage.setItem(`transactions_${userId}`, JSON.stringify(transactions));
  };

  return (
    <WalletContext.Provider
      value={{
        wallet,
        balance,
        isLoading,
        error,
        sendPayment,
        receivePayment,
        getTransactionHistory,
        getStatistics,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within WalletProvider');
  }
  return context;
}
