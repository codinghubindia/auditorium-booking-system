import { SLOTS } from '../config/constants.js';

interface BookingEmailData {
  bookingReference: string;
  bookingDate: string;
  slotId: string;
  slotIds?: string[];
  bookedBy: string;
  branch: string;
  contactPhone?: string;
  contactEmail?: string;
  purpose: {
    title: string;
    description: string;
  };
}

interface VenueEmailData {
  name: string;
  code?: string;
  location?: string;
  capacity?: number;
}

function getSlotLabel(slotId: string, slotIds?: string[]): string {
  if (slotIds && slotIds.length > 0) {
    if (slotIds.length === 3) {
      return 'Full Operational Day (09:00 AM - 05:00 PM)';
    }
    return slotIds
      .map((s) => {
        const slot = SLOTS.find((item) => item.id === s);
        const slotNum = s.replace('SLOT_', 'Slot ');
        return slot ? `${slotNum} (${slot.label})` : s;
      })
      .join(' + ');
  }
  if (slotId === 'ALL_DAY') {
    return 'Full Operational Day (09:00 AM - 05:00 PM)';
  }
  const slot = SLOTS.find((s) => s.id === slotId);
  const slotNum = slotId.replace('SLOT_', 'Slot ');
  return slot ? `${slotNum} (${slot.label})` : slotId;
}

function getHeaderHtml(title: string, subtitle: string): string {
  return `
    <div style="background-color: #003087; padding: 28px 24px; text-align: center; border-radius: 12px 12px 0 0;">
      <div style="color: #D4A017; font-size: 11px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 6px;">
        Global Academy of Technology &bull; Bengaluru
      </div>
      <h1 style="color: #ffffff; font-size: 22px; font-weight: 800; margin: 0; letter-spacing: -0.5px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
        GAT VenueDesk
      </h1>
      <p style="color: #cbd5e1; font-size: 13px; margin: 6px 0 0 0; font-weight: 500;">
        ${subtitle}
      </p>
    </div>
    <div style="height: 4px; background: linear-gradient(90deg, #003087 0%, #D4A017 50%, #003087 100%);"></div>
  `;
}

function getFooterHtml(): string {
  return `
    <div style="background-color: #f8fafc; padding: 20px 24px; text-align: center; border-radius: 0 0 12px 12px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; line-height: 1.6;">
      <p style="margin: 0 0 4px 0; font-weight: 600; color: #003087;">
        Global Academy of Technology &bull; Auditorium & Venue Management
      </p>
      <p style="margin: 0;">
        Ideal Homes Township, Rajarajeshwarinagar, Bengaluru, Karnataka 560098
      </p>
      <p style="margin: 6px 0 0 0; font-size: 11px; color: #94a3b8;">
        This is an automated institutional notification from GAT VenueDesk. Please do not reply directly to this email.
      </p>
    </div>
  `;
}

/**
 * 1. Booking Confirmation Email (Sent to Organizer / contactEmail)
 */
export function getBookingConfirmationEmail(booking: BookingEmailData, venue: VenueEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const slotText = getSlotLabel(booking.slotId, booking.slotIds);
  const subject = `[Confirmed] Venue Reservation: ${venue.name} (${booking.bookingReference})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 20px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 16px rgba(0, 48, 135, 0.08); overflow: hidden; border: 1px solid #e2e8f0;">
    ${getHeaderHtml('Reservation Confirmed', 'Official Institutional Venue Reservation')}

    <div style="padding: 28px 24px;">
      <div style="display: inline-block; background-color: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 9999px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 16px;">
        &bull; Booking Confirmed
      </div>

      <h2 style="color: #0f172a; font-size: 18px; font-weight: 700; margin: 0 0 12px 0;">
        Dear ${booking.bookedBy},
      </h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
        Your venue reservation for <strong>${venue.name}</strong> has been successfully confirmed. The event details have been officially logged in the campus schedule.
      </p>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr>
            <td style="padding: 6px 0; color: #64748b; width: 140px; font-weight: 600;">Booking Ref:</td>
            <td style="padding: 6px 0; color: #003087; font-weight: 800; font-family: monospace; font-size: 14px;">${booking.bookingReference}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Venue:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${venue.name}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Reservation Date:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${booking.bookingDate}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Operational Slot:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${slotText}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Department / Branch:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${booking.branch}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Event Title:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${booking.purpose.title}</td>
          </tr>
          ${
            booking.contactPhone
              ? `<tr><td style="padding: 6px 0; color: #64748b; font-weight: 600;">Contact Phone:</td><td style="padding: 6px 0; color: #0f172a;">${booking.contactPhone}</td></tr>`
              : ''
          }
        </table>
      </div>

      <div style="background-color: #eff6ff; border-left: 4px solid #003087; padding: 12px 16px; border-radius: 4px; margin-bottom: 24px;">
        <p style="margin: 0; font-size: 12px; color: #1e3a8a; line-height: 1.5;">
          <strong>Calendar Invitation Attached:</strong> An official iCalendar (.ics) invite is attached. You can open it to automatically sync this venue booking to your Google Calendar or Outlook.
        </p>
      </div>

      <p style="color: #64748b; font-size: 12px; line-height: 1.5; margin: 0;">
        If you need to make adjustments or release this slot prior to the event date, please coordinate with the institutional venue administrator.
      </p>
    </div>

    ${getFooterHtml()}
  </div>
</body>
</html>
  `;

  const text = `
GAT VenueDesk — Booking Confirmed
=========================================
Booking Reference: ${booking.bookingReference}
Venue: ${venue.name}
Date: ${booking.bookingDate}
Slot: ${slotText}
Booked By: ${booking.bookedBy} (${booking.branch})
Event Title: ${booking.purpose.title}
Purpose: ${booking.purpose.description}

An official .ics calendar file is attached for 1-click addition to Google Calendar and Outlook.
Global Academy of Technology, Bengaluru
  `.trim();

  return { subject, html, text };
}

