import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import { useWallet } from '../contexts/wallet-context';
import { Transaction } from '@quickhelp/local-currency';

export function WalletScreen() {
  const { wallet, balance, isLoading, error, sendPayment, getTransactionHistory, getStatistics } =
    useWallet();
  const [recipientId, setRecipientId] = useState('');
  const [amount, setAmount] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [statistics, setStatistics] = useState<any>(null);

  useEffect(() => {
    loadTransactionHistory();
    loadStatistics();
  }, []);

  const loadTransactionHistory = () => {
    const history = getTransactionHistory(20);
    setTransactions(history);
  };

  const loadStatistics = () => {
    const stats = getStatistics();
    setStatistics(stats);
  };

  const handleSendPayment = async () => {
    if (!recipientId || !amount) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (parseInt(amount) <= 0) {
      Alert.alert('Error', 'Amount must be greater than 0');
      return;
    }

    if (parseInt(amount) > balance) {
      Alert.alert('Error', 'Insufficient balance');
      return;
    }

    try {
      setIsSending(true);
      await sendPayment(recipientId, parseInt(amount));
      Alert.alert('Success', `Sent ${amount} QH Coins to ${recipientId}`);
      setRecipientId('');
      setAmount('');
      loadTransactionHistory();
      loadStatistics();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setIsSending(false);
    }
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#0a7ea4" />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#fff' }}>
      {/* Balance Card */}
      <View style={{ padding: 16, backgroundColor: '#0a7ea4', borderRadius: 12, margin: 16 }}>
        <Text style={{ color: '#fff', fontSize: 14, marginBottom: 8 }}>Current Balance</Text>
        <Text style={{ color: '#fff', fontSize: 32, fontWeight: 'bold' }}>
          {balance} QH
        </Text>
        <Text style={{ color: '#fff', fontSize: 12, marginTop: 8, opacity: 0.8 }}>
          QuickHelp Coins
        </Text>
      </View>

      {/* Send Payment Section */}
      <View style={{ padding: 16, backgroundColor: '#f5f5f5', margin: 16, borderRadius: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 12 }}>Send Payment</Text>

        <TextInput
          placeholder="Recipient ID"
          value={recipientId}
          onChangeText={setRecipientId}
          style={{
            borderWidth: 1,
            borderColor: '#ddd',
            borderRadius: 8,
            padding: 12,
            marginBottom: 12,
            backgroundColor: '#fff',
          }}
        />

        <TextInput
          placeholder="Amount (QH Coins)"
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
          style={{
            borderWidth: 1,
            borderColor: '#ddd',
            borderRadius: 8,
            padding: 12,
            marginBottom: 12,
            backgroundColor: '#fff',
          }}
        />

        <TouchableOpacity
          onPress={handleSendPayment}
          disabled={isSending}
          style={{
            backgroundColor: isSending ? '#ccc' : '#0a7ea4',
            padding: 12,
            borderRadius: 8,
            alignItems: 'center',
          }}
        >
          {isSending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={{ color: '#fff', fontWeight: 'bold' }}>Send Payment</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Statistics */}
      {statistics && (
        <View style={{ padding: 16, backgroundColor: '#f5f5f5', margin: 16, borderRadius: 12 }}>
          <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 12 }}>Statistics</Text>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 14 }}>Total Transactions:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>{statistics.totalTransactions}</Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 14 }}>Total Sent:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>{statistics.totalSent}</Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 14 }}>Total Received:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>{statistics.totalReceived}</Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 14 }}>Avg Transaction:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>
              {statistics.averageTransactionSize.toFixed(2)} QH
            </Text>
          </View>
        </View>
      )}

      {/* Transaction History */}
      <View style={{ padding: 16, margin: 16 }}>
        <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 12 }}>
          Recent Transactions
        </Text>

        <FlatList
          data={transactions}
          keyExtractor={(item) => item.id}
          scrollEnabled={false}
          renderItem={({ item }) => (
            <View
              style={{
                padding: 12,
                backgroundColor: '#f5f5f5',
                borderRadius: 8,
                marginBottom: 8,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontWeight: 'bold' }}>
                  {item.type === 'payment' ? 'Payment' : 'Reward'}
                </Text>
                <Text
                  style={{
                    fontWeight: 'bold',
                    color: item.fromUserId === wallet?.getWalletInfo().userId ? '#e74c3c' : '#27ae60',
                  }}
                >
                  {item.fromUserId === wallet?.getWalletInfo().userId ? '-' : '+'}
                  {item.amount} QH
                </Text>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 12, color: '#666' }}>
                  {item.fromUserId === wallet?.getWalletInfo().userId ? 'To: ' : 'From: '}
                  {item.fromUserId === wallet?.getWalletInfo().userId
                    ? item.toUserId
                    : item.fromUserId}
                </Text>
                <Text style={{ fontSize: 12, color: '#999' }}>
                  {new Date(item.timestamp).toLocaleDateString()}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: '#999' }}>Status: {item.status}</Text>
                <Text style={{ fontSize: 12, color: '#999' }}>ID: {item.id.slice(0, 8)}...</Text>
              </View>
            </View>
          )}
        />
      </View>

      {error && (
        <View style={{ padding: 16, backgroundColor: '#ffe6e6', margin: 16, borderRadius: 8 }}>
          <Text style={{ color: '#c00', fontWeight: 'bold' }}>Error: {error}</Text>
        </View>
      )}
    </ScrollView>
  );
}
