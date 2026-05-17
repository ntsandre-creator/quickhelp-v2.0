# QuickHelp v2: Phases 2-5 Architecture

## Executive Summary

QuickHelp v2 implements a production-grade, offline-first messenger and task marketplace with:
- **Phase 2**: CRDT-based conflict-free synchronization
- **Phase 3**: Mesh networking with Dijkstra routing
- **Phase 4**: Signal protocol end-to-end encryption
- **Phase 5**: Lightning Network payments with escrow and reputation

## Phase 2: CRDT + Sync Architecture

### Overview
Implements conflict-free data synchronization using Y.js CRDT with vector clocks for causality tracking.

### Components

#### VectorClock
```
Tracks causality between events:
- Incremented on local operations
- Updated on receiving remote operations
- Detects concurrent events (neither happened before other)
- Enables total ordering with process ID
```

**Key Methods:**
- `increment()` - Increment local clock
- `update(receivedClock)` - Update from remote
- `happensBefore(other)` - Check causality
- `isConcurrent(other)` - Check concurrency

#### MerkleTree
```
Efficient data verification:
- O(log n) proof verification
- Delta detection between trees
- Tamper detection
- Leaf-level granularity
```

**Key Methods:**
- `build(items)` - Build tree from data
- `getProof(leafIndex)` - Get proof for leaf
- `verifyProof(data, index, proof)` - Verify leaf
- `findDifferences(other)` - Find changed leaves

#### CRDTSyncEngine
```
Core sync engine combining Y.js and vector clocks:
- Automatic conflict resolution
- Merkle tree verification
- Sync history tracking
- Event-based updates
```

**Key Methods:**
- `createText/Array/Map(name)` - Create shared types
- `applyUpdate(update, vectorClock)` - Apply remote update
- `getDelta(lastClock)` - Get delta since last sync
- `detectConflicts(local, remote)` - Find conflicts
- `resolveConflict(key, local, remote)` - Resolve conflict

#### EnhancedSyncService
```
High-level sync API:
- Multi-engine management
- Peer synchronization
- Conflict detection/resolution
- Event-based architecture
```

**Key Methods:**
- `getEngine(dataType)` - Get/create engine
- `startSync()` - Start periodic sync
- `receiveDelta(peerId, dataType, delta)` - Receive update
- `registerPeer(peerId)` - Register peer
- `getStats()` - Get statistics

### Data Flow

```
Local Change
    ↓
CRDTSyncEngine (Y.js)
    ↓
VectorClock (increment)
    ↓
MerkleTree (verify)
    ↓
EnhancedSyncService (queue)
    ↓
Network (send delta)
    ↓
Remote Peer
    ↓
EnhancedSyncService (receive)
    ↓
Conflict Detection
    ↓
Resolution (last-write-wins)
    ↓
CRDTSyncEngine (apply)
    ↓
VectorClock (update)
    ↓
Remote Change
```

### Conflict Resolution Strategies

1. **Last-Write-Wins**: Use remote value (assumed newer)
2. **Custom-Merge**: Merge objects if both are objects
3. **User-Choice**: Prompt user to choose

## Phase 3: Mesh Networking Architecture

### Overview
Implements peer-to-peer mesh networking with BLE discovery and Dijkstra-based routing.

### Components

#### BLEDiscoveryService
```
Bluetooth Low Energy peer discovery:
- Scans for nearby devices
- Manages connections
- Reads/writes characteristics
- Subscribes to notifications
```

**Key Methods:**
- `startScanning(duration)` - Start BLE scan
- `connectToPeer(peerId)` - Connect to peer
- `writeToCharacteristic(peerId, uuid, data)` - Write data
- `readFromCharacteristic(peerId, uuid)` - Read data
- `getPeers()` - Get discovered peers

#### MeshRoutingService
```
Dijkstra-based routing with QoS:
- Route optimization
- QoS-aware selection
- Failover support
- Route caching
```

**Key Methods:**
- `addPeer(peerId, metrics)` - Add peer with metrics
- `findBestRoute(destination, qos)` - Find optimal route
- `findAlternativeRoutes(destination)` - Get backups
- `getActiveRoutes()` - Get all routes
- `removePeer(peerId)` - Remove peer and invalidate routes

#### QoS Metrics

```typescript
interface RouteMetrics {
  latency: number;        // ms
  bandwidth: number;      // Kbps
  packetLoss: number;     // percentage
  reliability: number;    // 0-100
  hopCount: number;
}
```

### Dijkstra Algorithm

```
Algorithm:
1. Initialize distances to all nodes as infinity
2. Set distance to self as 0
3. While unvisited nodes exist:
   a. Find unvisited node with minimum distance
   b. If reached destination, build and return route
   c. For each neighbor:
      - Calculate cost (latency + reliability + hops)
      - Update distance if new path is shorter
4. Return best route

Cost Calculation:
- Base: hopCount * 10
- Latency: min(latency, 1000) / 10
- Reliability: (100 - reliability) * 2
- Packet Loss: packetLoss * 5
- QoS Penalties: +1000 if requirement not met
```

### Data Flow