/**
 * 2. Booking Cancellation Email (Sent to Organizer / contactEmail)
 */
export function getBookingCancellationEmail(
  booking: BookingEmailData,
  venue: VenueEmailData,
  reason: string,
  cancelledByUsername?: string
): { subject: string; html: string; text: string } {
  const slotText = getSlotLabel(booking.slotId, booking.slotIds);
  const subject = `[Cancelled] Venue Reservation Released: ${venue.name} (${booking.bookingReference})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 20px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 16px rgba(0, 48, 135, 0.08); overflow: hidden; border: 1px solid #e2e8f0;">
    ${getHeaderHtml('Reservation Cancelled', 'Notice of Venue Slot Release')}

    <div style="padding: 28px 24px;">
      <div style="display: inline-block; background-color: #fef2f2; border: 1px solid #fecaca; color: #991b1b; font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 9999px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 16px;">
        &bull; Reservation Cancelled
      </div>

      <h2 style="color: #0f172a; font-size: 18px; font-weight: 700; margin: 0 0 12px 0;">
        Dear ${booking.bookedBy},
      </h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
        Please be informed that the venue reservation for <strong>${venue.name}</strong> on <strong>${booking.bookingDate}</strong> has been cancelled and the slot released back into the institutional pool.
      </p>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr>
            <td style="padding: 6px 0; color: #64748b; width: 140px; font-weight: 600;">Booking Ref:</td>
            <td style="padding: 6px 0; color: #003087; font-weight: 800; font-family: monospace; font-size: 14px;">${booking.bookingReference}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Venue:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${venue.name}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Date & Slot:</td>
            <td style="padding: 6px 0; color: #0f172a;">${booking.bookingDate} (${slotText})</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Event Title:</td>
            <td style="padding: 6px 0; color: #0f172a;">${booking.purpose.title}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #991b1b; font-weight: 700;">Cancellation Reason:</td>
            <td style="padding: 6px 0; color: #991b1b; font-weight: 600;">${reason || 'Cancelled by administrator'}</td>
          </tr>
          ${
            cancelledByUsername
              ? `<tr><td style="padding: 6px 0; color: #64748b; font-weight: 600;">Cancelled By:</td><td style="padding: 6px 0; color: #0f172a;">@${cancelledByUsername}</td></tr>`
              : ''
          }
        </table>
      </div>

      <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin: 0;">
        If this was done in error or you wish to schedule an alternate hall or date, please visit the <a href="https://gat.ac.in" style="color: #003087; font-weight: 600; text-decoration: underline;">GAT VenueDesk Portal</a>.
      </p>
    </div>

    ${getFooterHtml()}
  </div>
</body>
</html>
  `;

  const text = `
GAT VenueDesk — Booking Cancelled
=========================================
Booking Reference: ${booking.bookingReference}
Venue: ${venue.name}
Date: ${booking.bookingDate} (${slotText})
Event: ${booking.purpose.title}
Reason: ${reason || 'Cancelled by administrator'}
Cancelled By: ${cancelledByUsername || 'Campus Administrator'}

The venue slot has been released back to campus availability.
Global Academy of Technology, Bengaluru
  `.trim();

  return { subject, html, text };
}

/**
 * 3. Administrative Alert Email (Sent to campus admins on new reservations)
 */
