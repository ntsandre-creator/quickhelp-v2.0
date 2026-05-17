# QuickHelp v2: Integration Guide

## Overview

This guide covers integrating all Phase 2-5 components into the QuickHelp v2 mobile app and backend.

## Package Dependencies

### Mobile App Integration

```typescript
// app/services/integrated-service.ts
import { EnhancedSyncService } from '@quickhelp/crdt';
import { MeshNetworkService, BLEDiscoveryService, MeshRoutingService } from '@quickhelp/mesh';
import { SignalProtocol } from '@quickhelp/signal-crypto';
import { LightningWallet, EscrowService, ReputationSystem } from '@quickhelp/payments';
```

### Backend Integration

```typescript
// apps/backend/src/services/integrated.service.ts
import { EnhancedSyncService } from '@quickhelp/crdt';
import { SignalProtocol } from '@quickhelp/signal-crypto';
import { LightningWallet, EscrowService, ReputationSystem } from '@quickhelp/payments';
```

## Phase 2: CRDT + Sync Integration

### 1. Replace Legacy Sync Service

**Before:**
```typescript
// apps/mobile/src/services/sync-service.ts
class SyncService {
  async syncPendingItems(): Promise<void> {
    // Simple sync without conflict resolution
  }
}
```

**After:**
```typescript
import { EnhancedSyncService } from '@quickhelp/crdt';

class IntegratedSyncService {
  private syncService: EnhancedSyncService;

  constructor() {
    this.syncService = new EnhancedSyncService('mobile-app');
  }

  async initializeSync(): Promise<void> {
    // Create engines for each data type
    this.syncService.getEngine('messages');
    this.syncService.getEngine('tasks');
    this.syncService.getEngine('contacts');

    // Register peers
    this.syncService.registerPeer('backend-server');

    // Start sync
    this.syncService.startSync();
  }

  async syncWithBackend(): Promise<void> {
    for (const dataType of ['messages', 'tasks', 'contacts']) {
      const engine = this.syncService.getEngine(dataType);
      const delta = engine.getDelta();
      
      // Send to backend
      await this.sendDeltaToBackend(dataType, delta);
    }
  }
}
```

### 2. Conflict Resolution

```typescript
// Handle conflicts automatically
this.syncService.on('conflict-detected', ({ dataType, conflicts }) => {
  console.log(`Conflicts in ${dataType}:`, conflicts);
  // CRDT automatically resolves using last-write-wins
});
```

## Phase 3: Mesh Networking Integration

### 1. Initialize Mesh Network

```typescript
import { BLEDiscoveryService, MeshRoutingService } from '@quickhelp/mesh';

class MeshIntegration {
  private bleDiscovery: BLEDiscoveryService;
  private routing: MeshRoutingService;

  async initializeMesh(): Promise<void> {
    // Initialize BLE discovery
    this.bleDiscovery = new BLEDiscoveryService();
    await this.bleDiscovery.startScanning(30000);

    // Initialize routing
    this.routing = new MeshRoutingService();
    this.routing.start();

    // Listen for peer discovery
    this.bleDiscovery.on('peer-discovered', (peer) => {
      this.routing.addPeer(peer.id, {
        latency: 50,
        bandwidth: 1000,
        packetLoss: 0.1,
        reliability: 99,
        hopCount: 1,
      });
    });
  }

  async sendMessageThroughMesh(destination: string, message: Uint8Array): Promise<void> {
    const route = this.routing.findBestRoute(destination);
    if (route) {
      // Send through mesh
      await this.sendToPeer(route.nextHop, message);
    }
  }
}
```

### 2. Failover Handling

```typescript
this.routing.on('routes-optimized', (routes) => {
  // Routes automatically optimized
  console.log('Routes optimized:', routes.length);
});

this.bleDiscovery.on('peer-disconnected', (peer) => {
  this.routing.removePeer(peer.id);
  // Mesh automatically finds alternative routes
});
```

## Phase 4: Signal Protocol Integration

### 1. Initialize Crypto

