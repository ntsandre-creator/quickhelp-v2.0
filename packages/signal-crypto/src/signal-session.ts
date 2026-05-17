import * as crypto from 'crypto';

/**
 * Signal Protocol Session Management
 * 
 * Manages encrypted sessions between two parties.
 * Implements:
 * - Double Ratchet Algorithm (DRA) for forward secrecy
 * - Chain keys and message keys
 * - Session state tracking
 * - Key derivation
 */

export interface SessionState {
  sessionId: string;
  remoteIdentityPublicKey: Uint8Array;
  rootKey: Uint8Array;
  chainKeyS: Uint8Array; // Sender chain key
  chainKeyR: Uint8Array; // Receiver chain key
  messageNumber: number;
  previousChainLength: number;
  createdAt: number;
  lastActivity: number;
}

export interface MessageKey {
  key: Uint8Array;
  iv: Uint8Array;
  messageNumber: number;
  chainKeyIndex: number;
}

export class SignalSession {
  private sessionState: SessionState | null = null;
  private messageKeyCache: Map<number, MessageKey> = new Map();
  private readonly HASH_ALGORITHM = 'sha256';
  private readonly CIPHER_ALGORITHM = 'aes-256-gcm';

  /**
   * Initialize a new session
   */
  initializeSession(
    sessionId: string,
    remoteIdentityPublicKey: Uint8Array,
    sharedSecret: Uint8Array
  ): void {
    // Derive initial keys from shared secret
    const rootKey = this.deriveKey(sharedSecret, 'root', 32);
    const chainKeyS = this.deriveKey(sharedSecret, 'chain-sender', 32);
    const chainKeyR = this.deriveKey(sharedSecret, 'chain-receiver', 32);

    this.sessionState = {
      sessionId,
      remoteIdentityPublicKey,
      rootKey,
      chainKeyS,
      chainKeyR,
      messageNumber: 0,
      previousChainLength: 0,
      createdAt: Date.now(),
      lastActivity: Date.now(),
    };
  }

  /**
   * Encrypt a message using the session
   */
  encryptMessage(plaintext: Uint8Array): {
    ciphertext: Uint8Array;
    messageNumber: number;
    header: Uint8Array;
  } {
    if (!this.sessionState) {
      throw new Error('Session not initialized');
    }

    // Derive message key from chain key
    const messageKey = this.deriveMessageKey(this.sessionState.chainKeyS);

    // Encrypt message
    const cipher = crypto.createCipheriv(
      this.CIPHER_ALGORITHM,
      Buffer.from(messageKey.key),
      Buffer.from(messageKey.iv)
    );

    cipher.setAAD(Buffer.from(this.sessionState.sessionId));

    let ciphertext = cipher.update(Buffer.from(plaintext));
    ciphertext = Buffer.concat([ciphertext, cipher.final()]);

    const authTag = cipher.getAuthTag();
    const fullCiphertext = Buffer.concat([ciphertext, authTag]);

    // Advance chain key (ratchet)
    this.sessionState.chainKeyS = this.deriveKey(
      this.sessionState.chainKeyS,
      'chain-advance',
      32
    );
    this.sessionState.messageNumber++;
    this.sessionState.lastActivity = Date.now();

    // Create header with metadata
    const header = this.createMessageHeader(messageKey.messageNumber);

    return {
      ciphertext: new Uint8Array(fullCiphertext),
      messageNumber: messageKey.messageNumber,
      header,
    };
  }

