import axios, { AxiosInstance } from 'axios';

interface LoginResponse {
  user: {
    id: string;
    phone: string;
    name: string;
    publicKey: string;
    verified: boolean;
  };
  accessToken: string;
  refreshToken: string;
}

interface RegisterResponse extends LoginResponse {}

class ApiService {
  private apiClient: AxiosInstance;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;

  constructor() {
    this.apiClient = axios.create({
      baseURL: process.env.API_URL || 'http://localhost:3000',
      timeout: 10000,
    });

    // Add token to requests
    this.apiClient.interceptors.request.use((config) => {
      if (this.accessToken) {
        config.headers.Authorization = `Bearer ${this.accessToken}`;
      }
      return config;
    });

    // Handle token refresh
    this.apiClient.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (error.response?.status === 401 && this.refreshToken) {
          try {
            const response = await this.apiClient.post('/api/auth/refresh', {
              refreshToken: this.refreshToken,
            });
            this.setTokens(response.data.accessToken, this.refreshToken);
            return this.apiClient.request(error.config);
          } catch (refreshError) {
            console.error('Token refresh failed:', refreshError);
          }
        }
        return Promise.reject(error);
      }
    );
  }

  /**
   * Set authentication tokens
   */
  setTokens(accessToken: string, refreshToken: string): void {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
  }

  /**
   * Clear authentication tokens
   */
  clearTokens(): void {
    this.accessToken = null;
    this.refreshToken = null;
  }

  /**
   * Register a new user
   */
  async register(
    phone: string,
    name: string,
    passwordHash: string,
    publicKey: string
  ): Promise<RegisterResponse> {
    const response = await this.apiClient.post('/api/auth/register', {
      phone,
      name,
      passwordHash,
      publicKey,
      deviceId: this.getDeviceId(),
    });

    const { accessToken, refreshToken } = response.data;
    this.setTokens(accessToken, refreshToken);

    return response.data;
  }

  /**
   * Login user
   */
  async login(phone: string, passwordHash: string): Promise<LoginResponse> {
    const response = await this.apiClient.post('/api/auth/login', {
      phone,
      passwordHash,
      deviceId: this.getDeviceId(),
    });

    const { accessToken, refreshToken } = response.data;
    this.setTokens(accessToken, refreshToken);

    return response.data;
  }

  /**
   * Get user profile
   */
  async getProfile(): Promise<any> {
    const response = await this.apiClient.get('/api/users/profile');
    return response.data;
  }

  /**
   * Get messages
   */
  async getMessages(limit: number = 50, offset: number = 0): Promise<any[]> {
    const response = await this.apiClient.get('/api/messages', {
      params: { limit, offset },
    });
    return response.data;
  }

  /**
   * Send message
   */
  async sendMessage(recipientId: string, content: string, encrypted: boolean): Promise<any> {
    const response = await this.apiClient.post('/api/messages', {
      recipientId,
      content,
      encrypted,
    });
    return response.data;
  }

  /**
   * Get tasks
   */
  async getTasks(limit: number = 50, offset: number = 0): Promise<any[]> {
    const response = await this.apiClient.get('/api/tasks', {
      params: { limit, offset },
    });
    return response.data;
  }

  /**
   * Create task
   */
  async createTask(
    title: string,
    description: string,
    budget: number,
    category?: string
  ): Promise<any> {
    const response = await this.apiClient.post('/api/tasks', {
      title,
      description,
      budget,
      category,
    });
    return response.data;
  }

  /**
   * Get contacts
   */
  async getContacts(): Promise<any[]> {
    const response = await this.apiClient.get('/api/contacts');
    return response.data;
  }

  /**
   * Add contact
   */
  async addContact(phone: string, name: string): Promise<any> {
    const response = await this.apiClient.post('/api/contacts', {
      phone,
      name,
    });
    return response.data;
  }

  /**
   * Get device ID (mock implementation)
   */
  private getDeviceId(): string {
    // In production, use react-native-device-info
    return 'device_' + Math.random().toString(36).substr(2, 9);
  }
}

export const apiService = new ApiService();