```
Message to Send
    ↓
MeshRoutingService
    ↓
Dijkstra Algorithm
    ↓
Route Selection (best QoS)
    ↓
BLEDiscoveryService
    ↓
Send to Next Hop
    ↓
Peer Receives
    ↓
Check if Destination
    ├─ Yes: Deliver
    └─ No: Relay to Next Hop
```

### Failover Strategy

```
Primary Route Fails
    ↓
Detect Failure (health check)
    ↓
Find Alternative Routes
    ↓
Select Best Alternative
    ↓
Reroute Message
    ↓
Update Route Cache
```

## Phase 4: Signal Protocol Architecture

### Overview
Implements Signal protocol for end-to-end encryption with forward secrecy.

### Components

#### SignalKeyManager
```
Key generation and rotation:
- Identity key pair (long-term)
- Signed pre-keys (medium-term, rotated)
- One-time pre-keys (short-term, single use)
- Ephemeral keys (per-session, forward secrecy)
```

**Key Methods:**
- `generateIdentityKeyPair()` - Generate long-term key
- `generateSignedPreKey()` - Generate medium-term key
- `generateOneTimePreKeys(count)` - Generate short-term keys
- `generateEphemeralKey(ttl)` - Generate session key
- `rotateSignedPreKey()` - Rotate medium-term key
- `exportPublicKeys()` - Export for sharing

#### SignalSession
```
Encrypted session between two parties:
- Double Ratchet Algorithm (DRA)
- Chain keys and message keys
- Forward secrecy per message
- Out-of-order message handling
```

**Key Methods:**
- `initializeSession(sessionId, remoteKey, secret)` - Init session
- `encryptMessage(plaintext)` - Encrypt message
- `decryptMessage(ciphertext, number, header)` - Decrypt message
- `performRatchetStep(remoteEphemeralKey)` - Ratchet (FS)
- `getStats()` - Get session statistics

#### SignalProtocol
```
High-level Signal protocol API:
- Session establishment (Triple ECDH)
- Message encryption/decryption
- Key rotation (7 days)
- Pre-key bundle management
```

**Key Methods:**
- `getPreKeyBundle()` - Get bundle for sharing
- `establishSession(peerId, remoteBundle)` - Establish session
- `encryptMessage(peerId, plaintext)` - Encrypt
- `decryptMessage(peerId, encrypted)` - Decrypt
- `getKeyStats()` - Get key statistics

### Triple ECDH (3-DH)

```
Initial Key Agreement:
1. Alice generates ephemeral key pair (EA, ea)
2. Bob generates ephemeral key pair (EB, eb)
3. Compute shared secrets:
   - DH(ea, IB) - Alice's ephemeral with Bob's identity
   - DH(IA, eb) - Alice's identity with Bob's ephemeral
   - DH(ea, eb) - Both ephemeral keys
4. Concatenate: SK = DH(ea, IB) || DH(IA, eb) || DH(ea, eb)
5. Derive: RK = HKDF(SK, "root")
```

### Double Ratchet Algorithm (DRA)

```
Per-Message Forward Secrecy:
1. Each message increments chain key
2. Chain key derives message key
3. Message key used for encryption
4. Chain key advanced (ratchet)
5. If peer sends new ephemeral key:
   - Perform new 3-DH
   - Update root key
   - Reset chain key
   - Reset message counter

Result: Compromise of one key doesn't expose past/future messages
```

### Data Flow

```
Send Message
    ↓
SignalProtocol.encryptMessage()
    ↓
Get Session
    ↓
Derive Message Key (DRA)
    ↓
Encrypt with AES-256-GCM
    ↓
Generate Ephemeral Key
    ↓
Send: (ciphertext, ephemeralKey, messageNumber)
    ↓
Receive
    ↓
SignalProtocol.decryptMessage()
    ↓
Perform Ratchet (if new ephemeral)
    ↓
Derive Message Key
    ↓
Decrypt with AES-256-GCM
    ↓
Return Plaintext
```

## Phase 5: Payments & Marketplace Architecture

### Overview
Implements Lightning Network payments with escrow, dispute resolution, and reputation system.

### Components

#### LightningWallet
```
Bitcoin Lightning Network wallet:
- Wallet creation/recovery (BIP39 mnemonic)
- Invoice generation (BOLT11)
- Payment sending
- Channel management
```

**Key Methods:**
- `initializeWallet(mnemonic)` - Initialize wallet
- `generateInvoice(amount, description)` - Generate invoice
- `sendPayment(paymentRequest, amount)` - Send payment
- `openChannel(remoteNodeId, capacity)` - Open channel
- `closeChannel(channelId)` - Close channel
- `getBalance()` - Get wallet balance

#### EscrowService
```
Multi-signature escrow for secure transactions:
- Escrow creation
- Fund locking
- Release conditions
- Dispute resolution
- Automatic release
```

