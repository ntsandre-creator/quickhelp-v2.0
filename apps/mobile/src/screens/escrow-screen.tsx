import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { useEscrow } from '../contexts/escrow-context';
import { Escrow } from '@quickhelp/local-currency';

export function EscrowScreen() {
  const {
    createEscrow,
    getEscrow,
    approveRelease,
    requestRefund,
    addEvidence,
    voteOnDispute,
    getUserEscrows,
    getStatistics,
  } = useEscrow();

  const [escrows, setEscrows] = useState<Escrow[]>([]);
  const [statistics, setStatistics] = useState<any>(null);
  const [selectedEscrow, setSelectedEscrow] = useState<Escrow | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState<'create' | 'approve' | 'dispute' | 'evidence' | 'vote'>(
    'create'
  );

  // Create Escrow
  const [buyerId, setBuyerId] = useState('');
  const [sellerId, setSellerId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [amount, setAmount] = useState('');

  // Dispute
  const [disputeReason, setDisputeReason] = useState('');

  // Evidence
  const [evidence, setEvidence] = useState('');

  // Vote
  const [vote, setVote] = useState<'refund' | 'release' | 'split'>('release');

  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    loadEscrows();
    loadStatistics();
  }, []);

  const loadEscrows = () => {
    const userEscrows = getUserEscrows('current-user-id');
    setEscrows(userEscrows);
  };

  const loadStatistics = () => {
    const stats = getStatistics();
    setStatistics(stats);
  };

  const handleCreateEscrow = async () => {
    if (!buyerId || !sellerId || !taskId || !amount) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    try {
      setIsLoading(true);
      await createEscrow(buyerId, sellerId, taskId, parseInt(amount));
      Alert.alert('Success', 'Escrow created successfully');
      setBuyerId('');
      setSellerId('');
      setTaskId('');
      setAmount('');
      setModalVisible(false);
      loadEscrows();
      loadStatistics();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to create escrow');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveRelease = async () => {
    if (!selectedEscrow) return;

    try {
      setIsLoading(true);
      await approveRelease(selectedEscrow.id, 'current-user-id');
      Alert.alert('Success', 'Release approved');
      setModalVisible(false);
      loadEscrows();
      loadStatistics();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to approve release');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestRefund = async () => {
    if (!selectedEscrow) return;

    if (!disputeReason) {
      Alert.alert('Error', 'Please provide a reason');
      return;
    }

    try {
      setIsLoading(true);
      await requestRefund(selectedEscrow.id, 'current-user-id', disputeReason);
      Alert.alert('Success', 'Refund requested');
      setDisputeReason('');
      setModalVisible(false);
      loadEscrows();
      loadStatistics();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to request refund');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddEvidence = async () => {
    if (!selectedEscrow?.dispute) return;

    if (!evidence) {
      Alert.alert('Error', 'Please provide evidence');
      return;
    }

    try {
      setIsLoading(true);
      await addEvidence(selectedEscrow.dispute.id, 'current-user-id', evidence);
      Alert.alert('Success', 'Evidence added');
      setEvidence('');
      setModalVisible(false);
      loadEscrows();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to add evidence');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVoteOnDispute = async () => {
    if (!selectedEscrow?.dispute) return;

    try {
      setIsLoading(true);
      await voteOnDispute(selectedEscrow.dispute.id, 'current-user-id', vote);
      Alert.alert('Success', 'Vote recorded');
      setModalVisible(false);
      loadEscrows();
      loadStatistics();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to vote');
    } finally {
      setIsLoading(false);
    }
  };

  const openModal = (type: typeof modalType, escrow?: Escrow) => {
    if (escrow) setSelectedEscrow(escrow);
    setModalType(type);
    setModalVisible(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'locked':
        return '#ff9800';
      case 'released':
        return '#4caf50';
      case 'refunded':
        return '#2196f3';
      case 'disputed':
        return '#f44336';
      default:
        return '#999';
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#fff' }}>
      {/* Statistics */}
      {statistics && (
        <View style={{ padding: 16, backgroundColor: '#f5f5f5', margin: 16, borderRadius: 12 }}>
          <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 12 }}>Statistics</Text>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 14 }}>Total Escrows:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>{statistics.totalEscrows}</Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 14 }}>Locked Amount:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>{statistics.lockedAmount} QH</Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 14 }}>Released Amount:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>{statistics.releasedAmount} QH</Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 14 }}>Dispute Rate:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>
              {(statistics.disputeRate * 100).toFixed(1)}%
            </Text>
          </View>
        </View>
      )}

      {/* Create Escrow Button */}
      <TouchableOpacity
        onPress={() => openModal('create')}
        style={{
          backgroundColor: '#0a7ea4',
          margin: 16,
          padding: 12,
          borderRadius: 8,
          alignItems: 'center',
        }}
      >
        <Text style={{ color: '#fff', fontWeight: 'bold' }}>Create New Escrow</Text>
      </TouchableOpacity>

      {/* Escrow List */}
      <View style={{ padding: 16 }}>
        <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 12 }}>My Escrows</Text>

        <FlatList
          data={escrows}
          keyExtractor={(item) => item.id}
          scrollEnabled={false}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => openModal('create', item)}
              style={{
                padding: 12,
                backgroundColor: '#f5f5f5',
                borderRadius: 8,
                marginBottom: 8,
                borderLeftWidth: 4,
                borderLeftColor: getStatusColor(item.status),
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontWeight: 'bold' }}>Task: {item.taskId}</Text>
                <Text
                  style={{
                    fontWeight: 'bold',
                    color: getStatusColor(item.status),
                    textTransform: 'capitalize',
                  }}
                >
                  {item.status}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 12, color: '#666' }}>Amount: {item.amount} QH</Text>
                <Text style={{ fontSize: 12, color: '#666' }}>
                  {new Date(item.createdDate).toLocaleDateString()}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: '#666' }}>Buyer: {item.buyerId}</Text>
                <Text style={{ fontSize: 12, color: '#666' }}>Seller: {item.sellerId}</Text>
              </View>

              {/* Action Buttons */}
              <View style={{ flexDirection: 'row', marginTop: 8, gap: 8 }}>
                {item.status === 'locked' && item.buyerId === 'current-user-id' && (
                  <>
                    <Pressable
                      onPress={() => openModal('approve', item)}
                      style={{
                        flex: 1,
                        backgroundColor: '#4caf50',
                        padding: 8,
                        borderRadius: 6,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>
                        Approve
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => openModal('dispute', item)}
                      style={{
                        flex: 1,
                        backgroundColor: '#f44336',
                        padding: 8,
                        borderRadius: 6,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>
                        Dispute
                      </Text>
                    </Pressable>
                  </>
                )}

                {item.dispute && item.dispute.status === 'open' && (
                  <>
                    <Pressable
                      onPress={() => openModal('evidence', item)}
                      style={{
                        flex: 1,
                        backgroundColor: '#ff9800',
                        padding: 8,
                        borderRadius: 6,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>
                        Evidence
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => openModal('vote', item)}
                      style={{
                        flex: 1,
                        backgroundColor: '#2196f3',
                        padding: 8,
                        borderRadius: 6,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>Vote</Text>
                    </Pressable>
                  </>
                )}
              </View>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Modals */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View
            style={{
              backgroundColor: '#fff',
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              padding: 20,
              paddingBottom: 40,
            }}
          >
            {modalType === 'create' && (
              <>
                <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 16 }}>
                  Create Escrow
                </Text>

                <TextInput
                  placeholder="Buyer ID"
                  value={buyerId}
                  onChangeText={setBuyerId}
                  style={{
                    borderWidth: 1,
                    borderColor: '#ddd',
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 12,
                  }}
                />

                <TextInput
                  placeholder="Seller ID"
                  value={sellerId}
                  onChangeText={setSellerId}
                  style={{
                    borderWidth: 1,
                    borderColor: '#ddd',
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 12,
                  }}
                />

                <TextInput
                  placeholder="Task ID"
                  value={taskId}
                  onChangeText={setTaskId}
                  style={{
                    borderWidth: 1,
                    borderColor: '#ddd',
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 12,
                  }}
                />

                <TextInput
                  placeholder="Amount (QH)"
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="numeric"
                  style={{
                    borderWidth: 1,
                    borderColor: '#ddd',
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 16,
                  }}
                />

                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Pressable
                    onPress={() => setModalVisible(false)}
                    style={{
                      flex: 1,
                      backgroundColor: '#ddd',
                      padding: 12,
                      borderRadius: 8,
                      marginRight: 8,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontWeight: 'bold' }}>Cancel</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleCreateEscrow}
                    disabled={isLoading}
                    style={{
                      flex: 1,
                      backgroundColor: isLoading ? '#ccc' : '#0a7ea4',
                      padding: 12,
                      borderRadius: 8,
                      alignItems: 'center',
                    }}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={{ color: '#fff', fontWeight: 'bold' }}>Create</Text>
                    )}
                  </Pressable>
                </View>
              </>
            )}

            {modalType === 'approve' && (
              <>
                <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 16 }}>
                  Approve Release
                </Text>

                <Text style={{ fontSize: 14, marginBottom: 16 }}>
                  Are you sure you want to approve the release of {selectedEscrow?.amount} QH for
                  task {selectedEscrow?.taskId}?
                </Text>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Pressable
                    onPress={() => setModalVisible(false)}
                    style={{
                      flex: 1,
                      backgroundColor: '#ddd',
                      padding: 12,
                      borderRadius: 8,
                      marginRight: 8,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontWeight: 'bold' }}>Cancel</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleApproveRelease}
                    disabled={isLoading}
                    style={{
                      flex: 1,
                      backgroundColor: isLoading ? '#ccc' : '#4caf50',
                      padding: 12,
                      borderRadius: 8,
                      alignItems: 'center',
                    }}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={{ color: '#fff', fontWeight: 'bold' }}>Approve</Text>
                    )}
                  </Pressable>
                </View>
              </>
            )}

            {modalType === 'dispute' && (
              <>
                <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 16 }}>
                  Request Refund
                </Text>

                <TextInput
                  placeholder="Reason for refund"
                  value={disputeReason}
                  onChangeText={setDisputeReason}
                  multiline
                  numberOfLines={4}
                  style={{
                    borderWidth: 1,
                    borderColor: '#ddd',
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 16,
                    textAlignVertical: 'top',
                  }}
                />

                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Pressable
                    onPress={() => setModalVisible(false)}
                    style={{
                      flex: 1,
                      backgroundColor: '#ddd',
                      padding: 12,
                      borderRadius: 8,
                      marginRight: 8,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontWeight: 'bold' }}>Cancel</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleRequestRefund}
                    disabled={isLoading}
                    style={{
                      flex: 1,
                      backgroundColor: isLoading ? '#ccc' : '#f44336',
                      padding: 12,
                      borderRadius: 8,
                      alignItems: 'center',
                    }}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={{ color: '#fff', fontWeight: 'bold' }}>Request Refund</Text>
                    )}
                  </Pressable>
                </View>
              </>
            )}

            {modalType === 'evidence' && (
              <>
                <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 16 }}>
                  Add Evidence
                </Text>

                <TextInput
                  placeholder="Evidence details"
                  value={evidence}
                  onChangeText={setEvidence}
                  multiline
                  numberOfLines={4}
                  style={{
                    borderWidth: 1,
                    borderColor: '#ddd',
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 16,
                    textAlignVertical: 'top',
                  }}
                />

                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Pressable
                    onPress={() => setModalVisible(false)}
                    style={{
                      flex: 1,
                      backgroundColor: '#ddd',
                      padding: 12,
                      borderRadius: 8,
                      marginRight: 8,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontWeight: 'bold' }}>Cancel</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleAddEvidence}
                    disabled={isLoading}
                    style={{
                      flex: 1,
                      backgroundColor: isLoading ? '#ccc' : '#ff9800',
                      padding: 12,
                      borderRadius: 8,
                      alignItems: 'center',
                    }}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={{ color: '#fff', fontWeight: 'bold' }}>Add Evidence</Text>
                    )}
                  </Pressable>
                </View>
              </>
            )}

            {modalType === 'vote' && (
              <>
                <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 16 }}>
                  Vote on Dispute
                </Text>

                <View style={{ marginBottom: 16 }}>
                  {['refund', 'release', 'split'].map((option) => (
                    <Pressable
                      key={option}
                      onPress={() => setVote(option as typeof vote)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        padding: 12,
                        marginBottom: 8,
                        backgroundColor: vote === option ? '#e3f2fd' : '#f5f5f5',
                        borderRadius: 8,
                        borderWidth: vote === option ? 2 : 0,
                        borderColor: vote === option ? '#2196f3' : 'transparent',
                      }}
                    >
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          borderWidth: 2,
                          borderColor: '#2196f3',
                          marginRight: 12,
                          justifyContent: 'center',
                          alignItems: 'center',
                        }}
                      >
                        {vote === option && (
                          <View
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: 5,
                              backgroundColor: '#2196f3',
                            }}
                          />
                        )}
                      </View>
                      <Text style={{ fontSize: 14, fontWeight: 'bold', textTransform: 'capitalize' }}>
                        {option}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Pressable
                    onPress={() => setModalVisible(false)}
                    style={{
                      flex: 1,
                      backgroundColor: '#ddd',
                      padding: 12,
                      borderRadius: 8,
                      marginRight: 8,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontWeight: 'bold' }}>Cancel</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleVoteOnDispute}
                    disabled={isLoading}
                    style={{
                      flex: 1,
                      backgroundColor: isLoading ? '#ccc' : '#2196f3',
                      padding: 12,
                      borderRadius: 8,
                      alignItems: 'center',
                    }}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={{ color: '#fff', fontWeight: 'bold' }}>Vote</Text>
                    )}
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
