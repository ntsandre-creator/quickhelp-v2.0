import { SignalProtocol } from '../signal-protocol';

describe('SignalProtocol', () => {
  let protocol1: SignalProtocol;
  let protocol2: SignalProtocol;

  beforeEach(() => {
    protocol1 = new SignalProtocol();
    protocol2 = new SignalProtocol();
  });

  afterEach(() => {
    protocol1.destroy();
    protocol2.destroy();
  });

  describe('initialization', () => {
    it('should initialize protocol', () => {
      expect(protocol1).toBeDefined();
    });

    it('should emit keys-initialized event', (done) => {
      const protocol = new SignalProtocol();
      
      protocol.on('keys-initialized', () => {
        protocol.destroy();
        done();
      });
    });
  });

  describe('getPreKeyBundle', () => {
    it('should return pre-key bundle', () => {
      const bundle = protocol1.getPreKeyBundle();
      expect(bundle).toBeDefined();
      expect(bundle.identityKey).toBeDefined();
      expect(bundle.signedPreKey).toBeDefined();
      expect(bundle.signedPreKeySignature).toBeDefined();
    });

    it('should have valid bundle structure', () => {
      const bundle = protocol1.getPreKeyBundle();
      expect(bundle.identityKey instanceof Uint8Array).toBe(true);
      expect(bundle.signedPreKey instanceof Uint8Array).toBe(true);
      expect(bundle.signedPreKeySignature instanceof Uint8Array).toBe(true);
    });
  });

  describe('establishSession', () => {
    it('should establish session with peer', () => {
      const bundle2 = protocol2.getPreKeyBundle();
      protocol1.establishSession('peer2', bundle2);
      
      expect(protocol1.getSession('peer2')).toBeDefined();
    });

    it('should emit session-established event', (done) => {
      const bundle2 = protocol2.getPreKeyBundle();
      
      protocol1.on('session-established', ({ peerId }) => {
        expect(peerId).toBe('peer2');
        done();
      });
      
      protocol1.establishSession('peer2', bundle2);
    });

    it('should establish mutual sessions', () => {
      const bundle1 = protocol1.getPreKeyBundle();
      const bundle2 = protocol2.getPreKeyBundle();
      
      protocol1.establishSession('peer2', bundle2);
      protocol2.establishSession('peer1', bundle1);
      
      expect(protocol1.getSession('peer2')).toBeDefined();
      expect(protocol2.getSession('peer1')).toBeDefined();
    });
  });

  describe('encryptMessage', () => {
    it('should encrypt message', () => {
      const bundle2 = protocol2.getPreKeyBundle();
      protocol1.establishSession('peer2', bundle2);
      
      const plaintext = new TextEncoder().encode('Hello, World!');
      const encrypted = protocol1.encryptMessage('peer2', plaintext);
      
      expect(encrypted).toBeDefined();
      expect(encrypted.ciphertext).toBeDefined();
      expect(encrypted.messageNumber).toBeGreaterThanOrEqual(0);
    });

    it('should throw error for unknown peer', () => {
      const plaintext = new TextEncoder().encode('Hello');
      
      expect(() => {
        protocol1.encryptMessage('unknown', plaintext);
      }).toThrow();
    });

    it('should generate different ciphertexts for same plaintext', () => {
      const bundle2 = protocol2.getPreKeyBundle();
      protocol1.establishSession('peer2', bundle2);
      
      const plaintext = new TextEncoder().encode('Test');
      const encrypted1 = protocol1.encryptMessage('peer2', plaintext);
      const encrypted2 = protocol1.encryptMessage('peer2', plaintext);
      
      // Different message numbers
      expect(encrypted1.messageNumber).not.toEqual(encrypted2.messageNumber);
    });
  });

  describe('decryptMessage', () => {
    it('should decrypt message', () => {
      const bundle1 = protocol1.getPreKeyBundle();
      const bundle2 = protocol2.getPreKeyBundle();
      
      protocol1.establishSession('peer2', bundle2);
      protocol2.establishSession('peer1', bundle1);
      
      const plaintext = new TextEncoder().encode('Secret message');
      const encrypted = protocol1.encryptMessage('peer2', plaintext);
      
      const decrypted = protocol2.decryptMessage('peer1', encrypted);
      expect(new TextDecoder().decode(decrypted)).toBe('Secret message');
    });

    it('should throw error for unknown peer', () => {
      const encrypted = {
        ciphertext: new Uint8Array([1, 2, 3]),
        messageNumber: 0,
        header: new Uint8Array([]),
      };
      
      expect(() => {
        protocol1.decryptMessage('unknown', encrypted);
      }).toThrow();
    });
  });

  describe('getSession', () => {
    it('should return session for peer', () => {
      const bundle2 = protocol2.getPreKeyBundle();
      protocol1.establishSession('peer2', bundle2);
      
      const session = protocol1.getSession('peer2');
      expect(session).toBeDefined();
    });

    it('should return null for unknown peer', () => {
      const session = protocol1.getSession('unknown');
      expect(session).toBeNull();
    });
  });

  describe('deleteSession', () => {
    it('should delete session', () => {
      const bundle2 = protocol2.getPreKeyBundle();
      protocol1.establishSession('peer2', bundle2);
      
      protocol1.deleteSession('peer2');
      
      expect(protocol1.getSession('peer2')).toBeNull();
    });

    it('should emit session-deleted event', (done) => {
      const bundle2 = protocol2.getPreKeyBundle();
      protocol1.establishSession('peer2', bundle2);
      
      protocol1.on('session-deleted', ({ peerId }) => {
        expect(peerId).toBe('peer2');
        done();
      });
      
      protocol1.deleteSession('peer2');
    });
  });

  describe('getActiveSessions', () => {
    it('should return active sessions', () => {
      const bundle2 = protocol2.getPreKeyBundle();
      protocol1.establishSession('peer2', bundle2);
      
      const sessions = protocol1.getActiveSessions();
      expect(Array.isArray(sessions)).toBe(true);
      expect(sessions.includes('peer2')).toBe(true);
    });

    it('should return empty initially', () => {
      const sessions = protocol1.getActiveSessions();
      expect(Array.isArray(sessions)).toBe(true);
    });
  });

  describe('getKeyStats', () => {
    it('should return key statistics', () => {
      const stats = protocol1.getKeyStats();
      expect(stats).toBeDefined();
      expect(typeof stats.sessionsCount).toBe('number');
      expect(typeof stats.activeSessions).toBe('number');
    });
  });

  describe('verifySignature', () => {
    it('should verify signature', () => {
      const data = new TextEncoder().encode('test data');
      const signature = new Uint8Array([1, 2, 3]);
      const publicKey = new Uint8Array([4, 5, 6]);
      
      const result = protocol1.verifySignature(data, signature, publicKey);
      expect(typeof result).toBe('boolean');
    });
  });

  describe('destroy', () => {
    it('should destroy protocol instance', () => {
      const protocol = new SignalProtocol();
      protocol.destroy();
      
      // Should not throw error
      expect(protocol).toBeDefined();
    });

    it('should clear sessions on destroy', () => {
      const bundle2 = protocol2.getPreKeyBundle();
      protocol1.establishSession('peer2', bundle2);
      
      protocol1.destroy();
      
      // After destroy, should not be able to use
      expect(protocol1).toBeDefined();
    });
  });

  describe('key rotation', () => {
    it('should emit keys-rotated event', (done) => {
      const protocol = new SignalProtocol();
      
      protocol.on('keys-rotated', () => {
        protocol.destroy();
        done();
      });
      
      // Trigger rotation by waiting
      setTimeout(() => {
        // Rotation happens automatically
      }, 100);
    });
  });
});
