export const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Kolkata';

export const SLOTS = [
  {
    id: 'SLOT_1',
    label: '09:00 AM - 11:00 AM',
    startTime: '09:00',
    endTime: '11:00',
    durationHours: 2,
  },
  {
    id: 'SLOT_2',
    label: '11:00 AM - 01:00 PM',
    startTime: '11:00',
    endTime: '13:00',
    durationHours: 2,
  },
  {
    id: 'SLOT_3',
    label: '01:00 PM - 05:00 PM',
    startTime: '13:00',
    endTime: '17:00',
    durationHours: 4,
  },
] as const;

export type SlotId = (typeof SLOTS)[number]['id'];

export const DEFAULT_VENUES = [
  { name: 'Main Auditorium', code: 'AUD' },
  { name: 'SJB Hall 1', code: 'SJB1' },
  { name: 'SJB Hall 2', code: 'SJB2' },
  { name: 'Conference Room', code: 'CONF' },
  { name: 'Placement Room', code: 'PLACE' },
  { name: 'MBA Seminar Hall', code: 'MBA_HALL' },
  { name: 'Digital Library Interactive Hall', code: 'LIB_HALL' },
  { name: 'Incubation & Innovation Lab', code: 'INCUB_LAB' },
  { name: 'Open Air Amphitheatre', code: 'AMPHI' },
  { name: 'Board of Governors Syndicate Room', code: 'SYND_ROOM' },
] as const;

export const DEFAULT_DEPARTMENTS = [
  { name: 'Information Science & Engineering', code: 'ISE', username: 'ise_dept' },
  { name: 'Computer Science & Engineering', code: 'CSE', username: 'cse_dept' },
  { name: 'Electronics & Communication', code: 'ECE', username: 'ece_dept' },
  { name: 'Mechanical Engineering', code: 'MECH', username: 'mech_dept' },
  { name: 'Civil Engineering', code: 'CIVIL', username: 'civil_dept' },
] as const;

export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  DEPARTMENT_USER: 'DEPARTMENT_USER',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

export const COOKIE_NAME = 'abs_session';

// Two-Factor Email OTP Configuration
export const OTP_EXPIRY_SECONDS = parseInt(process.env.OTP_EXPIRY_SECONDS || '300', 10); // 5 minutes
export const OTP_RESEND_COOLDOWN_SECONDS = 30;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_RESENDS = 3;

