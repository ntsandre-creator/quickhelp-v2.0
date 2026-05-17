# QuickHelp v2: Production-Grade Architecture

**Offline-first messenger + task marketplace with mesh networking**

## Architecture

### Monorepo Structure

```
quickhelp-v2/
├── apps/
│   ├── mobile/           # React Native Bare app
│   └── backend/          # NestJS API server
├── packages/
│   ├── crypto/           # libsodium + libsignal wrappers
│   ├── database/         # Realm + SQLCipher + CRDT
│   ├── mesh/             # BLE + Wi-Fi Direct networking
│   ├── protocol/         # Message protocol definitions
│   ├── ui/               # Shared UI components
│   └── common/           # Utilities and types
├── turbo.json
├── pnpm-workspace.yaml
└── tsconfig.json
```

### Tech Stack

**Mobile (React Native Bare)**
- React Native 0.81+
- TypeScript 5.4+
- Zustand (state management)
- React Query (server state)
- Reanimated 3 (animations)
- FlashList (lists)

**Database**
- Realm + SQLCipher (local encrypted DB)
- Yjs (CRDT for sync)
- RocksDB (alternative for performance)

**Cryptography**
- libsodium (encryption)
- libsignal (Signal protocol)
- BIP39/BIP32 (key derivation)

**Mesh Networking**
- BLE PLX (Bluetooth LE)
- Wi-Fi Direct (native Android)
- Custom lightweight routing

**Backend (NestJS)**
- NestJS 10+
- PostgreSQL
- Redis
- NATS (messaging)
- Sentry (error tracking)

## Development Roadmap

### ЭТАП 1: Stable Foundation (MVP)
- [ ] Auth (SMS + device binding)
- [ ] Secure storage (Keychain + Realm)
- [ ] Local DB setup
- [ ] Messaging (basic)
- [ ] Audio codec (Opus)
- [ ] Task marketplace

### ЭТАП 2: Offline First
- [ ] CRDT implementation
- [ ] Sync protocol
- [ ] Message queue
- [ ] Replication

### ЭТАП 3: Mesh Experimental
- [ ] BLE discovery
- [ ] Wi-Fi Direct
- [ ] Routing (simplified BATMAN)

### ЭТАП 4: Cryptographic Hardening
- [ ] Signal protocol
- [ ] Rotating keys
- [ ] Secret recovery

### ЭТАП 5: Payments
- [ ] Stripe Connect
- [ ] Escrow system

## Getting Started

```bash
# Install dependencies
pnpm install

# Start development
pnpm dev

# Build
pnpm build

# Test
pnpm test
```

## Security

- ✅ SQLCipher for encrypted local DB
- ✅ Keychain for secure key storage
- ✅ Certificate pinning
- ✅ Device integrity checks
- ✅ Root detection

## Performance

- ✅ Foreground service for mesh
- ✅ Adaptive polling
- ✅ Message batching
- ✅ Efficient CRDT sync

## Android Compatibility

- Minimum: Android 8 (API 26)
- Target: Android 15 (API 35)
- ABIs: arm64-v8a, armeabi-v7a, x86, x86_64
- Hermes: Enabled
- New Architecture: Disabled (for now)
