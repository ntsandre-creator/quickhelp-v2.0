import * as crypto from 'crypto';

/**
 * Signal Protocol Key Management
 * 
 * Implements key generation, storage, and rotation for Signal protocol.
 * Supports:
 * - Identity key pairs (long-term)
 * - Signed pre-keys (medium-term)
 * - One-time pre-keys (short-term)
 * - Ephemeral keys (per-session)
 */

export interface IdentityKeyPair {
  publicKey: Uint8Array;
  privateKey: Uint8Array;
}

export interface SignedPreKey {
  id: number;
  keyPair: IdentityKeyPair;
  signature: Uint8Array;
  timestamp: number;
}

export interface OneTimePreKey {
  id: number;
  keyPair: IdentityKeyPair;
  isUsed: boolean;
  createdAt: number;
}

export interface EphemeralKey {
  id: string;
  keyPair: IdentityKeyPair;
  createdAt: number;
  expiresAt: number;
}

export class SignalKeyManager {
  private identityKeyPair: IdentityKeyPair | null = null;
  private signedPreKeys: Map<number, SignedPreKey> = new Map();
  private oneTimePreKeys: Map<number, OneTimePreKey> = new Map();
  private ephemeralKeys: Map<string, EphemeralKey> = new Map();
  private nextSignedPreKeyId = 1;
  private nextOneTimePreKeyId = 1;

