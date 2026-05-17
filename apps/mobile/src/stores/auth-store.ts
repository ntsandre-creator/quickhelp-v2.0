/**
 * Zustand auth store for state management
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CryptoService from '@quickhelp/crypto';
import DatabaseService from '@quickhelp/database';

interface User {
  id: string;
  phone: string;
  name: string;
  publicKey: string;
  verified: boolean;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  deviceId: string;

  // Actions
  initialize: () => Promise<void>;
  login: (phone: string, password: string) => Promise<void>;
  register: (phone: string, name: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshAccessToken: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isInitialized: false,
      accessToken: null,
      refreshToken: null,
      deviceId: '',

      initialize: async () => {
        try {
          // Generate device ID if not exists
          let deviceId = await AsyncStorage.getItem('deviceId');
          if (!deviceId) {
            deviceId = `device_${Date.now()}_${Math.random()}`;
            await AsyncStorage.setItem('deviceId', deviceId);
          }

          // Initialize crypto
          await CryptoService.initialize();

          // Initialize database
          const encryptionKey = new Uint8Array(32); // In production, derive from password
          await DatabaseService.initialize(encryptionKey);

          set({
            deviceId,
            isInitialized: true,
          });

          // Check if already authenticated
          const savedToken = await AsyncStorage.getItem('accessToken');
          if (savedToken) {
            set({
              accessToken: savedToken,
              isAuthenticated: true,
            });
          }
        } catch (error) {
          console.error('Auth initialization failed:', error);
          set({ isInitialized: true });
        }
      },

      login: async (phone: string, password: string) => {
        try {
          // Hash password
          const passwordHash = CryptoService.hashPassword(password);

          // Call backend API
          const response = await fetch('http://localhost:3000/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              phone,
              passwordHash,
              deviceId: get().deviceId,
            }),
          });

          if (!response.ok) {
            throw new Error('Login failed');
          }

          const data = await response.json();

          // Save tokens
          await AsyncStorage.setItem('accessToken', data.accessToken);
          await AsyncStorage.setItem('refreshToken', data.refreshToken);

          set({
            user: data.user,
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
            isAuthenticated: true,
          });
        } catch (error) {
          console.error('Login error:', error);
          throw error;
        }
      },

      register: async (phone: string, name: string, password: string) => {
        try {
          // Generate keypair
          const { publicKey, privateKey } = CryptoService.generateKeyPair();

          // Hash password
          const passwordHash = CryptoService.hashPassword(password);

          // Call backend API
          const response = await fetch('http://localhost:3000/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              phone,
              name,
              passwordHash,
              publicKey,
              deviceId: get().deviceId,
            }),
          });

          if (!response.ok) {
            throw new Error('Registration failed');
          }

          const data = await response.json();

          // Save private key securely
          // In production, use Keychain/Keystore
          await AsyncStorage.setItem(`privateKey_${data.user.id}`, privateKey);

          // Save tokens
          await AsyncStorage.setItem('accessToken', data.accessToken);
          await AsyncStorage.setItem('refreshToken', data.refreshToken);

          set({
            user: data.user,
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
            isAuthenticated: true,
          });
        } catch (error) {
          console.error('Registration error:', error);
          throw error;
        }
      },

      logout: async () => {
        try {
          await AsyncStorage.removeItem('accessToken');
          await AsyncStorage.removeItem('refreshToken');
          await DatabaseService.close();

          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,
          });
        } catch (error) {
          console.error('Logout error:', error);
        }
      },

      refreshAccessToken: async () => {
        try {
          const refreshToken = get().refreshToken;
          if (!refreshToken) {
            throw new Error('No refresh token');
          }

          const response = await fetch(
            'http://localhost:3000/auth/refresh',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refreshToken }),
            },
          );

          if (!response.ok) {
            throw new Error('Token refresh failed');
          }

          const data = await response.json();
          await AsyncStorage.setItem('accessToken', data.accessToken);

          set({ accessToken: data.accessToken });
        } catch (error) {
          console.error('Token refresh error:', error);
          // Logout on token refresh failure
          get().logout();
        }
      },
    }),
    {
      name: 'auth-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    },
  ),
);
