import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDateIST(dateStr: string): string {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-');
  const dateObj = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  return dateObj.toLocaleDateString('en-IN', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function getTodayIST(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function getDocumentUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
    return rawUrl;
  }
  const apiUrl = import.meta.env.VITE_API_URL;
  if (apiUrl) {
    try {
      const serverOrigin = new URL(apiUrl).origin;
      return `${serverOrigin}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
    } catch {
      const serverOrigin = apiUrl.replace(/\/api\/?$/, '');
      return `${serverOrigin}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
    }
  }
  return rawUrl;
}


