import React, { useEffect, useState } from 'react';
import { View, FlatList, Text, StyleSheet, TouchableOpacity, TextInput } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../stores/auth-store';

interface Message {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  timestamp: number;
  isRead: boolean;
}

export const MessagesScreen: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  const [searchText, setSearchText] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);

  // Mock data for offline-first demo
  useEffect(() => {
    setMessages([
      {
        id: '1',
        senderId: 'user2',
        senderName: 'Alice',
        content: 'Hey, how are you?',
        timestamp: Date.now() - 3600000,
        isRead: true,
      },
      {
        id: '2',
        senderId: 'user3',
        senderName: 'Bob',
        content: 'Can you help me with the task?',
        timestamp: Date.now() - 1800000,
        isRead: false,
      },
      {
        id: '3',
        senderId: 'user4',
        senderName: 'Charlie',
        content: 'Thanks for the help!',
        timestamp: Date.now() - 900000,
        isRead: true,
      },
    ]);
  }, []);

  const filteredMessages = messages.filter((msg) =>
    msg.senderName.toLowerCase().includes(searchText.toLowerCase())
  );

  const renderMessage = ({ item }: { item: Message }) => (
    <TouchableOpacity style={styles.messageItem}>
      <View style={styles.messageHeader}>
        <Text style={styles.senderName}>{item.senderName}</Text>
        <Text style={styles.timestamp}>
          {new Date(item.timestamp).toLocaleTimeString()}
        </Text>
      </View>
      <Text style={[styles.content, !item.isRead && styles.unreadContent]}>
        {item.content}
      </Text>
      {!item.isRead && <View style={styles.unreadIndicator} />}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.searchInput}
        placeholder="Search messages..."
        value={searchText}
        onChangeText={setSearchText}
      />
      <FlatList
        data={filteredMessages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  searchInput: {
    margin: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
  },
  listContent: {
    paddingHorizontal: 10,
  },
  messageItem: {
    padding: 12,
    marginVertical: 5,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#007AFF',
  },
  messageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  senderName: {
    fontSize: 16,
    fontWeight: '600',
  },
  timestamp: {
    fontSize: 12,
    color: '#999',
  },
  content: {
    fontSize: 14,
    color: '#333',
  },
  unreadContent: {
    fontWeight: '600',
    color: '#000',
  },
  unreadIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF3B30',
    marginTop: 5,
  },
});
