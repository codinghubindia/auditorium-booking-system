import { apiClient } from './client.js';
import { User } from '../types/index.js';

export interface OtpChallengeResponse {
  requires2FA: true;
  challengeToken: string;
  maskedEmail: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
}

export interface AuthenticatedSessionResponse {
  requires2FA?: false;
  token: string;
  user: User;
}

export type LoginResponse = OtpChallengeResponse | AuthenticatedSessionResponse;

export const authApi = {
  login: async (credentials: { username: string; password: string }): Promise<LoginResponse> => {
    const data = await apiClient<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    if (!data.requires2FA && 'token' in data) {
      if (data.token) {
        localStorage.setItem('abs_token', data.token);
      }
      localStorage.setItem('abs_logged_in', 'true');
    }
    return data;
  },

  verifyOtp: async (payload: {
    challengeToken: string;
    otp: string;
  }): Promise<AuthenticatedSessionResponse> => {
    const data = await apiClient<AuthenticatedSessionResponse>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data.token) {
      localStorage.setItem('abs_token', data.token);
    }
    localStorage.setItem('abs_logged_in', 'true');
    return data;
  },

  resendOtp: async (challengeToken: string): Promise<OtpChallengeResponse> => {
    return apiClient<OtpChallengeResponse>('/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ challengeToken }),
    });
  },

  getCurrentUser: async (): Promise<{ user: User }> => {
    return apiClient<{ user: User }>('/auth/me');
  },

  logout: async (): Promise<void> => {
    try {
      await apiClient('/auth/logout', { method: 'POST' });
    } catch (err) {
      console.warn('Backend logout call warning:', err);
    } finally {
      localStorage.removeItem('abs_token');
      localStorage.removeItem('abs_logged_in');
      sessionStorage.clear();
    }
  },

  changePassword: async (passwords: { currentPassword: string; newPassword: string }): Promise<void> => {
    await apiClient('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(passwords),
    });
  },
};

