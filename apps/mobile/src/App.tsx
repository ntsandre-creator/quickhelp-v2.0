/**
 * QuickHelp Mobile App - Main Entry Point
 * React Native Bare with Zustand, React Query, and Realm
 */

import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAuthStore } from './stores/auth-store';
import { initializeApp } from './services/app-init';

import LoginScreen from './screens/auth/LoginScreen';
import RegisterScreen from './screens/auth/RegisterScreen';
import MessagesScreen from './screens/messages/MessagesScreen';
import ChatScreen from './screens/messages/ChatScreen';
import TasksScreen from './screens/tasks/TasksScreen';
import TaskDetailScreen from './screens/tasks/TaskDetailScreen';
import ProfileScreen from './screens/profile/ProfileScreen';

const Stack = createNativeStackNavigator();
const queryClient = new QueryClient();

export default function App() {
  const { isAuthenticated, isInitialized, initialize } = useAuthStore();

  useEffect(() => {
    const setupApp = async () => {
      try {
        await initializeApp();
        await initialize();
      } catch (error) {
        console.error('App initialization failed:', error);
      }
    };

    setupApp();
  }, [initialize]);

  if (!isInitialized) {
    return null; // Show splash screen
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <NavigationContainer>
            <Stack.Navigator
              screenOptions={{
                headerShown: false,
                animationEnabled: true,
              }}
            >
              {!isAuthenticated ? (
                <>
                  <Stack.Screen
                    name="Login"
                    component={LoginScreen}
                    options={{ animationEnabled: false }}
                  />
                  <Stack.Screen
                    name="Register"
                    component={RegisterScreen}
                    options={{ animationEnabled: false }}
                  />
                </>
              ) : (
                <>
                  <Stack.Screen name="Messages" component={MessagesScreen} />
                  <Stack.Screen name="Chat" component={ChatScreen} />
                  <Stack.Screen name="Tasks" component={TasksScreen} />
                  <Stack.Screen name="TaskDetail" component={TaskDetailScreen} />
                  <Stack.Screen name="Profile" component={ProfileScreen} />
                </>
              )}
            </Stack.Navigator>
          </NavigationContainer>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
