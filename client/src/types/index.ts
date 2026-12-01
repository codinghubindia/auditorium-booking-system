export type UserRole = 'SUPER_ADMIN' | 'DEPARTMENT_USER';

export interface Department {
  id: string;
  name: string;
  code: string;
  isActive?: boolean;
  createdAt?: string;
  user?: {
    id: string;
    username: string;
    email?: string | null;
    isActive: boolean;
  } | null;
}

export interface User {
  id: string;
  username: string;
  email?: string | null;
  role: UserRole;
  isActive?: boolean;
  department: {
    id: string;
    name: string;
    code: string;
  } | null;
}

export interface Venue {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  totalBookings?: number;
  createdAt?: string;
  updatedAt?: string;
}

export type SlotId = 'SLOT_1' | 'SLOT_2' | 'SLOT_3' | 'ALL_DAY';

export interface SlotConfig {
  id: SlotId;
  label: string;
  duration: string;
}

export interface SlotBookingInfo {
  bookingId: string;
  reference: string;
  deptName: string;
  deptCode: string;
  purposeTitle: string;
  bookedBy: string;
  isOwner: boolean;
}

export interface DayBookingSummary {
  id: string;
  bookingReference: string;
  venueId: string;
  slotId: SlotId;
  slotLabel: string;
  branch: string;
  bookedBy: string;
  purposeTitle: string;
  deptName: string;
  deptCode: string;
  isOwner: boolean;
}

export interface VenueAvailability {
  id: string;
  name: string;
  code: string;
  availability: Record<SlotId, 'AVAILABLE' | 'BOOKED' | 'UNAVAILABLE'>;
  myBookings?: Record<string, { bookingId: string; reference: string; isOwner: boolean }>;
  slotBookings?: Record<SlotId, SlotBookingInfo | null>;
}

export interface AvailabilityData {
  date: string;
  slotsConfig: SlotConfig[];
  venues: VenueAvailability[];
  bookingsOfTheDay?: DayBookingSummary[];
}

export interface BookingPurpose {
  title: string;
  description: string;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED' | 'CANCELLATION_REQUESTED' | 'COMPLETED';

export interface DocumentAttachment {
  originalName: string;
  filename: string;
  mimeType: string;
  size: number;
  url: string;
  uploadedAt?: string;
}

export interface CancellationRequest {
  reason: string;
  requestedAt: string;
  requestedBy: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminRemarks?: string | null;
  processedAt?: string | null;
  processedBy?: string | null;
}

export interface Booking {
  id: string;
  bookingReference: string;
  bookingDate: string;
  slotId: SlotId;
  slotLabel: string;
  branch: string;
  bookedBy: string;
  contactPhone?: string;
  contactEmail?: string;
  purpose: BookingPurpose;
  documentAttachment?: DocumentAttachment | null;
  status: BookingStatus;
  cancellationRequest?: CancellationRequest | null;
  venue: {
    id: string;
    name: string;
    code: string;
  } | null;
  department: {
    id: string;
    name: string;
    code: string;
  } | null;
  createdAt: string;
  cancelledAt: string | null;
  cancellationReason?: string | null;
  cancelledBy?: { username: string; role: string } | null;
}

export interface DashboardSummary {
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  activeVenuesCount: number;
  activeDeptsCount: number;
}

export interface VenueUtilization {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  confirmedCount: number;
}

export interface UpcomingReservation {
  id: string;
  bookingReference: string;
  bookingDate: string;
  slotId: SlotId;
  slotLabel: string;
  venueName: string;
  venueCode: string;
  deptName: string;
  deptCode: string;
  purposeTitle: string;
  bookedBy: string;
}

export interface AuditLog {
  id: string;
  actorId: string | null;
  actorRole: string;
  action: string;
  entityType: string;
  details: Record<string, any>;
  createdAt: string;
}

export interface AdminDashboardData {
  summary: DashboardSummary;
  venueUtilization: VenueUtilization[];
  upcomingBookings: UpcomingReservation[];
  recentLogs: AuditLog[];
}