```typescript
import { SignalProtocol } from '@quickhelp/signal-crypto';

class CryptoIntegration {
  private signal: SignalProtocol;

  async initializeCrypto(): Promise<void> {
    this.signal = new SignalProtocol();
    
    // Get pre-key bundle for sharing
    const bundle = this.signal.getPreKeyBundle();
    await this.publishPreKeyBundle(bundle);
  }

  async establishSessionWithPeer(peerId: string, remoteBundle: PreKeyBundle): Promise<void> {
    this.signal.establishSession(peerId, remoteBundle);
  }
}
```

### 2. Encrypt/Decrypt Messages

```typescript
async sendEncryptedMessage(peerId: string, plaintext: string): Promise<void> {
  const encrypted = this.signal.encryptMessage(peerId, new TextEncoder().encode(plaintext));
  await this.sendToBackend({
    type: 'encrypted-message',
    peerId,
    payload: encrypted,
  });
}

async receiveEncryptedMessage(peerId: string, encrypted: EncryptedMessage): Promise<string> {
  const plaintext = this.signal.decryptMessage(peerId, encrypted);
  return new TextDecoder().decode(plaintext);
}
```

### 3. Key Rotation

```typescript
// Automatic key rotation every 7 days
this.signal.on('keys-rotated', () => {
  console.log('Keys rotated');
  // Publish new pre-key bundle
});
```

## Phase 5: Payments & Marketplace Integration

### 1. Initialize Wallet

```typescript
import { LightningWallet, EscrowService, ReputationSystem } from '@quickhelp/payments';

class PaymentsIntegration {
  private wallet: LightningWallet;
  private escrow: EscrowService;
  private reputation: ReputationSystem;

  async initializePayments(): Promise<void> {
    // Initialize wallet
    this.wallet = new LightningWallet();
    await this.wallet.initializeWallet();

    // Initialize escrow
    this.escrow = new EscrowService();

    // Initialize reputation
    this.reputation = new ReputationSystem();
  }
}
```

### 2. Create Task with Escrow

```typescript
async createTaskWithEscrow(
  taskData: TaskData,
  budget: number
): Promise<void> {
  // Create task
  const task = await this.createTask(taskData);

  // Create escrow
  const escrow = this.escrow.createEscrow(
    task.id,
    this.currentUserId,
    task.assignedTo,
    budget
  );

  // Lock funds
  await this.escrow.lockFunds(escrow.escrowId);
}
```

### 3. Complete Task with Payment

```typescript
async completeTask(taskId: string): Promise<void> {
  // Mark task as completed
  await this.updateTask(taskId, { status: 'completed' });

  // Mark escrow condition as met
  this.escrow.markConditionMet(escrow.escrowId, 'completion');

  // Buyer approves
  this.escrow.markConditionMet(escrow.escrowId, 'approval');

  // Funds automatically released to seller
}
```

### 4. Handle Disputes

```typescript
async initiateDispute(taskId: string, reason: string): Promise<void> {
  const escrow = this.escrow.getEscrow(taskId);
  this.escrow.initiateDispute(escrow.escrowId, this.currentUserId, reason);
}

async resolveDispute(taskId: string, resolution: 'release' | 'refund'): Promise<void> {
  const escrow = this.escrow.getEscrow(taskId);
  this.escrow.resolveDispute(
    escrow.escrowId,
    resolution === 'release' ? 'release-to-seller' : 'refund-to-buyer'
  );
}
```

### 5. Reputation Management

```typescript
async submitRating(
  taskId: string,
  to: string,
  score: number,
  comment: string
): Promise<void> {
  this.reputation.submitRating(
    this.currentUserId,
    to,
    taskId,
    score,
    comment,
    [
      { name: 'communication', score: score },
      { name: 'quality', score: score },
      { name: 'timeliness', score: score },
      { name: 'professionalism', score: score },
    ]
  );

  // Record completed task
  this.reputation.recordCompletedTask(to);
}
```

## Backend Integration

### 1. Sync Endpoint

```typescript
// apps/backend/src/controllers/sync.controller.ts
@Post('sync')
@UseGuards(JwtGuard)
async syncData(@Body() delta: SyncDelta, @CurrentUser() user: User) {
  const syncService = this.getSyncService(user.id);
  await syncService.receiveDelta(user.id, 'messages', delta);
  return { status: 'synced' };
}
```

### 2. Crypto Verification