  /**
   * Decrypt a message using the session
   */
  decryptMessage(
    ciphertext: Uint8Array,
    messageNumber: number,
    header: Uint8Array
  ): Uint8Array {
    if (!this.sessionState) {
      throw new Error('Session not initialized');
    }

    // Check if we have cached message key
    let messageKey = this.messageKeyCache.get(messageNumber);

    if (!messageKey) {
      // Derive message key from chain key
      // In real implementation, would handle out-of-order messages
      messageKey = this.deriveMessageKey(this.sessionState.chainKeyR);

      // Advance chain key
      this.sessionState.chainKeyR = this.deriveKey(
        this.sessionState.chainKeyR,
        'chain-advance',
        32
      );
    }

    // Decrypt message
    const authTagSize = 16; // GCM auth tag is 16 bytes
    const encryptedData = ciphertext.slice(0, -authTagSize);
    const authTag = ciphertext.slice(-authTagSize);

    const decipher = crypto.createDecipheriv(
      this.CIPHER_ALGORITHM,
      Buffer.from(messageKey.key),
      Buffer.from(messageKey.iv)
    );

    decipher.setAAD(Buffer.from(this.sessionState.sessionId));
    decipher.setAuthTag(Buffer.from(authTag));

    let plaintext = decipher.update(Buffer.from(encryptedData));
    plaintext = Buffer.concat([plaintext, decipher.final()]);

    this.sessionState.lastActivity = Date.now();

    return new Uint8Array(plaintext);
  }

  /**
   * Perform ratchet step (Double Ratchet Algorithm)
   */
  performRatchetStep(remoteEphemeralPublicKey: Uint8Array): void {
    if (!this.sessionState) {
      throw new Error('Session not initialized');
    }

    // Derive new root key and chain key
    const sharedSecret = this.performECDH(remoteEphemeralPublicKey);
    const newRootKey = this.deriveKey(
      Buffer.concat([this.sessionState.rootKey, sharedSecret]),
      'root-ratchet',
      32
    );
    const newChainKey = this.deriveKey(sharedSecret, 'chain-ratchet', 32);

    this.sessionState.rootKey = newRootKey;
    this.sessionState.previousChainLength = this.sessionState.messageNumber;
    this.sessionState.chainKeyR = newChainKey;
    this.sessionState.messageNumber = 0;
  }

  /**
   * Derive message key from chain key
   */
  private deriveMessageKey(chainKey: Uint8Array): MessageKey {
    const messageKey = this.deriveKey(chainKey, 'message-key', 32);
    const iv = this.deriveKey(chainKey, 'message-iv', 16);

    return {
      key: messageKey,
      iv,
      messageNumber: this.sessionState?.messageNumber || 0,
      chainKeyIndex: 0,
    };
  }

  /**
   * Derive key using HKDF
   */
  private deriveKey(
    inputKey: Uint8Array,
    info: string,
    length: number
  ): Uint8Array {
    // HKDF-SHA256
    const salt = Buffer.alloc(32, 0);
    const hkdf = crypto.hkdfSync(
      this.HASH_ALGORITHM,
      Buffer.from(inputKey),
      salt,
      Buffer.from(info),
      length
    );
    return new Uint8Array(hkdf);
  }

  /**
   * Perform ECDH key agreement
   */
  private performECDH(remotePublicKey: Uint8Array): Uint8Array {
    // In real implementation, would use actual ECDH
    // For now, return derived key
    const hash = crypto.createHash(this.HASH_ALGORITHM);
    hash.update(Buffer.from(remotePublicKey));
    return new Uint8Array(hash.digest());
  }

  /**
   * Create message header with metadata
   */
  private createMessageHeader(messageNumber: number): Uint8Array {
    const header = Buffer.alloc(4);
    header.writeUInt32BE(messageNumber, 0);
    return new Uint8Array(header);
  }

  /**
   * Get session state
   */
  getSessionState(): SessionState | null {
    return this.sessionState ? { ...this.sessionState } : null;
  }

  /**
   * Check if session is active
   */
  isActive(): boolean {
    if (!this.sessionState) {
      return false;
    }
    // Session is active if used within last hour
    return Date.now() - this.sessionState.lastActivity < 3600000;
  }

  /**
   * Get session statistics
   */
  getStats(): {
    messageNumber: number;
    cachedMessageKeys: number;
    lastActivity: number;
    isActive: boolean;
  } {
    return {
      messageNumber: this.sessionState?.messageNumber || 0,
      cachedMessageKeys: this.messageKeyCache.size,
      lastActivity: this.sessionState?.lastActivity || 0,
      isActive: this.isActive(),
    };
  }

  /**
   * Clear session
   */
  clearSession(): void {
    this.sessionState = null;
    this.messageKeyCache.clear();
  }
}
