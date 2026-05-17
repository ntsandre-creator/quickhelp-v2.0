/**
 * Database module using Realm with SQLCipher encryption
 * Handles local data persistence and CRDT sync
 */

import Realm from 'realm';
import * as Y from 'yjs';

export class User extends Realm.Object {
  _id!: string;
  phone!: string;
  name!: string;
  avatar?: string;
  publicKey!: string;
  verified!: boolean;
  createdAt!: Date;
  updatedAt!: Date;

  static schema = {
    name: 'User',
    primaryKey: '_id',
    properties: {
      _id: 'string',
      phone: 'string',
      name: 'string',
      avatar: 'string?',
      publicKey: 'string',
      verified: 'bool',
      createdAt: 'date',
      updatedAt: 'date',
    },
  };
}

export class Message extends Realm.Object {
  _id!: string;
  senderId!: string;
  recipientId!: string;
  content!: string;
  contentType!: 'text' | 'audio' | 'image' | 'file';
  encrypted!: boolean;
  encryptionKey?: string;
  timestamp!: Date;
  deliveredAt?: Date;
  readAt?: Date;
  status!: 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
  replyTo?: string;
  reactions?: string;
  vectorClock!: string;
  lamportClock!: number;

  static schema = {
    name: 'Message',
    primaryKey: '_id',
    properties: {
      _id: 'string',
      senderId: 'string',
      recipientId: 'string',
      content: 'string',
      contentType: 'string',
      encrypted: 'bool',
      encryptionKey: 'string?',
      timestamp: 'date',
      deliveredAt: 'date?',
      readAt: 'date?',
      status: 'string',
      replyTo: 'string?',
      reactions: 'string?',
      vectorClock: 'string',
      lamportClock: 'int',
    },
  };
}

export class Task extends Realm.Object {
  _id!: string;
  title!: string;
  description!: string;
  category!: string;
  budget!: number;
  currency!: string;
  creatorId!: string;
  assigneeId?: string;
  status!: 'open' | 'assigned' | 'in-progress' | 'completed' | 'cancelled';
  priority!: 'low' | 'medium' | 'high' | 'urgent';
  dueDate!: Date;
  location?: string;
  attachments!: string;
  createdAt!: Date;
  updatedAt!: Date;
  completedAt?: Date;

  static schema = {
    name: 'Task',
    primaryKey: '_id',
    properties: {
      _id: 'string',
      title: 'string',
      description: 'string',
      category: 'string',
      budget: 'double',
      currency: 'string',
      creatorId: 'string',
      assigneeId: 'string?',
      status: 'string',
      priority: 'string',
      dueDate: 'date',
      location: 'string?',
      attachments: 'string',
      createdAt: 'date',
      updatedAt: 'date',
      completedAt: 'date?',
    },
  };
}

export class Contact extends Realm.Object {
  _id!: string;
  userId!: string;
  name!: string;
  phone!: string;
  publicKey!: string;
  avatar?: string;
  lastMessageAt?: Date;
  isFavorite!: boolean;
  createdAt!: Date;
  updatedAt!: Date;

  static schema = {
    name: 'Contact',
    primaryKey: '_id',
    properties: {
      _id: 'string',
      userId: 'string',
      name: 'string',
      phone: 'string',
      publicKey: 'string',
      avatar: 'string?',
      lastMessageAt: 'date?',
      isFavorite: 'bool',
      createdAt: 'date',
      updatedAt: 'date',
    },
  };
}

export class SyncState extends Realm.Object {
  _id!: string;
  lastSyncTimestamp!: number;
  vectorClock!: string;
  lamportClock!: number;
  pendingChanges!: number;

  static schema = {
    name: 'SyncState',
    primaryKey: '_id',
    properties: {
      _id: 'string',
      lastSyncTimestamp: 'int',
      vectorClock: 'string',
      lamportClock: 'int',
      pendingChanges: 'int',
    },
  };
}

export class DatabaseService {
  private static realm: Realm | null = null;
  private static yDoc: Y.Doc | null = null;

  static async initialize(encryptionKey: Uint8Array): Promise<void> {
    if (this.realm) return;

    this.realm = await Realm.open({
      schema: [User, Message, Task, Contact, SyncState],
      encryptionKey,
      schemaVersion: 1,
    });

    this.yDoc = new Y.Doc();
  }

  static getRealm(): Realm {
    if (!this.realm) {
      throw new Error('Database not initialized');
    }
    return this.realm;
  }

  static getYDoc(): Y.Doc {
    if (!this.yDoc) {
      throw new Error('CRDT not initialized');
    }
    return this.yDoc;
  }

  static async close(): Promise<void> {
    if (this.realm) {
      this.realm.close();
      this.realm = null;
    }
  }

  static addMessage(message: Omit<Message, '_id'>): Message {
    const realm = this.getRealm();
    const id = `msg_${Date.now()}_${Math.random()}`;

    let result: Message | undefined;
    realm.write(() => {
      result = realm.create('Message', {
        _id: id,
        ...message,
      });
    });

    if (!result) throw new Error('Failed to create message');
    return result;
  }

  static getMessages(userId: string, contactId: string): Message[] {
    const realm = this.getRealm();
    return realm
      .objects<Message>('Message')
      .filtered(
        '(senderId = $0 AND recipientId = $1) OR (senderId = $1 AND recipientId = $0)',
        userId,
        contactId,
      )
      .sorted('timestamp', false) as Message[];
  }

  static addTask(task: Omit<Task, '_id'>): Task {
    const realm = this.getRealm();
    const id = `task_${Date.now()}_${Math.random()}`;

    let result: Task | undefined;
    realm.write(() => {
      result = realm.create('Task', {
        _id: id,
        ...task,
      });
    });

    if (!result) throw new Error('Failed to create task');
    return result;
  }

  static getTasks(filter?: string): Task[] {
    const realm = this.getRealm();
    let query = realm.objects<Task>('Task');

    if (filter) {
      query = query.filtered(filter);
    }

    return query.sorted('createdAt', false) as Task[];
  }

  static addContact(contact: Omit<Contact, '_id'>): Contact {
    const realm = this.getRealm();
    const id = `contact_${Date.now()}_${Math.random()}`;

    let result: Contact | undefined;
    realm.write(() => {
      result = realm.create('Contact', {
        _id: id,
        ...contact,
      });
    });

    if (!result) throw new Error('Failed to create contact');
    return result;
  }

  static getContacts(userId: string): Contact[] {
    const realm = this.getRealm();
    return realm
      .objects<Contact>('Contact')
      .filtered('userId = $0', userId)
      .sorted('lastMessageAt', true) as Contact[];
  }
}

export default DatabaseService;
