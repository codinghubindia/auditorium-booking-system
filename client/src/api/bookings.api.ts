import { apiClient } from './client.js';
import { Booking, DocumentAttachment } from '../types/index.js';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

export interface CreateBookingInput {
  venueId: string;
  bookingDate: string;
  slotId?: 'SLOT_1' | 'SLOT_2' | 'SLOT_3' | 'ALL_DAY';
  slotIds?: Array<'SLOT_1' | 'SLOT_2' | 'SLOT_3'>;
  branch: string;
  bookedBy: string;
  contactPhone: string;
  contactEmail: string;
  departmentId?: string;
  purpose: {
    title: string;
    description: string;
  };
  documentAttachment: DocumentAttachment;
}

export interface BookingsResponse {
  bookings: Booking[];
  pagination: {
    page: number;
    limit: number;
    totalCount: number;
    totalPages: number;
  };
}

export const bookingsApi = {
  uploadDocument: async (file: File, deptCode?: string): Promise<DocumentAttachment> => {
    const formData = new FormData();
    formData.append('file', file);

    const url = `${BASE_URL.replace(/\/$/, '')}/upload/document${deptCode ? `?deptCode=${encodeURIComponent(deptCode)}` : ''}`;
    const headers: Record<string, string> = {};
    if (deptCode) {
      headers['X-Department-Code'] = deptCode;
    }
    const token = localStorage.getItem('abs_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      method: 'POST',
      body: formData,
      headers,
      credentials: 'include',
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data?.error?.message || 'Failed to upload document. Please ensure valid PNG, JPG, or PDF file under 10 MB.');
    }
    return data.data;
  },

  createBooking: async (input: CreateBookingInput): Promise<Booking> => {
    return apiClient<Booking>('/bookings', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  getBookings: async (params: {
    page?: number;
    limit?: number;
    status?: string;
    venueId?: string;
    departmentId?: string;
    from?: string;
    to?: string;
  } = {}): Promise<BookingsResponse> => {
    const query = new URLSearchParams();
    if (params.page) query.set('page', params.page.toString());
    if (params.limit) query.set('limit', params.limit.toString());
    if (params.status) query.set('status', params.status);
    if (params.venueId) query.set('venueId', params.venueId);
    if (params.departmentId) query.set('departmentId', params.departmentId);
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);

    return apiClient<BookingsResponse>(`/bookings?${query.toString()}`);
  },

  getBookingById: async (id: string): Promise<Booking> => {
    return apiClient<Booking>(`/bookings/${id}`);
  },

  requestCancellation: async (id: string, reason: string): Promise<{ id: string; status: string }> => {
    return apiClient<{ id: string; status: string }>(`/bookings/${id}/request-cancellation`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
  },

  approveCancellation: async (id: string): Promise<{ id: string; status: string }> => {
    return apiClient<{ id: string; status: string }>(`/bookings/${id}/approve-cancellation`, {
      method: 'PATCH',
    });
  },

  rejectCancellation: async (id: string, adminRemarks: string): Promise<{ id: string; status: string }> => {
    return apiClient<{ id: string; status: string }>(`/bookings/${id}/reject-cancellation`, {
      method: 'PATCH',
      body: JSON.stringify({ adminRemarks }),
    });
  },

  cancelBooking: async (id: string, reason?: string): Promise<{ id: string; status: string }> => {
    return apiClient<{ id: string; status: string }>(`/bookings/${id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
  },
};