export function getAdminAlertEmail(booking: BookingEmailData, venue: VenueEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const slotText = getSlotLabel(booking.slotId, booking.slotIds);
  const subject = `[Admin Alert] New Reservation: ${venue.name} by ${booking.branch} (${booking.bookingReference})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 20px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 16px rgba(0, 48, 135, 0.08); overflow: hidden; border: 1px solid #e2e8f0;">
    ${getHeaderHtml('Campus Venue Activity Alert', 'Administrator Activity Notification')}

    <div style="padding: 28px 24px;">
      <h2 style="color: #003087; font-size: 18px; font-weight: 700; margin: 0 0 12px 0;">
        New Venue Reservation Logged
      </h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
        A new booking reservation has been successfully placed on the GAT VenueDesk system:
      </p>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr>
            <td style="padding: 6px 0; color: #64748b; width: 140px; font-weight: 600;">Reference Code:</td>
            <td style="padding: 6px 0; color: #003087; font-weight: 800; font-family: monospace;">${booking.bookingReference}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Facility:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${venue.name}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Date:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${booking.bookingDate}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Slot:</td>
            <td style="padding: 6px 0; color: #0f172a;">${slotText}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Department:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${booking.branch}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Organizer:</td>
            <td style="padding: 6px 0; color: #0f172a;">${booking.bookedBy} (${booking.contactEmail || 'No email'})</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Event Title:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${booking.purpose.title}</td>
          </tr>
        </table>
      </div>
    </div>

    ${getFooterHtml()}
  </div>
</body>
</html>
  `.trim();

  const text = `
GAT VenueDesk — Admin Alert: New Reservation
============================================
Ref: ${booking.bookingReference}
Venue: ${venue.name}
Date: ${booking.bookingDate} (${slotText})
Department: ${booking.branch}
Booked By: ${booking.bookedBy} (${booking.contactEmail || 'N/A'})
Event Title: ${booking.purpose.title}
Global Academy of Technology, Bengaluru
  `.trim();

  return { subject, html, text };
}

/**
 * 4. Administrative Cancellation Alert Email (Sent to campus admins on cancellations)
 */
export function getAdminCancellationAlertEmail(
  booking: BookingEmailData,
  venue: VenueEmailData,
  reason: string,
  cancelledBy?: string
): { subject: string; html: string; text: string } {
  const slotText = getSlotLabel(booking.slotId, booking.slotIds);
  const subject = `[Admin Alert] Reservation Cancelled: ${venue.name} (${booking.bookingReference})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 20px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 16px rgba(0, 48, 135, 0.08); overflow: hidden; border: 1px solid #e2e8f0;">
    ${getHeaderHtml('Campus Venue Cancellation Alert', 'Administrator Activity Notification')}

    <div style="padding: 28px 24px;">
      <div style="display: inline-block; background-color: #fee2e2; color: #991b1b; padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px;">
        Reservation Cancelled
      </div>
      <h2 style="color: #991b1b; font-size: 18px; font-weight: 700; margin: 0 0 12px 0;">
        Venue Slot Released
      </h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
        A venue reservation on GAT VenueDesk has been cancelled and the slot is now open for reassignment:
      </p>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr>
            <td style="padding: 6px 0; color: #64748b; width: 140px; font-weight: 600;">Reference Code:</td>
            <td style="padding: 6px 0; color: #003087; font-weight: 800; font-family: monospace;">${booking.bookingReference}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Facility:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${venue.name}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Date:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${booking.bookingDate}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Slot:</td>
            <td style="padding: 6px 0; color: #0f172a;">${slotText}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Department:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${booking.branch}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Organizer:</td>
            <td style="padding: 6px 0; color: #0f172a;">${booking.bookedBy} (${booking.contactEmail || 'No email'})</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Cancelled By:</td>
            <td style="padding: 6px 0; color: #991b1b; font-weight: 700;">${cancelledBy || 'Administrator'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Cancellation Reason:</td>
            <td style="padding: 6px 0; color: #0f172a;">${reason}</td>
          </tr>
        </table>
      </div>
    </div>

    ${getFooterHtml()}
  </div>
</body>
</html>
  `.trim();

  const text = `
GAT VenueDesk — Admin Alert: Reservation Cancelled
=================================================
Ref: ${booking.bookingReference}
Venue: ${venue.name}
Date: ${booking.bookingDate} (${slotText})
Department: ${booking.branch}
Booked By: ${booking.bookedBy} (${booking.contactEmail || 'N/A'})
Cancelled By: ${cancelledBy || 'Administrator'}
Cancellation Reason: ${reason}
Global Academy of Technology, Bengaluru
  `.trim();

  return { subject, html, text };
}
