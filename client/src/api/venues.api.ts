import { apiClient } from './client.js';
import { Venue } from '../types/index.js';

export const venuesApi = {
  getActiveVenues: async (): Promise<Venue[]> => {
    return apiClient<Venue[]>('/venues');
  },

  getAllVenuesAdmin: async (): Promise<Venue[]> => {
    return apiClient<Venue[]>('/venues/admin/all');
  },

  createVenue: async (data: { name: string; code: string }): Promise<Venue> => {
    return apiClient<Venue>('/venues/admin', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateVenue: async (id: string, data: { name: string }): Promise<Venue> => {
    return apiClient<Venue>(`/venues/admin/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  toggleVenueStatus: async (id: string, isActive: boolean): Promise<Venue> => {
    return apiClient<Venue>(`/venues/admin/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
  },

  deleteVenue: async (id: string): Promise<void> => {
    await apiClient(`/venues/admin/${id}`, {
      method: 'DELETE',
    });
  },
};

