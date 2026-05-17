/**
 * QuickHelp Local Wallet - P2P In-App Currency System
 * Manages QH Coins (QuickHelp Coins) without any server or internet
 */

import crypto from 'crypto';

export interface Transaction {
  id: string;
  fromUserId: string;
  toUserId: string;
  amount: number;
  type: 'payment' | 'task-reward' | 'escrow-release' | 'initial';
  status: 'pending' | 'confirmed' | 'failed';
  timestamp: Date;
  signature: string;
  nonce: string;
}

export interface Wallet {
  userId: string;
  balance: number;
  totalEarned: number;
  totalSpent: number;
  transactionHistory: Transaction[];
  lastUpdated: Date;
  publicKey: string;
}

export class LocalWallet {
  private userId: string;
  private wallet: Wallet;
  private privateKey: string;
  private publicKey: string;

  constructor(userId: string, privateKey: string, publicKey: string) {
    this.userId = userId;
    this.privateKey = privateKey;
    this.publicKey = publicKey;
    this.wallet = {
      userId,
      balance: 100, // Initial balance for new users
      totalEarned: 100,
      totalSpent: 0,
      transactionHistory: [],
      lastUpdated: new Date(),
      publicKey,
    };
  }

  /**
   * Get current balance
   */
  getBalance(): number {
    return this.wallet.balance;
  }

  /**
   * Get wallet info
   */
  getWalletInfo(): Wallet {
    return { ...this.wallet };
  }

  /**
   * Send payment to another user
   */
  sendPayment(toUserId: string, amount: number): Transaction {
    if (amount <= 0) {
      throw new Error('Amount must be positive');
    }

    if (this.wallet.balance < amount) {
      throw new Error('Insufficient balance');
    }

    const transaction: Transaction = {
      id: this.generateTransactionId(),
      fromUserId: this.userId,
      toUserId,
      amount,
      type: 'payment',
      status: 'pending',
      timestamp: new Date(),
      signature: '',
      nonce: this.generateNonce(),
    };

    // Sign transaction
    transaction.signature = this.signTransaction(transaction);

    // Update local balance
    this.wallet.balance -= amount;
    this.wallet.totalSpent += amount;
    this.wallet.transactionHistory.push(transaction);
    this.wallet.lastUpdated = new Date();

    return transaction;
  }

  /**
   * Receive payment from another user
   */
  receivePayment(fromUserId: string, amount: number, transaction: Transaction): void {
    if (!this.verifyTransaction(transaction)) {
      throw new Error('Invalid transaction signature');
    }

    if (transaction.toUserId !== this.userId) {
      throw new Error('Transaction not for this user');
    }

    if (transaction.amount !== amount) {
      throw new Error('Amount mismatch');
    }

    // Update balance
    this.wallet.balance += amount;
    this.wallet.totalEarned += amount;
    transaction.status = 'confirmed';
    this.wallet.transactionHistory.push(transaction);
    this.wallet.lastUpdated = new Date();
  }

  /**
   * Lock funds for escrow
   */
  lockFunds(escrowId: string, amount: number): Transaction {
    if (amount <= 0) {
      throw new Error('Amount must be positive');
    }

    if (this.wallet.balance < amount) {
      throw new Error('Insufficient balance');
    }

    const transaction: Transaction = {
      id: this.generateTransactionId(),
      fromUserId: this.userId,
      toUserId: escrowId, // Escrow ID as recipient
      amount,
      type: 'escrow-release',
      status: 'pending',
      timestamp: new Date(),
      signature: '',
      nonce: this.generateNonce(),
    };

    transaction.signature = this.signTransaction(transaction);

    // Lock funds (reduce balance)
    this.wallet.balance -= amount;
    this.wallet.transactionHistory.push(transaction);
    this.wallet.lastUpdated = new Date();

    return transaction;
  }

  /**
   * Release locked funds
   */
  releaseFunds(toUserId: string, amount: number): Transaction {
    const transaction: Transaction = {
      id: this.generateTransactionId(),
      fromUserId: this.userId,
      toUserId,
      amount,
      type: 'escrow-release',
      status: 'confirmed',
      timestamp: new Date(),
      signature: '',
      nonce: this.generateNonce(),
    };

    transaction.signature = this.signTransaction(transaction);

    // Add funds to balance
    this.wallet.balance += amount;
    this.wallet.totalEarned += amount;
    this.wallet.transactionHistory.push(transaction);
    this.wallet.lastUpdated = new Date();

    return transaction;
  }

  /**
   * Refund locked funds
   */
  refundFunds(amount: number): Transaction {
    const transaction: Transaction = {
      id: this.generateTransactionId(),
      fromUserId: this.userId,
      toUserId: this.userId,
      amount,
      type: 'payment',
      status: 'confirmed',
      timestamp: new Date(),
      signature: '',
      nonce: this.generateNonce(),
    };

    transaction.signature = this.signTransaction(transaction);

    // Restore funds
    this.wallet.balance += amount;
    this.wallet.transactionHistory.push(transaction);
    this.wallet.lastUpdated = new Date();

    return transaction;
  }

  /**
   * Get transaction history
   */
  getTransactionHistory(limit: number = 50): Transaction[] {
    return this.wallet.transactionHistory.slice(-limit);
  }

  /**
   * Verify transaction signature
   */
  verifyTransaction(transaction: Transaction): boolean {
    try {
      const transactionCopy = { ...transaction };
      const signature = transactionCopy.signature;
      transactionCopy.signature = '';

      const message = JSON.stringify(transactionCopy);
      const publicKey = crypto.createPublicKey({
        key: this.publicKey,
        format: 'pem',
      });

      const verifier = crypto.createVerify('SHA256');
      verifier.update(message);
      return verifier.verify(publicKey, signature, 'hex');
    } catch (error) {
      return false;
    }
  }

  /**
   * Sign transaction with private key
   */
  private signTransaction(transaction: Transaction): string {
    const transactionCopy = { ...transaction };
    transactionCopy.signature = '';

    const message = JSON.stringify(transactionCopy);
    const signer = crypto.createSign('SHA256');
    signer.update(message);
    return signer.sign(this.privateKey, 'hex');
  }

  /**
   * Generate unique transaction ID
   */
  private generateTransactionId(): string {
    return `tx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate nonce for replay attack prevention
   */
  private generateNonce(): string {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Get transaction statistics
   */
  getStatistics(): {
    totalTransactions: number;
    totalSent: number;
    totalReceived: number;
    averageTransactionSize: number;
  } {
    const sent = this.wallet.transactionHistory.filter(
      (t) => t.fromUserId === this.userId
    ).length;
    const received = this.wallet.transactionHistory.filter(
      (t) => t.toUserId === this.userId
    ).length;

    return {
      totalTransactions: this.wallet.transactionHistory.length,
      totalSent: sent,
      totalReceived: received,
      averageTransactionSize:
        this.wallet.transactionHistory.length > 0
          ? this.wallet.totalSpent / sent || 0
          : 0,
    };
  }
}

/**
 * Wallet Factory - Generate keypairs for new users
 */
export class WalletFactory {
  static generateKeyPair(): { privateKey: string; publicKey: string } {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
      publicKeyEncoding: {
        type: 'spki',
        format: 'pem',
      },
      privateKeyEncoding: {
        type: 'pkcs8',
        format: 'pem',
      },
    });

    return { privateKey, publicKey };
  }

  static createWallet(userId: string): LocalWallet {
    const { privateKey, publicKey } = this.generateKeyPair();
    return new LocalWallet(userId, privateKey, publicKey);
  }
}
