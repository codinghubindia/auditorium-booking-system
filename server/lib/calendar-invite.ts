import { SLOTS } from '../config/constants.js';

interface CalendarEventBooking {
  bookingReference: string;
  bookingDate: string; // YYYY-MM-DD
  slotId: string;
  slotIds?: string[];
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

  const activeSlotIds = booking.slotIds && booking.slotIds.length > 0
    ? booking.slotIds
    : (booking.slotId === 'ALL_DAY' ? ['SLOT_1', 'SLOT_2', 'SLOT_3'] : [booking.slotId]);

  if (activeSlotIds.length === 3) {
    slotLabel = 'Full Operational Day (09:00 AM - 05:00 PM)';
    startHour = 9;
    startMinute = 0;
    endHour = 17;
    endMinute = 0;
  } else if (activeSlotIds.length === 1 && activeSlotIds[0] !== 'ALL_DAY') {
    const slotDef = SLOTS.find((s) => s.id === activeSlotIds[0]);
    if (slotDef) {
      slotLabel = slotDef.label;
      const [sh, sm] = slotDef.startTime.split(':').map(Number);
      const [eh, em] = slotDef.endTime.split(':').map(Number);
      startHour = sh;
      startMinute = sm;
      endHour = eh;
      endMinute = em;
    }
  } else if (activeSlotIds.length > 1) {
    const defs = activeSlotIds
      .map((id) => SLOTS.find((s) => s.id === id))
      .filter(Boolean) as (typeof SLOTS)[number][];

    if (defs.length > 0) {
      slotLabel = defs
        .map((d) => {
          const slotNum = d.id.replace('SLOT_', 'Slot ');
          return `${slotNum} (${d.label})`;
        })
        .join(' + ');

      let minStartMinutes = 24 * 60;
      let maxEndMinutes = 0;

      for (const d of defs) {
        const [sh, sm] = d.startTime.split(':').map(Number);
        const [eh, em] = d.endTime.split(':').map(Number);
        const startTotal = sh * 60 + sm;
        const endTotal = eh * 60 + em;
        if (startTotal < minStartMinutes) minStartMinutes = startTotal;
        if (endTotal > maxEndMinutes) maxEndMinutes = endTotal;
      }

      startHour = Math.floor(minStartMinutes / 60);
      startMinute = minStartMinutes % 60;
      endHour = Math.floor(maxEndMinutes / 60);
      endMinute = maxEndMinutes % 60;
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
