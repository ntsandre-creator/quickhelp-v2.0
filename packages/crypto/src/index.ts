/**
 * Cryptography module using libsodium
 * Handles encryption, key derivation, and secure operations
 */

import sodium from 'libsodium.js';
import * as bip39 from 'bip39';
import * as bip32 from 'bip32';

export class CryptoService {
  private static initialized = false;

  static async initialize(): Promise<void> {
    if (this.initialized) return;
    await sodium.ready;
    this.initialized = true;
  }

  /**
   * Generate a new keypair for encryption
   */
  static generateKeyPair(): { publicKey: string; privateKey: string } {
    const keypair = sodium.crypto_box_keypair();
    return {
      publicKey: sodium.to_hex(keypair.publicKey),
      privateKey: sodium.to_hex(keypair.privateKey),
    };
  }

  /**
   * Generate a new keypair for signing
   */
  static generateSigningKeyPair(): { publicKey: string; privateKey: string } {
    const keypair = sodium.crypto_sign_keypair();
    return {
      publicKey: sodium.to_hex(keypair.publicKey),
      privateKey: sodium.to_hex(keypair.privateKey),
    };
  }

  /**
   * Encrypt data using public key
   */
  static encrypt(message: string, publicKey: string): string {
    const nonce = sodium.randombytes(sodium.crypto_box_NONCEBYTES);
    const encrypted = sodium.crypto_box_easy(
      message,
      nonce,
      sodium.from_hex(publicKey),
      sodium.from_hex(this.getPrivateKey()),
    );
    const combined = sodium.to_hex(nonce) + sodium.to_hex(encrypted);
    return combined;
  }

  /**
   * Decrypt data using private key
   */
  static decrypt(encryptedMessage: string, publicKey: string): string {
    const nonce = sodium.from_hex(encryptedMessage.slice(0, 48));
    const encrypted = sodium.from_hex(encryptedMessage.slice(48));
    const decrypted = sodium.crypto_box_open_easy(
      encrypted,
      nonce,
      sodium.from_hex(publicKey),
      sodium.from_hex(this.getPrivateKey()),
    );
    return sodium.to_string(decrypted);
  }

  /**
   * Sign a message
   */
  static sign(message: string, privateKey: string): string {
    const signed = sodium.crypto_sign(message, sodium.from_hex(privateKey));
    return sodium.to_hex(signed);
  }

  /**
   * Verify a signed message
   */
  static verify(signedMessage: string, publicKey: string): string {
    const verified = sodium.crypto_sign_open(
      sodium.from_hex(signedMessage),
      sodium.from_hex(publicKey),
    );
    return sodium.to_string(verified);
  }

  /**
   * Hash a password using Argon2
   */
  static hashPassword(password: string): string {
    const hash = sodium.crypto_pwhash(
      sodium.crypto_box_SEEDBYTES,
      password,
      sodium.randombytes(sodium.crypto_pwhash_SALTBYTES),
      sodium.crypto_pwhash_OPSLIMIT_MODERATE,
      sodium.crypto_pwhash_MEMLIMIT_MODERATE,
      sodium.crypto_pwhash_ALG_DEFAULT,
    );
    return sodium.to_hex(hash);
  }

  /**
   * Generate random bytes
   */
  static randomBytes(length: number): string {
    return sodium.to_hex(sodium.randombytes(length));
  }

  /**
   * Generate BIP39 mnemonic
   */
  static generateMnemonic(): string {
    return bip39.generateMnemonic(256);
  }

  /**
   * Derive keys from mnemonic
   */
  static deriveKeysFromMnemonic(mnemonic: string): {
    publicKey: string;
    privateKey: string;
  } {
    const seed = bip39.mnemonicToSeedSync(mnemonic);
    const root = bip32.fromSeed(seed);
    const child = root.derivePath("m/44'/0'/0'/0/0");

    if (!child.privateKey) {
      throw new Error('Failed to derive private key');
    }

    return {
      publicKey: child.publicKey.toString('hex'),
      privateKey: child.privateKey.toString('hex'),
    };
  }

  /**
   * Compute hash of data
   */
  static hash(data: string): string {
    const hash = sodium.crypto_generichash(64, data);
    return sodium.to_hex(hash);
  }

  /**
   * Compute HMAC
   */
  static hmac(data: string, key: string): string {
    const hmac = sodium.crypto_auth(
      data,
      sodium.from_hex(key),
    );
    return sodium.to_hex(hmac);
  }

  private static getPrivateKey(): string {
    // This should be retrieved from secure storage
    // For now, returning placeholder
    throw new Error('Private key not loaded');
  }
}

export default CryptoService;
