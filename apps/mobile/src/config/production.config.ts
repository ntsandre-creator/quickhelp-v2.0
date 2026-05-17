/**
 * Production Configuration for QuickHelp Mobile App
 * 
 * This file contains all production settings and optimizations
 */

export const PRODUCTION_CONFIG = {
  // App Settings
  app: {
    name: 'QuickHelp',
    version: '1.0.0',
    environment: 'production',
    logLevel: 'INFO', // DEBUG, INFO, WARN, ERROR
  },

  // Sync Configuration
  sync: {
    enabled: true,
    interval: 5000, // 5 seconds
    batchSize: 10,
    maxRetries: 3,
    retryDelay: 1000, // 1 second
    autoSync: true,
  },

  // Mesh Networking Configuration
  mesh: {
    enabled: true,
    ble: {
      enabled: true,
      scanInterval: 5000, // 5 seconds
      scanDuration: 10000, // 10 seconds
      advertisingInterval: 100, // 100ms
    },
    wifiDirect: {
      enabled: true,
      broadcastInterval: 5000, // 5 seconds
      discoveryTimeout: 30000, // 30 seconds
    },
    maxPeers: 100,
    peerTimeout: 60000, // 1 minute
  },

  // Encryption Configuration
  encryption: {
    enabled: true,
    algorithm: 'AES-256-GCM',
    keyRotationInterval: 86400000, // 24 hours
    forwardSecrecy: true,
  },

  // Storage Configuration
  storage: {
    maxMessages: 10000,
    maxTasks: 5000,
    maxPayments: 5000,
    cleanupInterval: 86400000, // 24 hours
    retentionDays: {
      messages: 30,
      tasks: 30,
      payments: 90,
      logs: 7,
    },
  },

  // Performance Configuration
  performance: {
    enableMonitoring: true,
    enableProfiling: false,
    cachePeers: true,
    peerCacheTTL: 300000, // 5 minutes
    deltaSync: true,
    compression: true,
  },

  // Battery Configuration
  battery: {
    optimizationEnabled: true,
    lowPowerMode: false,
    reducedSyncInterval: 30000, // 30 seconds in low power
    reducedMeshInterval: 60000, // 1 minute in low power
  },

  // Network Configuration
  network: {
    bandwidthLimit: 1000000, // 1 MB/s
    compressionThreshold: 1024, // 1 KB
    maxPacketSize: 65536, // 64 KB
    timeoutMs: 30000, // 30 seconds
  },

  // Monitoring Configuration
  monitoring: {
    enabled: true,
    logLevel: 'INFO',
    analyticsEnabled: true,
    performanceMonitoring: true,
    crashReporting: true,
    maxLogs: 10000,
    logRetention: 604800000, // 7 days
  },

  // Security Configuration
  security: {
    enableSSL: true,
    certificatePinning: false,
    validateSignatures: true,
    encryptLocalData: true,
    biometricAuth: true,
  },

  // Feature Flags
  features: {
    meshNetworking: true,
    offlineMode: true,
    localCurrency: true,
    e2eEncryption: true,
    reputationSystem: true,
    escrowService: true,
  },

  // Thresholds
  thresholds: {
    sync: { warning: 1000, critical: 5000 },
    mesh: { warning: 500, critical: 2000 },
    encryption: { warning: 100, critical: 500 },
    storage: { warning: 200, critical: 1000 },
    uiRender: { warning: 16, critical: 100 },
  },

  // Limits
  limits: {
    maxMessageLength: 10000,
    maxTaskDescription: 5000,
    maxPaymentDescription: 1000,
    maxPeersPerSync: 50,
    maxBatchSize: 100,
  },

  // Timeouts (in milliseconds)
  timeouts: {
    meshConnection: 10000,
    syncOperation: 30000,
    encryption: 5000,
    storage: 5000,
    networkRequest: 30000,
  },

  // Retry Configuration
  retry: {
    maxAttempts: 3,
    initialDelay: 1000,
    maxDelay: 30000,
    backoffMultiplier: 2,
  },

  // Cache Configuration
  cache: {
    enabled: true,
    ttl: 300000, // 5 minutes
    maxSize: 100,
    strategy: 'LRU', // LRU, LFU, FIFO
  },
};

/**
 * Get configuration value with fallback
 */
export function getConfig(path: string, defaultValue?: any): any {
  const keys = path.split('.');
  let value: any = PRODUCTION_CONFIG;

  for (const key of keys) {
    if (value && typeof value === 'object' && key in value) {
      value = value[key];
    } else {
      return defaultValue;
    }
  }

  return value;
}

/**
 * Update configuration value
 */
export function setConfig(path: string, value: any): void {
  const keys = path.split('.');
  const lastKey = keys.pop();

  if (!lastKey) return;

  let target: any = PRODUCTION_CONFIG;

  for (const key of keys) {
    if (!(key in target)) {
      target[key] = {};
    }
    target = target[key];
  }

  target[lastKey] = value;
}

/**
 * Get all configuration
 */
export function getAllConfig(): typeof PRODUCTION_CONFIG {
  return PRODUCTION_CONFIG;
}

/**
 * Export configuration for debugging
 */
export function exportConfig(): string {
  return JSON.stringify(PRODUCTION_CONFIG, null, 2);
}

/**
 * Validate configuration
 */
export function validateConfig(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Validate sync interval
  if (PRODUCTION_CONFIG.sync.interval < 1000) {
    errors.push('Sync interval must be at least 1000ms');
  }

  // Validate batch size
  if (PRODUCTION_CONFIG.sync.batchSize < 1 || PRODUCTION_CONFIG.sync.batchSize > 100) {
    errors.push('Batch size must be between 1 and 100');
  }

  // Validate max peers
  if (PRODUCTION_CONFIG.mesh.maxPeers < 1 || PRODUCTION_CONFIG.mesh.maxPeers > 1000) {
    errors.push('Max peers must be between 1 and 1000');
  }

  // Validate retention days
  if (PRODUCTION_CONFIG.storage.retentionDays.messages < 1) {
    errors.push('Message retention must be at least 1 day');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
