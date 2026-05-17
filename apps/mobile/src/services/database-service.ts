import Realm from 'realm';

// Define schemas
export const UserSchema = {
  name: 'User',
  primaryKey: 'id',
  properties: {
    id: 'string',
    phone: 'string',
    name: 'string',
    passwordHash: 'string',
    publicKey: 'string',
    verified: 'bool',
    createdAt: 'date',
    updatedAt: 'date',
  },
};

export const MessageSchema = {
  name: 'Message',
  primaryKey: 'id',
  properties: {
    id: 'string',
    senderId: 'string',
    recipientId: 'string',
    content: 'string',
    encrypted: 'bool',
    timestamp: 'date',
    isRead: 'bool',
    syncStatus: 'string', // 'pending' | 'synced' | 'failed'
  },
};

export const TaskSchema = {
  name: 'Task',
  primaryKey: 'id',
  properties: {
    id: 'string',
    title: 'string',
    description: 'string',
    status: 'string', // 'open' | 'in_progress' | 'completed'
    createdBy: 'string',
    assignedTo: 'string?',
    budget: 'float',
    createdAt: 'date',
    updatedAt: 'date',
    syncStatus: 'string', // 'pending' | 'synced' | 'failed'
  },
};

export const ContactSchema = {
  name: 'Contact',
  primaryKey: 'id',
  properties: {
    id: 'string',
    userId: 'string',
    name: 'string',
    phone: 'string',
    publicKey: 'string',
    lastSeen: 'date?',
    isFavorite: 'bool',
    createdAt: 'date',
  },
};

export const SyncStateSchema = {
  name: 'SyncState',
  primaryKey: 'id',
  properties: {
    id: 'string',
    entityType: 'string', // 'message' | 'task' | 'contact'
    entityId: 'string',
    status: 'string', // 'pending' | 'synced' | 'failed'
    lastAttempt: 'date?',
    attemptCount: 'int',
  },
};

class DatabaseService {
  private realm: Realm | null = null;

  async initialize(): Promise<void> {
    try {
      this.realm = await Realm.open({
        schema: [UserSchema, MessageSchema, TaskSchema, ContactSchema, SyncStateSchema],
        schemaVersion: 1,
      });
      console.log('Database initialized successfully');
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    }
  }

  getRealm(): Realm {
    if (!this.realm) {
      throw new Error('Database not initialized');
    }
    return this.realm;
  }

  async close(): Promise<void> {
    if (this.realm) {
      this.realm.close();
      this.realm = null;
    }
  }

  // User operations
  saveUser(user: any): void {
    if (!this.realm) throw new Error('Database not initialized');
    this.realm.write(() => {
      this.realm!.create('User', user, Realm.UpdateMode.All);
    });
  }

  getUser(id: string): any {
    if (!this.realm) throw new Error('Database not initialized');
    return this.realm.objectForPrimaryKey('User', id);
  }

  // Message operations
  saveMessage(message: any): void {
    if (!this.realm) throw new Error('Database not initialized');
    this.realm.write(() => {
      this.realm!.create('Message', message, Realm.UpdateMode.All);
    });
  }

  getMessages(recipientId: string): any[] {
    if (!this.realm) throw new Error('Database not initialized');
    return this.realm
      .objects('Message')
      .filtered(`recipientId = '${recipientId}'`)
      .sorted('timestamp', true) as any[];
  }

  // Task operations
  saveTask(task: any): void {
    if (!this.realm) throw new Error('Database not initialized');
    this.realm.write(() => {
      this.realm!.create('Task', task, Realm.UpdateMode.All);
    });
  }

  getTasks(): any[] {
    if (!this.realm) throw new Error('Database not initialized');
    return this.realm.objects('Task') as any[];
  }

  // Contact operations
  saveContact(contact: any): void {
    if (!this.realm) throw new Error('Database not initialized');
    this.realm.write(() => {
      this.realm!.create('Contact', contact, Realm.UpdateMode.All);
    });
  }

  getContacts(userId: string): any[] {
    if (!this.realm) throw new Error('Database not initialized');
    return this.realm.objects('Contact').filtered(`userId = '${userId}'`) as any[];
  }

  // Sync state operations
  saveSyncState(syncState: any): void {
    if (!this.realm) throw new Error('Database not initialized');
    this.realm.write(() => {
      this.realm!.create('SyncState', syncState, Realm.UpdateMode.All);
    });
  }

  getPendingSyncItems(): any[] {
    if (!this.realm) throw new Error('Database not initialized');
    return this.realm.objects('SyncState').filtered(`status = 'pending'`) as any[];
  }
}

export const databaseService = new DatabaseService();
