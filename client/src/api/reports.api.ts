import { apiClient } from './client.js';

export interface ReportFilterParams {
  from?: string;
  to?: string;
  departmentId?: string;
  venueId?: string;
  status?: string;
}

export const reportsApi = {
  getReportRecords: async (params: ReportFilterParams & { page?: number; limit?: number }): Promise<any> => {
    const query = new URLSearchParams();
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);
    if (params.departmentId) query.set('departmentId', params.departmentId);
    if (params.venueId) query.set('venueId', params.venueId);
    if (params.status) query.set('status', params.status);
    if (params.page) query.set('page', params.page.toString());
    if (params.limit) query.set('limit', params.limit.toString());

    return apiClient(`/admin/reports?${query.toString()}`);
  },

  downloadReport: async (params: ReportFilterParams, format: 'xlsx' | 'csv'): Promise<void> => {
    const query = new URLSearchParams();
    query.set('format', format);
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);
    if (params.departmentId) query.set('departmentId', params.departmentId);
    if (params.venueId) query.set('venueId', params.venueId);
    if (params.status) query.set('status', params.status);

    const blob = await apiClient<Blob>(`/admin/reports/export?${query.toString()}`);

    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    a.download = `auditorium_report_${dateStr}.${format}`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },
};

