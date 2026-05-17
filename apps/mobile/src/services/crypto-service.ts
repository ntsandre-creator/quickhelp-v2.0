import * as libsodium from 'libsodium';

class CryptoService {
  private isInitialized = false;

  async initialize(): Promise<void> {
    try {
      await libsodium.ready;
      this.isInitialized = true;
      console.log('Crypto service initialized');
    } catch (error) {
      console.error('Failed to initialize crypto service:', error);
      throw error;
    }
  }

  /**
   * Generate a new keypair for asymmetric encryption
   */
  generateKeypair(): { publicKey: string; secretKey: string } {
    if (!this.isInitialized) throw new Error('Crypto service not initialized');

    const keypair = libsodium.crypto_box_keypair();
    return {
      publicKey: libsodium.to_hex(keypair.publicKey),
      secretKey: libsodium.to_hex(keypair.privateKey),
    };
  }

  /**
   * Encrypt a message using recipient's public key
   */
  encryptMessage(message: string, recipientPublicKey: string, senderSecretKey: string): string {
    if (!this.isInitialized) throw new Error('Crypto service not initialized');

    const nonce = libsodium.randombytes(libsodium.crypto_box_NONCEBYTES);
    const publicKeyBytes = libsodium.from_hex(recipientPublicKey);
    const secretKeyBytes = libsodium.from_hex(senderSecretKey);

    const ciphertext = libsodium.crypto_box(
      message,
      nonce,
      publicKeyBytes,
      secretKeyBytes
    );

    // Combine nonce + ciphertext
    const combined = new Uint8Array(nonce.length + ciphertext.length);
    combined.set(nonce);
    combined.set(ciphertext, nonce.length);

    return libsodium.to_hex(combined);
  }

  /**
   * Decrypt a message using sender's public key
   */
  decryptMessage(encryptedMessage: string, senderPublicKey: string, recipientSecretKey: string): string {
    if (!this.isInitialized) throw new Error('Crypto service not initialized');

    const combined = libsodium.from_hex(encryptedMessage);
    const nonce = combined.slice(0, libsodium.crypto_box_NONCEBYTES);
    const ciphertext = combined.slice(libsodium.crypto_box_NONCEBYTES);

    const publicKeyBytes = libsodium.from_hex(senderPublicKey);
    const secretKeyBytes = libsodium.from_hex(recipientSecretKey);

    const plaintext = libsodium.crypto_box_open(
      ciphertext,
      nonce,
      publicKeyBytes,
      secretKeyBytes
    );

    return libsodium.to_string(plaintext);
  }

  /**
   * Hash a password using Argon2
   */
  hashPassword(password: string): string {
    if (!this.isInitialized) throw new Error('Crypto service not initialized');

    const hash = libsodium.crypto_pwhash(
      libsodium.crypto_box_SEEDBYTES,
      password,
      libsodium.randombytes(libsodium.crypto_pwhash_SALTBYTES),
      libsodium.crypto_pwhash_OPSLIMIT_INTERACTIVE,
      libsodium.crypto_pwhash_MEMLIMIT_INTERACTIVE,
      libsodium.crypto_pwhash_ALG_DEFAULT
    );

    return libsodium.to_hex(hash);
  }

  /**
   * Verify a password against its hash
   */
  verifyPassword(password: string, hash: string): boolean {
    if (!this.isInitialized) throw new Error('Crypto service not initialized');

    try {
      const hashBytes = libsodium.from_hex(hash);
      const verified = libsodium.crypto_pwhash_str_verify(
        libsodium.to_string(hashBytes),
        password
      );
      return verified;
    } catch (error) {
      return false;
    }
  }

  /**
   * Sign a message using secret key
   */
  signMessage(message: string, secretKey: string): string {
    if (!this.isInitialized) throw new Error('Crypto service not initialized');

    const secretKeyBytes = libsodium.from_hex(secretKey);
    const signature = libsodium.crypto_sign(message, secretKeyBytes);

    return libsodium.to_hex(signature);
  }

  /**
   * Verify a signed message using public key
   */
  verifySignature(signedMessage: string, publicKey: string): { valid: boolean; message: string } {
    if (!this.isInitialized) throw new Error('Crypto service not initialized');

    try {
      const signedMessageBytes = libsodium.from_hex(signedMessage);
      const publicKeyBytes = libsodium.from_hex(publicKey);

      const message = libsodium.crypto_sign_open(signedMessageBytes, publicKeyBytes);
      return {
        valid: true,
        message: libsodium.to_string(message),
      };
    } catch (error) {
      return {
        valid: false,
        message: '',
      };
    }
  }

  /**
   * Generate a random nonce
   */
  generateNonce(): string {
    if (!this.isInitialized) throw new Error('Crypto service not initialized');
    return libsodium.to_hex(libsodium.randombytes(libsodium.crypto_box_NONCEBYTES));
  }

  /**
   * Generate a random secret key
   */
  generateRandomSecret(): string {
    if (!this.isInitialized) throw new Error('Crypto service not initialized');
    return libsodium.to_hex(libsodium.randombytes(32));
  }
}

export const cryptoService = new CryptoService();
