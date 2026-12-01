import { apiClient } from './client.js';
import { Department, User, AdminDashboardData } from '../types/index.js';

export const adminApi = {
  getDashboardMetrics: async (): Promise<AdminDashboardData> => {
    return apiClient<AdminDashboardData>('/admin/dashboard');
  },

  getDepartments: async (): Promise<Department[]> => {
    return apiClient<Department[]>('/admin/departments');
  },

  createDepartment: async (data: {
    name: string;
    code: string;
    initialUsername?: string;
    initialPassword?: string;
    initialEmail?: string;
  }): Promise<Department> => {
    return apiClient<Department>('/admin/departments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateDepartment: async (id: string, data: { name: string }): Promise<Department> => {
    return apiClient<Department>(`/admin/departments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  toggleDepartmentStatus: async (id: string, isActive: boolean): Promise<{ id: string; isActive: boolean }> => {
    return apiClient<{ id: string; isActive: boolean }>(`/admin/departments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
  },

  deleteDepartment: async (id: string): Promise<void> => {
    await apiClient(`/admin/departments/${id}`, {
      method: 'DELETE',
    });
  },

  getUsers: async (): Promise<User[]> => {
    return apiClient<User[]>('/admin/users');
  },

  createUser: async (data: {
    username: string;
    email: string;
    password: string;
    role: string;
    departmentId?: string | null;
  }): Promise<User> => {
    return apiClient<User>('/admin/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateUser: async (
    userId: string,
    data: {
      username?: string;
      email?: string;
      departmentId?: string | null;
      role?: string;
      isActive?: boolean;
    }
  ): Promise<User> => {
    return apiClient<User>(`/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  resetUserPassword: async (userId: string, newPassword: string): Promise<void> => {
    await apiClient(`/admin/users/${userId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    });
  },

  deleteUser: async (userId: string): Promise<void> => {
    await apiClient(`/admin/users/${userId}`, {
      method: 'DELETE',
    });
  },

  getStorageStats: async (): Promise<any> => {
    return apiClient('/admin/storage');
  },

  getAuditLogs: async (page = 1, limit = 30): Promise<any> => {
    return apiClient(`/admin/audit-logs?page=${page}&limit=${limit}`);
  },
};

