const BASE_URL = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  code: string;
  details?: any;
  status: number;

  constructor(message: string, code = 'API_ERROR', status = 500, details?: any) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function apiClient<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = endpoint.startsWith('http')
    ? endpoint
    : `${BASE_URL.replace(/\/$/, '')}/${endpoint.replace(/^\//, '')}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  // Support token fallback for cross-origin deployments
  const token = localStorage.getItem('abs_token');
  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutMs = 15000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const signal = options.signal || controller.signal;

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      signal,
      headers,
      credentials: 'include', // Transmit cookies automatically
    });
  } catch (err: any) {
    if (err.name === 'AbortError') {
      throw new ApiError('Network request timed out. Please verify your connection.', 'TIMEOUT', 408);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  // Handle binary downloads (e.g. xlsx, csv)
  const contentType = response.headers.get('content-type') || '';
  if (
    contentType.includes('application/vnd.openxmlformats') ||
    contentType.includes('spreadsheetml') ||
    contentType.includes('application/octet-stream') ||
    contentType.includes('text/csv')
  ) {
    if (!response.ok) {
      throw new ApiError('Failed to generate export file', 'EXPORT_FAILED', response.status);
    }
    return (await response.blob()) as unknown as T;
  }

  let data: any = {};
  try {
    data = await response.json();
  } catch {
    // If response is not JSON
    data = { success: response.ok };
  }

  if (!response.ok || data.success === false) {
    const errorInfo = data.error || {};
    throw new ApiError(
      errorInfo.message || 'An unexpected error occurred',
      errorInfo.code || 'UNKNOWN_ERROR',
      response.status,
      errorInfo.details
    );
  }

  return data.data !== undefined ? data.data : data;
}

