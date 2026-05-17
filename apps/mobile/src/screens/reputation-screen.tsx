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
} from 'react-native';
import { useReputation } from '../contexts/reputation-context';
import { ReputationScore, ReputationRecord } from '@quickhelp/local-currency';

export function ReputationScreen() {
  const {
    addRating,
    getReputationScore,
    getRatings,
    getReputationBadge,
    getTopRatedUsers,
    getStatistics,
  } = useReputation();

  const [topUsers, setTopUsers] = useState<ReputationScore[]>([]);
  const [statistics, setStatistics] = useState<any>(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [userRatings, setUserRatings] = useState<ReputationRecord[]>([]);
  const [userScore, setUserScore] = useState<ReputationScore | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [ratingValue, setRatingValue] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [comment, setComment] = useState('');
  const [taskId, setTaskId] = useState('');

  useEffect(() => {
    loadTopUsers();
    loadStatistics();
  }, []);

  const loadTopUsers = () => {
    const users = getTopRatedUsers(10);
    setTopUsers(users);
  };

  const loadStatistics = () => {
    const stats = getStatistics();
    setStatistics(stats);
  };

  const handleSelectUser = (userId: string) => {
    setSelectedUserId(userId);
    const ratings = getRatings(userId);
    const score = getReputationScore(userId);
    setUserRatings(ratings);
    setUserScore(score);
  };

  const handleAddRating = async () => {
    if (!selectedUserId || !comment || !taskId) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    try {
      await addRating('current-user-id', selectedUserId, ratingValue, comment, taskId);
      Alert.alert('Success', 'Rating added successfully');
      setComment('');
      setTaskId('');
      setRatingValue(5);
      setModalVisible(false);
      loadTopUsers();
      handleSelectUser(selectedUserId);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to add rating');
    }
  };

  const renderStars = (rating: number) => {
    return (
      <View style={{ flexDirection: 'row', marginVertical: 4 }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Text key={star} style={{ fontSize: 16, color: star <= rating ? '#ffc107' : '#ddd' }}>
            ★
          </Text>
        ))}
      </View>
    );
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#fff' }}>
      {/* Statistics */}
      {statistics && (
        <View style={{ padding: 16, backgroundColor: '#f5f5f5', margin: 16, borderRadius: 12 }}>
          <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 12 }}>
            System Statistics
          </Text>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 14 }}>Total Users:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>{statistics.totalUsers}</Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 14 }}>Avg Trust Score:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>
              {statistics.averageTrustScore.toFixed(1)}/100
            </Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 14 }}>Total Ratings:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>{statistics.totalRatings}</Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 14 }}>Avg Rating:</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold' }}>
              {statistics.averageRating.toFixed(2)}/5
            </Text>
          </View>
        </View>
      )}

      {/* Top Rated Users */}
      <View style={{ padding: 16, margin: 16 }}>
        <Text style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 12 }}>Top Rated Users</Text>

        <FlatList
          data={topUsers}
          keyExtractor={(item) => item.userId}
          scrollEnabled={false}
          renderItem={({ item, index }) => (
            <TouchableOpacity
              onPress={() => handleSelectUser(item.userId)}
              style={{
                padding: 12,
                backgroundColor: '#f5f5f5',
                borderRadius: 8,
                marginBottom: 8,
                borderLeftWidth: 4,
                borderLeftColor: item.trustScore >= 90 ? '#ffc107' : '#0a7ea4',
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontWeight: 'bold' }}>
                  #{index + 1} {item.userId}
                </Text>
                <Text style={{ fontWeight: 'bold', color: '#0a7ea4' }}>
                  {item.trustScore.toFixed(1)}/100
                </Text>
              </View>

              {renderStars(Math.round(item.averageRating))}

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                <Text style={{ fontSize: 12, color: '#666' }}>
                  Ratings: {item.totalRatings}
                </Text>
                <Text style={{ fontSize: 12, color: '#666' }}>
                  Tasks: {item.completedTasks}
                </Text>
                <Text style={{ fontSize: 12, color: '#666' }}>
                  Badge: {item.trustScore >= 90 ? '⭐⭐⭐⭐⭐' : '⭐⭐⭐⭐'}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Selected User Details */}
      {userScore && (
        <View style={{ padding: 16, backgroundColor: '#f5f5f5', margin: 16, borderRadius: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ fontSize: 16, fontWeight: 'bold' }}>{userScore.userId}</Text>
            <TouchableOpacity
              onPress={() => setModalVisible(true)}
              style={{
                backgroundColor: '#0a7ea4',
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 6,
              }}
            >
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>Rate</Text>
            </TouchableOpacity>
          </View>

          <View style={{ backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 12 }}>
            <Text style={{ fontSize: 14, marginBottom: 4 }}>Trust Score</Text>
            <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#0a7ea4' }}>
              {userScore.trustScore.toFixed(1)}/100
            </Text>
          </View>

          {renderStars(Math.round(userScore.averageRating))}

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 8 }}>
            <Text style={{ fontSize: 12, color: '#666' }}>
              Avg Rating: {userScore.averageRating.toFixed(2)}/5
            </Text>
            <Text style={{ fontSize: 12, color: '#666' }}>
              Total Ratings: {userScore.totalRatings}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 8 }}>
            <Text style={{ fontSize: 12, color: '#666' }}>
              Completed: {userScore.completedTasks}
            </Text>
            <Text style={{ fontSize: 12, color: '#666' }}>
              Cancelled: {userScore.cancelledTasks}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 8 }}>
            <Text style={{ fontSize: 12, color: '#666' }}>
              Won: {userScore.disputesWon}
            </Text>
            <Text style={{ fontSize: 12, color: '#666' }}>
              Lost: {userScore.disputesLost}
            </Text>
          </View>

          {/* User Ratings */}
          <Text style={{ fontSize: 14, fontWeight: 'bold', marginTop: 12, marginBottom: 8 }}>
            Ratings Received
          </Text>
          <FlatList
            data={userRatings}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            renderItem={({ item }) => (
              <View
                style={{
                  padding: 8,
                  backgroundColor: '#fff',
                  borderRadius: 6,
                  marginBottom: 6,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: 'bold' }}>From: {item.fromUserId}</Text>
                  <Text style={{ fontSize: 12, color: '#ffc107' }}>{'★'.repeat(item.rating)}</Text>
                </View>
                <Text style={{ fontSize: 12, color: '#666' }}>{item.comment}</Text>
              </View>
            )}
          />
        </View>
      )}

      {/* Rating Modal */}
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
            <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 16 }}>
              Rate {selectedUserId}
            </Text>

            {/* Star Rating */}
            <View style={{ flexDirection: 'row', justifyContent: 'center', marginBottom: 16 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable
                  key={star}
                  onPress={() => setRatingValue(star as 1 | 2 | 3 | 4 | 5)}
                  style={{ marginHorizontal: 8 }}
                >
                  <Text
                    style={{
                      fontSize: 32,
                      color: star <= ratingValue ? '#ffc107' : '#ddd',
                    }}
                  >
                    ★
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Task ID */}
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

            {/* Comment */}
            <TextInput
              placeholder="Comment"
              value={comment}
              onChangeText={setComment}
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

            {/* Buttons */}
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
                onPress={handleAddRating}
                style={{
                  flex: 1,
                  backgroundColor: '#0a7ea4',
                  padding: 12,
                  borderRadius: 8,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Submit Rating</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