```typescript
// apps/backend/src/services/crypto.service.ts
async verifyMessage(message: EncryptedMessage, sender: User): Promise<string> {
  const signal = this.getSignalProtocol(sender.id);
  return signal.decryptMessage(sender.id, message);
}
```

### 3. Payment Processing

```typescript
// apps/backend/src/services/payment.service.ts
async processPayment(escrowId: string, resolution: string): Promise<void> {
  const escrow = this.escrow.getEscrow(escrowId);
  
  if (resolution === 'release') {
    await this.escrow.releaseFunds(escrowId);
  } else {
    await this.escrow.refundFunds(escrowId);
  }
}
```

## Testing Integration

### Unit Tests

```typescript
// packages/crdt/src/__tests__/crdt-sync-engine.test.ts
import { CRDTSyncEngine } from '../crdt-sync-engine';

describe('CRDTSyncEngine', () => {
  it('should sync data without conflicts', () => {
    const engine1 = new CRDTSyncEngine('peer1');
    const engine2 = new CRDTSyncEngine('peer2');

    const text1 = engine1.createText('shared');
    text1.insert(0, 'hello');

    const state = engine1.getState();
    engine2.applyUpdate(state, engine1.getCausalityInfo().vectorClock);

    expect(engine2.createText('shared').toString()).toBe('hello');
  });
});
```

### Integration Tests

```typescript
// apps/mobile/src/__tests__/integration.test.ts
import { IntegratedSyncService } from '../services/integrated-service';
import { MeshIntegration } from '../services/mesh-integration';
import { CryptoIntegration } from '../services/crypto-integration';

describe('Full Integration', () => {
  it('should sync, route, and encrypt data', async () => {
    const sync = new IntegratedSyncService();
    const mesh = new MeshIntegration();
    const crypto = new CryptoIntegration();

    await sync.initializeSync();
    await mesh.initializeMesh();
    await crypto.initializeCrypto();

    // Test full flow
    const message = 'Hello, World!';
    const encrypted = crypto.signal.encryptMessage('peer1', new TextEncoder().encode(message));
    await mesh.sendMessageThroughMesh('peer1', encrypted.ciphertext);
  });
});
```

## Deployment Checklist

- [ ] All packages built successfully (`pnpm build`)
- [ ] TypeScript compilation passes (`pnpm type-check`)
- [ ] Unit tests pass (`pnpm test`)
- [ ] Integration tests pass
- [ ] Mobile app runs on iOS/Android
- [ ] Backend API endpoints working
- [ ] Mesh networking tested with multiple devices
- [ ] Signal protocol verified with peer
- [ ] Payments processed through escrow
- [ ] Reputation system tracking correctly
- [ ] Documentation updated
- [ ] Performance benchmarks acceptable

## Troubleshooting

### CRDT Sync Issues

**Problem:** Conflicts not resolving
**Solution:** Ensure vector clocks are properly synchronized. Check `getCausalityInfo()` for clock state.

### Mesh Network Issues

**Problem:** Peers not discovered
**Solution:** Ensure BLE is enabled and permissions granted. Check `isCurrentlyScanning()` status.

### Signal Protocol Issues

**Problem:** Decryption fails
**Solution:** Verify pre-key bundles are exchanged. Check session state with `getSession()`.

### Payment Issues

**Problem:** Escrow not releasing
**Solution:** Verify all release conditions are met. Check with `getEscrow()` and condition states.

## Performance Optimization

### CRDT Sync
- Batch updates for better throughput
- Use Merkle trees for delta detection
- Limit history size to prevent memory bloat

### Mesh Routing
- Cache routes for 1 second
- Update metrics periodically (5s)
- Clean up expired ephemeral keys

### Signal Protocol
- Rotate keys every 7 days
- Pre-generate one-time keys
- Cache message keys for 1 hour

### Payments
- Process payments asynchronously
- Batch reputation updates
- Archive old transactions

## Next Steps

1. **Integrate into mobile app** - Add services to app state management
2. **Backend API endpoints** - Create REST endpoints for sync, crypto, payments
3. **Database schema** - Add tables for escrow, reputation, transactions
4. **Mobile UI** - Create screens for payments, reputation, mesh status
5. **Testing** - Run comprehensive integration tests
6. **Deployment** - Deploy to TestFlight/Play Store
