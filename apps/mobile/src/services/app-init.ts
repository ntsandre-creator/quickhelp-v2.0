/**
 * App initialization service
 * Handles setup of all services and modules
 */

import CryptoService from '@quickhelp/crypto';
import DatabaseService from '@quickhelp/database';
import MeshNetworkService from '@quickhelp/mesh';
import { Platform } from 'react-native';

let meshService: MeshNetworkService | null = null;

export async function initializeApp(): Promise<void> {
  try {
    // Initialize crypto
    await CryptoService.initialize();
    console.log('✓ Crypto service initialized');

    // Initialize database
    const encryptionKey = new Uint8Array(32);
    await DatabaseService.initialize(encryptionKey);
    console.log('✓ Database service initialized');

    // Initialize mesh network (only on native platforms)
    if (Platform.OS !== 'web') {
      meshService = new MeshNetworkService();
      await meshService.initialize();
      console.log('✓ Mesh network service initialized');

      // Listen to mesh events
      meshService.on('peer-added', (peer) => {
        console.log('Peer added:', peer.id);
      });

      meshService.on('route-updated', (route) => {
        console.log('Route updated:', route.destination);
      });
    }

    console.log('✓ App initialization complete');
  } catch (error) {
    console.error('App initialization failed:', error);
    throw error;
  }
}

export async function shutdownApp(): Promise<void> {
  try {
    if (meshService) {
      await meshService.shutdown();
      meshService = null;
    }

    await DatabaseService.close();
    console.log('✓ App shutdown complete');
  } catch (error) {
    console.error('App shutdown failed:', error);
  }
}

export function getMeshService(): MeshNetworkService | null {
  return meshService;
}
