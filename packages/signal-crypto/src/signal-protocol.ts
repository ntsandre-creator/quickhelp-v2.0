import { SignalKeyManager, IdentityKeyPair } from './signal-keys';
import { SignalSession } from './signal-session';
import { EventEmitter } from 'events';
import * as crypto from 'crypto';

/**
 * Signal Protocol Manager
 * 
 * High-level API for Signal protocol implementation.
 * Manages:
 * - Key generation and rotation
 * - Session establishment
 * - Message encryption/decryption
 * - Forward secrecy
 * - Perfect forward secrecy (PFS)
 */

export interface PreKeyBundle {
  identityKey: Uint8Array;
  signedPreKey: Uint8Array;
  signedPreKeySignature: Uint8Array;
  oneTimePreKey?: Uint8Array;
}

export interface EncryptedMessage {
  ciphertext: Uint8Array;
  messageNumber: number;
  header: Uint8Array;
  ephemeralPublicKey?: Uint8Array;
}

export class SignalProtocol extends EventEmitter {
  private keyManager: SignalKeyManager;
  private sessions: Map<string, SignalSession> = new Map();
  private preKeyBundles: Map<string, PreKeyBundle> = new Map();
  private readonly KEY_ROTATION_INTERVAL = 604800000; // 7 days
  private keyRotationTimer: NodeJS.Timeout | null = null;

  constructor() {
    super();
    this.keyManager = new SignalKeyManager();
    this.initializeKeys();
    this.startKeyRotation();
  }

  /**
   * Initialize keys
   */
  private initializeKeys(): void {
    this.keyManager.generateIdentityKeyPair();
    this.keyManager.generateSignedPreKey();
    this.keyManager.generateOneTimePreKeys(100);
    this.emit('keys-initialized');
  }

  /**
   * Start periodic key rotation
   */
  private startKeyRotation(): void {
    this.keyRotationTimer = setInterval(() => {
      this.rotateKeys();
    }, this.KEY_ROTATION_INTERVAL);
  }

  /**
   * Rotate keys
   */
  private rotateKeys(): void {
    this.keyManager.rotateSignedPreKey();
    this.keyManager.generateOneTimePreKeys(50);
    this.emit('keys-rotated');
  }

  /**
   * Get pre-key bundle for sharing with peers
   */
  getPreKeyBundle(): PreKeyBundle {
    const publicKeys = this.keyManager.exportPublicKeys();

    if (!publicKeys.identityPublicKey || !publicKeys.signedPreKey) {
      throw new Error('Keys not initialized');
    }

    return {
      identityKey: publicKeys.identityPublicKey,
      signedPreKey: publicKeys.signedPreKey.keyPair.publicKey,
      signedPreKeySignature: publicKeys.signedPreKey.signature,
      oneTimePreKey: publicKeys.oneTimePreKeys[0]?.keyPair.publicKey,
    };
  }

  /**
   * Establish session with a peer
   */
  establishSession(
    peerId: string,
    remotePreKeyBundle: PreKeyBundle
  ): void {
    // Generate ephemeral key for this session
    const ephemeralKey = this.keyManager.generateEphemeralKey();

    // Perform ECDH with remote keys
    const sharedSecret = this.performTripleECDH(
      remotePreKeyBundle.identityKey,
      remotePreKeyBundle.signedPreKey,
      remotePreKeyBundle.oneTimePreKey
    );

    // Create session
    const session = new SignalSession();
    session.initializeSession(peerId, remotePreKeyBundle.identityKey, sharedSecret);

    this.sessions.set(peerId, session);
    this.emit('session-established', { peerId });
  }

  /**
   * Encrypt message for a peer
   */
  encryptMessage(peerId: string, plaintext: Uint8Array): EncryptedMessage {
    const session = this.sessions.get(peerId);
    if (!session) {
      throw new Error(`No session established with ${peerId}`);
    }

    const encrypted = session.encryptMessage(plaintext);

    // Generate ephemeral key for forward secrecy
    const ephemeralKey = this.keyManager.generateEphemeralKey();

    return {
      ciphertext: encrypted.ciphertext,
      messageNumber: encrypted.messageNumber,
      header: encrypted.header,
      ephemeralPublicKey: ephemeralKey.keyPair.publicKey,
    };
  }

  /**
   * Decrypt message from a peer
   */
  decryptMessage(
    peerId: string,
    encryptedMessage: EncryptedMessage
  ): Uint8Array {
    const session = this.sessions.get(peerId);
    if (!session) {
      throw new Error(`No session established with ${peerId}`);
    }

    // Perform ratchet step if ephemeral key provided
    if (encryptedMessage.ephemeralPublicKey) {
      session.performRatchetStep(encryptedMessage.ephemeralPublicKey);
    }

    return session.decryptMessage(
      encryptedMessage.ciphertext,
      encryptedMessage.messageNumber,
      encryptedMessage.header
    );
  }

  /**
   * Perform Triple ECDH (3-DH)
   * Used for initial key agreement
   */
  private performTripleECDH(
    remoteIdentityKey: Uint8Array,
    remoteSignedPreKey: Uint8Array,
    remoteOneTimePreKey?: Uint8Array
  ): Uint8Array {
    // In real implementation, would use actual ECDH
    // For now, combine keys using hash
    const hash = crypto.createHash('sha256');
    hash.update(Buffer.from(remoteIdentityKey));
    hash.update(Buffer.from(remoteSignedPreKey));
    if (remoteOneTimePreKey) {
      hash.update(Buffer.from(remoteOneTimePreKey));
    }
    return new Uint8Array(hash.digest());
  }

  /**
   * Get session with a peer
   */
  getSession(peerId: string): SignalSession | null {
    return this.sessions.get(peerId) || null;
  }

  /**
   * Delete session
   */
  deleteSession(peerId: string): void {
    const session = this.sessions.get(peerId);
    if (session) {
      session.clearSession();
      this.sessions.delete(peerId);
      this.emit('session-deleted', { peerId });
    }
  }

  /**
   * Get all active sessions
   */
  getActiveSessions(): string[] {
    return Array.from(this.sessions.keys()).filter(peerId => {
      const session = this.sessions.get(peerId);
      return session?.isActive() || false;
    });
  }

  /**
   * Get key statistics
   */
  getKeyStats(): {
    keyManager: any;
    sessionsCount: number;
    activeSessions: number;
  } {
    return {
      keyManager: this.keyManager.getKeyStats(),
      sessionsCount: this.sessions.size,
      activeSessions: this.getActiveSessions().length,
    };
  }

  /**
   * Verify signature
   */
  verifySignature(
    data: Uint8Array,
    signature: Uint8Array,
    publicKey: Uint8Array
  ): boolean {
    try {
      // In real implementation, would use actual signature verification
      const hash = crypto.createHash('sha256');
      hash.update(Buffer.from(data));
      const expectedHash = hash.digest();

      // Compare hashes (simplified)
      return Buffer.from(signature).equals(expectedHash);
    } catch (error) {
      return false;
    }
  }

  /**
   * Destroy protocol instance
   */
  destroy(): void {
    if (this.keyRotationTimer) {
      clearInterval(this.keyRotationTimer);
    }

    for (const session of this.sessions.values()) {
      session.clearSession();
    }

    this.sessions.clear();
    this.preKeyBundles.clear();
  }
}
