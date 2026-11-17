import { SLOTS } from '../config/constants.js';

interface CalendarEventBooking {
  bookingReference: string;
  bookingDate: string; // YYYY-MM-DD
  slotId: string;
  bookedBy: string;
  branch: string;
  purpose: {
    title: string;
    description: string;
  };
}

interface CalendarEventVenue {
  name: string;
  code?: string;
  location?: string;
  capacity?: number;
}

export function generateIcsCalendarInvite(
  booking: CalendarEventBooking,
  venue: CalendarEventVenue,
  status: 'CONFIRMED' | 'CANCELLED' = 'CONFIRMED'
): { filename: string; content: string; contentType: string } {
  // Determine start/end hours and minutes in IST (Asia/Kolkata)
  let startHour = 9;
  let startMinute = 0;
  let endHour = 17;
  let endMinute = 0;
  let slotLabel = 'Full Operational Day (09:00 AM - 05:00 PM)';

  if (booking.slotId !== 'ALL_DAY') {
    const slotDef = SLOTS.find((s) => s.id === booking.slotId);
    if (slotDef) {
      slotLabel = slotDef.label;
      const [sh, sm] = slotDef.startTime.split(':').map(Number);
      const [eh, em] = slotDef.endTime.split(':').map(Number);
      startHour = sh;
      startMinute = sm;
      endHour = eh;
      endMinute = em;
    }
  }

  // Parse YYYY-MM-DD
  const [year, month, day] = booking.bookingDate.split('-').map(Number);

  // Convert IST (UTC+05:30) to UTC Date
  // month - 1 because JS Date month is 0-indexed
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const startUtc = new Date(Date.UTC(year, month - 1, day, startHour, startMinute) - istOffsetMs);
  const endUtc = new Date(Date.UTC(year, month - 1, day, endHour, endMinute) - istOffsetMs);

  const formatUtc = (d: Date): string => {
    return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  };

  const dtStamp = formatUtc(new Date());
  const dtStart = formatUtc(startUtc);
  const dtEnd = formatUtc(endUtc);
  const uid = `${booking.bookingReference}@gat.ac.in`;

  const escapeIcs = (str: string): string => {
    return str
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\n/g, '\\n');
  };

  const summary = escapeIcs(`[GAT VenueDesk] ${booking.purpose.title} — ${venue.name}`);
  const location = escapeIcs(`${venue.name}, Global Academy of Technology, Bengaluru`);
  const description = escapeIcs(
    `Booking Ref: ${booking.bookingReference}\n` +
      `Venue: ${venue.name}\n` +
      `Time Slot: ${slotLabel}\n` +
      `Booked By: ${booking.bookedBy} (${booking.branch})\n` +
      `Purpose: ${booking.purpose.description}\n\n` +
      `Campus Venue Reservation Portal — Global Academy of Technology`
  );

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Global Academy of Technology//GAT VenueDesk//EN',
    'CALSCALE:GREGORIAN',
    status === 'CANCELLED' ? 'METHOD:CANCEL' : 'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${location}`,
    status === 'CANCELLED' ? 'STATUS:CANCELLED' : 'STATUS:CONFIRMED',
    'ORGANIZER;CN=GAT VenueDesk:mailto:venuedesk@gat.ac.in',
    'TRANSP:OPAQUE',
    'SEQUENCE:0',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const content = icsLines.join('\r\n');

  return {
    filename: `${booking.bookingReference}.ics`,
    content,
    contentType: 'text/calendar; charset=utf-8; method=REQUEST',
  };
}