  /**
   * Generate identity key pair (long-term)
   */
  generateIdentityKeyPair(): IdentityKeyPair {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
      publicKeyEncoding: {
        type: 'spki',
        format: 'der',
      },
      privateKeyEncoding: {
        type: 'pkcs8',
        format: 'der',
      },
    });

    this.identityKeyPair = {
      publicKey: new Uint8Array(publicKey as Buffer),
      privateKey: new Uint8Array(privateKey as Buffer),
    };

    return this.identityKeyPair;
  }

  /**
   * Get identity public key
   */
  getIdentityPublicKey(): Uint8Array | null {
    return this.identityKeyPair?.publicKey || null;
  }

  /**
   * Generate signed pre-key (medium-term, rotated periodically)
   */
  generateSignedPreKey(): SignedPreKey {
    if (!this.identityKeyPair) {
      throw new Error('Identity key pair not initialized');
    }

    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
      publicKeyEncoding: { type: 'spki', format: 'der' },
      privateKeyEncoding: { type: 'pkcs8', format: 'der' },
    });

    const keyPair: IdentityKeyPair = {
      publicKey: new Uint8Array(publicKey as Buffer),
      privateKey: new Uint8Array(privateKey as Buffer),
    };

    // Sign the pre-key with identity private key
    const sign = crypto.createSign('sha256');
    sign.update(Buffer.from(keyPair.publicKey));
    const signature = new Uint8Array(sign.sign(Buffer.from(this.identityKeyPair.privateKey)));

    const signedPreKey: SignedPreKey = {
      id: this.nextSignedPreKeyId++,
      keyPair,
      signature,
      timestamp: Date.now(),
    };

    this.signedPreKeys.set(signedPreKey.id, signedPreKey);
    return signedPreKey;
  }

  /**
   * Generate one-time pre-keys (short-term, single use)
   */
  generateOneTimePreKeys(count: number = 100): OneTimePreKey[] {
    const keys: OneTimePreKey[] = [];

    for (let i = 0; i < count; i++) {
      const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
        namedCurve: 'prime256v1',
        publicKeyEncoding: { type: 'spki', format: 'der' },
        privateKeyEncoding: { type: 'pkcs8', format: 'der' },
      });

      const oneTimePreKey: OneTimePreKey = {
        id: this.nextOneTimePreKeyId++,
        keyPair: {
          publicKey: new Uint8Array(publicKey as Buffer),
          privateKey: new Uint8Array(privateKey as Buffer),
        },
        isUsed: false,
        createdAt: Date.now(),
      };

      this.oneTimePreKeys.set(oneTimePreKey.id, oneTimePreKey);
      keys.push(oneTimePreKey);
    }

    return keys;
  }

  /**
   * Generate ephemeral key (per-session, forward secrecy)
   */
  generateEphemeralKey(ttlMs: number = 3600000): EphemeralKey {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
      publicKeyEncoding: { type: 'spki', format: 'der' },
      privateKeyEncoding: { type: 'pkcs8', format: 'der' },
    });

    const ephemeralKey: EphemeralKey = {
      id: crypto.randomUUID(),
      keyPair: {
        publicKey: new Uint8Array(publicKey as Buffer),
        privateKey: new Uint8Array(privateKey as Buffer),
      },
      createdAt: Date.now(),
      expiresAt: Date.now() + ttlMs,
    };

    this.ephemeralKeys.set(ephemeralKey.id, ephemeralKey);
    return ephemeralKey;
  }

  /**
   * Mark one-time pre-key as used
   */
  markOneTimePreKeyAsUsed(keyId: number): void {
    const key = this.oneTimePreKeys.get(keyId);
    if (key) {
      key.isUsed = true;
    }
  }

  /**
   * Get unused one-time pre-keys
   */
  getUnusedOneTimePreKeys(): OneTimePreKey[] {
    return Array.from(this.oneTimePreKeys.values()).filter(key => !key.isUsed);
  }

  /**
   * Get current signed pre-key
   */
  getCurrentSignedPreKey(): SignedPreKey | null {
    if (this.signedPreKeys.size === 0) {
      return null;
    }
    const lastId = Math.max(...this.signedPreKeys.keys());
    return this.signedPreKeys.get(lastId) || null;
  }

  /**
   * Rotate signed pre-key (should be done periodically)
   */
  rotateSignedPreKey(): SignedPreKey {
    // Remove old signed pre-keys (keep last 2)
    if (this.signedPreKeys.size > 2) {
      const ids = Array.from(this.signedPreKeys.keys()).sort((a, b) => a - b);
      for (let i = 0; i < ids.length - 2; i++) {
        this.signedPreKeys.delete(ids[i]);
      }
    }

    return this.generateSignedPreKey();
  }

  /**
   * Clean up expired ephemeral keys
   */
  cleanupExpiredEphemeralKeys(): void {
    const now = Date.now();
    for (const [id, key] of this.ephemeralKeys) {
      if (key.expiresAt < now) {
        this.ephemeralKeys.delete(id);
      }
    }
  }

  /**
   * Get ephemeral key by ID
   */
  getEphemeralKey(keyId: string): EphemeralKey | null {
    return this.ephemeralKeys.get(keyId) || null;
  }

  /**
   * Get key statistics
   */
  getKeyStats(): {
    hasIdentityKey: boolean;
    signedPreKeysCount: number;
    oneTimePreKeysCount: number;
    unusedOneTimePreKeysCount: number;
    ephemeralKeysCount: number;
  } {
    return {
      hasIdentityKey: this.identityKeyPair !== null,
      signedPreKeysCount: this.signedPreKeys.size,
      oneTimePreKeysCount: this.oneTimePreKeys.size,
      unusedOneTimePreKeysCount: this.getUnusedOneTimePreKeys().length,
      ephemeralKeysCount: this.ephemeralKeys.size,
    };
  }

  /**
   * Export public keys for sharing
   */
  exportPublicKeys(): {
    identityPublicKey: Uint8Array | null;
    signedPreKey: SignedPreKey | null;
    oneTimePreKeys: OneTimePreKey[];
  } {
    return {
      identityPublicKey: this.getIdentityPublicKey(),
      signedPreKey: this.getCurrentSignedPreKey(),
      oneTimePreKeys: this.getUnusedOneTimePreKeys().slice(0, 10), // Export top 10
    };
  }
}
