# QuickHelp v2: Production Architecture

## Overview

QuickHelp v2 is a complete rewrite using production-grade technologies. The project is structured as a monorepo with clear separation of concerns.

## Tech Stack

### Mobile (React Native Bare)
- **Framework**: React Native Bare (not Expo)
- **State Management**: Zustand
- **Data Fetching**: React Query (TanStack Query)
- **Database**: Realm + SQLCipher
- **Animations**: React Native Reanimated
- **Lists**: FlashList
- **Networking**: BLE PLX + Wi-Fi Direct

### Backend (NestJS)
- **Framework**: NestJS
- **Database**: PostgreSQL
- **Cache**: Redis
- **Message Queue**: NATS
- **Monitoring**: Prometheus + Grafana + Sentry

### Shared Packages
- **Crypto**: libsodium + libsignal
- **Database**: Realm schemas + migrations
- **Mesh**: BLE + Wi-Fi Direct networking
- **Protocol**: Message format definitions
- **UI**: Shared React Native components
- **Common**: Types and utilities

## Architecture Layers

```
┌─────────────────────────────────────────────┐
│         Mobile App (React Native)           │
│  ┌──────────────────────────────────────┐   │
│  │  UI Layer (Screens & Components)     │   │
│  └──────────────────────────────────────┘   │
│  ┌──────────────────────────────────────┐   │
│  │  State Management (Zustand)          │   │
│  └──────────────────────────────────────┘   │
│  ┌──────────────────────────────────────┐   │
│  │  Data Layer (React Query + Realm)    │   │
│  └──────────────────────────────────────┘   │
│  ┌──────────────────────────────────────┐   │
│  │  Offline-First Sync Engine           │   │
│  └──────────────────────────────────────┘   │
│  ┌──────────────────────────────────────┐   │
│  │  Mesh Network (BLE + Wi-Fi Direct)   │   │
│  └──────────────────────────────────────┘   │
└─────────────────────────────────────────────┘
           ↕ (REST/WebSocket)
┌─────────────────────────────────────────────┐
│      Backend (NestJS + PostgreSQL)          │
│  ┌──────────────────────────────────────┐   │
│  │  API Layer (Controllers)             │   │
│  └──────────────────────────────────────┘   │
│  ┌──────────────────────────────────────┐   │
│  │  Business Logic (Services)           │   │
│  └──────────────────────────────────────┘   │
│  ┌──────────────────────────────────────┐   │
│  │  Data Access (TypeORM)               │   │
│  └──────────────────────────────────────┘   │
│  ┌──────────────────────────────────────┐   │
│  │  Cache Layer (Redis)                 │   │
│  └──────────────────────────────────────┘   │
│  ┌──────────────────────────────────────┐   │
│  │  Message Queue (NATS)                │   │
│  └──────────────────────────────────────┘   │
└─────────────────────────────────────────────┘
```

## Project Structure

```
quickhelp-v2/
├── apps/
│   ├── mobile/
│   │   ├── src/
│   │   │   ├── screens/
│   │   │   ├── stores/
│   │   │   ├── services/
│   │   │   ├── hooks/
│   │   │   └── App.tsx
│   │   └── package.json
│   └── backend/
│       ├── src/
│       │   ├── modules/
│       │   │   ├── auth/
│       │   │   ├── messages/
│       │   │   ├── tasks/
│       │   │   ├── users/
│       │   │   └── sync/
│       │   ├── app.module.ts
│       │   └── main.ts
│       └── package.json
├── packages/
│   ├── common/
│   │   └── src/
│   │       └── index.ts (types)
│   ├── crypto/
│   │   └── src/
│   │       └── index.ts (libsodium wrapper)
│   ├── database/
│   │   └── src/
│   │       └── index.ts (Realm schemas)
│   ├── mesh/
│   │   └── src/
│   │       └── index.ts (BLE + Wi-Fi Direct)
│   ├── protocol/
│   │   └── src/
│   │       └── index.ts (message formats)
│   ├── ui/
│   │   └── src/
│   │       └── components/
│   └── tsconfig/
├── docker-compose.yml
├── turbo.json
├── pnpm-workspace.yaml
└── README.md
```

## Development Phases

### Phase 1: MVP (Offline Messenger + Tasks)
- ✅ Auth system (phone + password)
- ✅ Offline-first messaging
- ✅ Task creation and management
- ✅ Local sync with Realm
- ✅ Basic encryption (libsodium)

### Phase 2: CRDT + Sync
- [ ] Implement Y.js CRDT
- [ ] Vector clocks for causality
- [ ] Merkle tree verification
- [ ] Conflict resolution

### Phase 3: Mesh Networking
- [ ] BLE peer discovery
- [ ] Wi-Fi Direct connections
- [ ] Dijkstra routing
- [ ] Message relay

### Phase 4: Advanced Crypto
- [ ] Full Signal protocol
- [ ] Key rotation
- [ ] Forward secrecy
- [ ] Perfect forward secrecy (PFS)

### Phase 5: Payments & Marketplace
- [ ] Lightning Network integration
- [ ] Task marketplace
- [ ] Escrow system
- [ ] Reputation system

## Key Design Decisions

1. **Offline-First**: All data stored locally first, synced when available
2. **End-to-End Encryption**: All messages encrypted with libsodium
3. **Mesh Network**: P2P communication without central server
4. **CRDT**: Eventual consistency without conflicts
5. **Monorepo**: Shared code and types across mobile and backend

## Getting Started

```bash
# Install dependencies
pnpm install

# Start development services
docker-compose up -d

# Run backend
cd apps/backend
pnpm dev

# Run mobile (in another terminal)
cd apps/mobile
pnpm dev
```

## Monitoring & Observability

- **Prometheus**: Metrics collection
- **Grafana**: Visualization
- **Sentry**: Error tracking
- **NATS**: Message tracing

## Security Considerations

1. Private keys stored in Keychain/Keystore
2. Database encrypted with SQLCipher
3. All network traffic encrypted
4. No plaintext passwords stored
5. JWT tokens with short expiry
6. CORS and CSRF protection
