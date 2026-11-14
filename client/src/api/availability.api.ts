import { apiClient } from './client.js';
import { AvailabilityData } from '../types/index.js';

export const availabilityApi = {
  getAvailability: async (date: string): Promise<AvailabilityData> => {
    return apiClient<AvailabilityData>(`/availability?date=${date}`);
  },
};