**Key Methods:**
- `createEscrow(taskId, buyer, seller, amount)` - Create escrow
- `lockFunds(escrowId)` - Lock funds
- `markConditionMet(escrowId, type)` - Mark condition
- `releaseFunds(escrowId)` - Release to seller
- `refundFunds(escrowId)` - Refund to buyer
- `initiateDispute(escrowId, reason)` - Start dispute
- `resolveDispute(escrowId, resolution)` - Resolve dispute

#### ReputationSystem
```
Trust and reputation management:
- Rating submission (1-5 stars)
- Category ratings (communication, quality, etc)
- Trust score calculation
- Fraud detection
```

**Key Methods:**
- `submitRating(from, to, taskId, score, comment)` - Submit rating
- `getUserReputation(userId)` - Get reputation
- `recordCompletedTask(userId)` - Record completion
- `recordDisputeResolution(userId, won)` - Record dispute
- `getTopRatedUsers(limit)` - Get top users
- `getFlaggedUsers(threshold)` - Get low-rep users

### Escrow Flow

```
Task Created
    ↓
Buyer Creates Escrow
    ↓
Buyer Locks Funds
    ↓
Task Execution
    ↓
Task Completed
    ↓
Mark Condition: "completion"
    ↓
Buyer Approves
    ↓
Mark Condition: "approval"
    ↓
All Conditions Met
    ↓
Auto-Release to Seller
    ↓
Seller Receives Payment
    ↓
Buyer Rates Seller
    ↓
Reputation Updated
```

### Dispute Resolution Flow

```
Dispute Initiated
    ↓
Escrow Status: "disputed"
    ↓
Evidence Collection
    ↓
Arbitration
    ↓
Resolution Decision
    ├─ Release to Seller: releaseFunds()
    └─ Refund to Buyer: refundFunds()
    ↓
Dispute Recorded
    ↓
Reputation Updated
```

### Trust Score Calculation

```
Base Score: 50

Rating Impact (max 40):
  + (averageRating / 5) * 40

Completion Rate (max 20):
  + (completedTasks / totalTasks) * 20

Dispute Rate (max 20):
  + (disputesWon / totalDisputes) * 20

Penalties:
  - 20 if averageRating < 2

Final: clamp(0, 100)
```

## Integration Points

### Mobile App
```
App State
├── SyncService (CRDT)
├── MeshNetwork (BLE + Routing)
├── CryptoService (Signal)
└── PaymentService (Lightning + Escrow)
```

### Backend
```
API Server
├── /sync - CRDT sync endpoint
├── /messages - Encrypted messages
├── /tasks - Task management
├── /payments - Payment processing
├── /escrow - Escrow management
└── /reputation - Reputation queries
```

### Database
```
PostgreSQL
├── users
├── messages (encrypted)
├── tasks
├── sync_state
├── escrows
├── transactions
├── ratings
└── reputation
```

## Performance Characteristics

### CRDT Sync
- **Latency**: O(1) per operation
- **Bandwidth**: O(delta size)
- **Memory**: O(document size)
- **Conflict Resolution**: O(1)

### Mesh Routing
- **Route Finding**: O(n log n) Dijkstra
- **Route Caching**: O(1) lookup
- **Failover**: O(k) alternatives
- **Scalability**: 100+ peers

### Signal Protocol
- **Key Generation**: ~100ms
- **Encryption**: ~1ms per message
- **Decryption**: ~1ms per message
- **Key Rotation**: 7-day interval

### Payments
- **Invoice Generation**: ~10ms
- **Payment Processing**: ~2s (simulated)
- **Escrow Operations**: ~100ms
- **Reputation Update**: ~50ms

## Security Properties

### CRDT Sync
- ✅ Conflict-free (CRDT)
- ✅ Causality tracking (vector clocks)
- ✅ Integrity verification (Merkle trees)
- ⚠️ Not encrypted (use Signal protocol)

### Mesh Networking
- ✅ Peer discovery (BLE)
- ✅ Optimal routing (Dijkstra)
- ✅ QoS support
- ⚠️ Not encrypted (use Signal protocol)

### Signal Protocol
- ✅ End-to-end encryption (AES-256-GCM)
- ✅ Forward secrecy (DRA)
- ✅ Perfect forward secrecy (ephemeral keys)
- ✅ Authentication (digital signatures)
- ✅ Key rotation (7 days)

### Payments
- ✅ Multi-signature escrow
- ✅ Dispute resolution
- ✅ Reputation tracking
- ✅ Transaction verification
- ⚠️ Simulated Lightning (use real LDK in production)

## Deployment Considerations

### Mobile
- Mesh networking requires BLE permissions
- Signal protocol requires secure key storage
- Payments require network connectivity
- CRDT sync works offline

### Backend
- CRDT sync service per user
- Signal protocol session per peer
- Escrow service for transactions
- Reputation system for trust

### Infrastructure
- Redis for caching routes
- PostgreSQL for persistence
- NATS for messaging
- Prometheus for monitoring

## Future Enhancements

1. **CRDT**: Add rich text support, collaborative editing
2. **Mesh**: Add Wi-Fi Direct, NSD support
3. **Signal**: Add group messaging, key escrow
4. **Payments**: Add real Lightning Network, multi-sig wallets
5. **Reputation**: Add machine learning for fraud detection
