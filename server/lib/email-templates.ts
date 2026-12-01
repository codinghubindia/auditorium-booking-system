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

/**
 * Common Animation Styles and Responsive Email CSS
 */
const EMAIL_HEAD_STYLES = `
  <style>
    @keyframes shimmerBar {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    @keyframes pulseGlowGreen {
      0% { transform: scale(0.96); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
      70% { transform: scale(1.04); box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); }
      100% { transform: scale(0.96); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
    }
    @keyframes pulseGlowRed {
      0% { transform: scale(0.96); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
      70% { transform: scale(1.04); box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
      100% { transform: scale(0.96); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
    }
    @keyframes pulseGlowBlue {
      0% { transform: scale(0.96); box-shadow: 0 0 0 0 rgba(0, 48, 135, 0.6); }
      70% { transform: scale(1.04); box-shadow: 0 0 0 8px rgba(0, 48, 135, 0); }
      100% { transform: scale(0.96); box-shadow: 0 0 0 0 rgba(0, 48, 135, 0); }
    }
    @keyframes pulseGlowAmber {
      0% { transform: scale(0.96); box-shadow: 0 0 0 0 rgba(217, 119, 6, 0.7); }
      70% { transform: scale(1.04); box-shadow: 0 0 0 8px rgba(217, 119, 6, 0); }
      100% { transform: scale(0.96); box-shadow: 0 0 0 0 rgba(217, 119, 6, 0); }
    }
    @keyframes floatCard {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-3px); }
    }
    .shimmer-accent {
      background: linear-gradient(90deg, #003087 0%, #D4A017 35%, #F59E0B 50%, #D4A017 65%, #003087 100%);
      background-size: 200% 100%;
      animation: shimmerBar 3.5s infinite linear;
    }
    .pulse-dot-green {
      animation: pulseGlowGreen 2s infinite ease-in-out;
    }
    .pulse-dot-red {
      animation: pulseGlowRed 2s infinite ease-in-out;
    }
    .pulse-dot-blue {
      animation: pulseGlowBlue 2s infinite ease-in-out;
    }
    .pulse-dot-amber {
      animation: pulseGlowAmber 2s infinite ease-in-out;
    }
    .floating-box {
      animation: floatCard 4s ease-in-out infinite;
    }
    .action-button:hover {
      background-color: #002570 !important;
      transform: translateY(-1px) !important;
      box-shadow: 0 6px 20px rgba(0, 48, 135, 0.3) !important;
    }
    @media only screen and (max-width: 600px) {
      .email-container { width: 100% !important; border-radius: 0 !important; }
      .header-content { padding: 24px 16px !important; }
      .body-content { padding: 20px 16px !important; }
      .ticket-grid td { display: block !important; width: 100% !important; padding: 4px 0 !important; }
    }
  </style>
`;

/**
 * Institutional Header with GAT Logo Tile and 2D Shimmer Gradient Bar
 */
function getHeaderHtml(subtitle: string): string {
  return `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background: linear-gradient(135deg, #001948 0%, #003087 60%, #0a3d91 100%); border-radius: 16px 16px 0 0; text-align: center;">
      <tr>
        <td class="header-content" style="padding: 32px 24px 24px 24px;" align="center">

          <!-- Official GAT Logo in Rounded High-Density Tile -->
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto 14px auto;">
            <tr>
              <td align="center" style="background-color: #ffffff; padding: 7px; border-radius: 16px; box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28), 0 0 0 2px #D4A017;">
                <img src="cid:gatlogo" alt="GAT Crest" width="56" height="56" style="display: block; width: 56px; height: 56px; object-fit: contain; border-radius: 10px;" />
              </td>
            </tr>
          </table>

          <!-- College Accreditation Banner -->
          <div style="color: #D4A017; font-size: 10px; font-weight: 800; letter-spacing: 2.2px; text-transform: uppercase; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Courier New', monospace; margin-bottom: 6px;">
            GLOBAL ACADEMY OF TECHNOLOGY &bull; BENGALURU
          </div>

          <!-- Application Brand Name -->
          <h1 style="color: #ffffff; font-size: 25px; font-weight: 900; margin: 0; letter-spacing: -0.5px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
            GAT <span style="color: #F8D068;">VenueDesk</span>
          </h1>

          <!-- Subtitle / Department Descriptor -->
          <p style="color: #cbd5e1; font-size: 13px; margin: 6px 0 0 0; font-weight: 500; letter-spacing: 0.3px;">
            ${subtitle}
          </p>
        </td>
      </tr>
    </table>

    <!-- 2D Animated Shimmer Accent Ribbon -->
    <div class="shimmer-accent" style="height: 5px; background: linear-gradient(90deg, #003087 0%, #D4A017 35%, #F59E0B 50%, #D4A017 65%, #003087 100%); background-size: 200% 100%;"></div>
  `;
}

/**
 * Institutional Footer with College Address & Verification Details
 */
function getFooterHtml(): string {
  return `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; border-radius: 0 0 16px 16px; text-align: center;">
      <tr>
        <td style="padding: 24px; font-size: 12px; color: #64748b; line-height: 1.6;">
          <p style="margin: 0 0 4px 0; font-weight: 700; color: #003087; font-size: 13px;">
            Global Academy of Technology &bull; Auditorium &amp; Venue Management
          </p>
          <p style="margin: 0 0 8px 0; color: #64748b;">
            Ideal Homes Township, Rajarajeshwarinagar, Bengaluru, Karnataka 560098
          </p>
          <div style="display: inline-block; padding: 4px 10px; background-color: #e2e8f0; border-radius: 6px; font-size: 11px; font-family: monospace; color: #475569; margin-top: 4px;">
            Official Automated Institutional Notification &bull; GAT VenueDesk
          </div>
          <p style="margin: 8px 0 0 0; font-size: 11px; color: #94a3b8;">
            Please do not reply directly to this mailbox. For queries or venue rescheduling, consult the institutional admin desk.
          </p>
        </td>
      </tr>
    </table>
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
  const subject = `[Confirmed] Venue Booking: ${venue.name} (${booking.bookingReference})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  ${EMAIL_HEAD_STYLES}
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div class="email-container" style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; box-shadow: 0 8px 30px rgba(0, 48, 135, 0.08); overflow: hidden; border: 1px solid #cbd5e1;">

    ${getHeaderHtml('Official Institutional Venue Booking')}

    <div class="body-content" style="padding: 28px 24px;">

      <!-- 2D Animated Status Badge -->
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin-bottom: 20px;">
        <tr>
          <td style="background-color: #ecfdf5; border: 1.5px solid #10b981; border-radius: 30px; padding: 6px 14px;">
            <table role="presentation" border="0" cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding-right: 8px;">
                  <!-- Dual SVG + CSS 2D Pulse Dot -->
                  <svg width="14" height="14" viewBox="0 0 14 14" style="vertical-align: middle; display: block;">
                    <circle cx="7" cy="7" r="5" fill="#10B981" class="pulse-dot-green">
                      <animate attributeName="r" values="4;6.5;4" dur="2s" repeatCount="indefinite"/>
                      <animate attributeName="opacity" values="1;0.4;1" dur="2s" repeatCount="indefinite"/>
                    </circle>
                    <circle cx="7" cy="7" r="3" fill="#ffffff" />
                  </svg>
                </td>
                <td style="font-size: 11px; font-weight: 800; color: #065f46; letter-spacing: 1.2px; text-transform: uppercase; font-family: monospace;">
                  BOOKING CONFIRMED &bull; CALENDAR LOGGED
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Salutation -->
      <h2 style="color: #003087; font-size: 20px; font-weight: 800; margin: 0 0 10px 0; letter-spacing: -0.3px;">
        Dear ${booking.bookedBy},
      </h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 22px 0;">
        Your venue booking for <strong>${venue.name}</strong> has been officially confirmed on GAT VenueDesk. The required operational slots have been secured and logged into the campus master schedule.
      </p>

      <!-- ── VIP Institutional Booking Ticket Card ── -->
      <div class="floating-box" style="background: #ffffff; border: 2px solid #e2e8f0; border-radius: 14px; overflow: hidden; margin-bottom: 24px; box-shadow: 0 4px 16px rgba(0, 48, 135, 0.05);">

        <!-- Ticket Header (Ref Code & Department) -->
        <div style="background-color: #f8fafc; border-bottom: 2px dashed #cbd5e1; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td align="left">
                <span style="font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #64748b; font-family: monospace;">Booking Reference:</span>
                <div style="font-family: 'Courier New', Courier, monospace; font-size: 16px; font-weight: 900; color: #003087; letter-spacing: 0.5px; margin-top: 2px;">
                  ${booking.bookingReference}
                </div>
              </td>
              <td align="right">
                <span style="display: inline-block; background-color: #003087; color: #F8D068; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 8px; font-family: monospace; border: 1px solid #D4A017;">
                  ${booking.branch}
                </span>
              </td>
            </tr>
          </table>
        </div>

        <!-- Ticket Body Details -->
        <div style="padding: 18px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" class="ticket-grid" style="font-size: 13px;">
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600; width: 140px;">Facility / Hall:</td>
              <td style="padding: 7px 0; color: #003087; font-weight: 800; font-size: 14px;">
                ${venue.name}
                ${venue.code ? `<span style="font-size: 11px; color: #64748b; font-weight: 500;">(${venue.code})</span>` : ''}
              </td>
            </tr>
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Booking Date:</td>
              <td style="padding: 7px 0; color: #0f172a; font-weight: 700; font-family: monospace;">
                ${booking.bookingDate}
              </td>
            </tr>
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Time Window(s):</td>
              <td style="padding: 7px 0; color: #0f172a; font-weight: 700;">
                <span style="background-color: #fffbeb; color: #92400e; padding: 3px 8px; border-radius: 6px; border: 1px solid #fde68a; font-family: monospace;">
                  ${slotText}
                </span>
              </td>
            </tr>
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Faculty In-Charge:</td>
              <td style="padding: 7px 0; color: #0f172a; font-weight: 600;">
                ${booking.bookedBy}
              </td>
            </tr>
            ${
              booking.contactPhone
                ? `<tr><td style="padding: 7px 0; color: #64748b; font-weight: 600;">Contact Phone:</td><td style="padding: 7px 0; color: #0f172a; font-family: monospace;">${booking.contactPhone}</td></tr>`
                : ''
            }
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Event Title:</td>
              <td style="padding: 7px 0; color: #003087; font-weight: 700;">
                ${booking.purpose.title}
              </td>
            </tr>
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600; vertical-align: top;">Overview / Scope:</td>
              <td style="padding: 7px 0; color: #334155; line-height: 1.5;">
                ${booking.purpose.description}
              </td>
            </tr>
          </table>
        </div>
      </div>

      <!-- Calendar Sync Callout -->
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f0f7ff; border: 1.5px solid #bfdbfe; border-left: 5px solid #003087; border-radius: 10px; margin-bottom: 22px;">
        <tr>
          <td style="padding: 14px 16px;">
            <div style="font-size: 13px; font-weight: 700; color: #003087; margin-bottom: 4px;">
              📅 Official Calendar Invite (.ics) Attached
            </div>
            <div style="font-size: 12px; color: #1e3a8a; line-height: 1.5;">
              Open or download the attached <strong>${booking.bookingReference}.ics</strong> file on your device to instantly synchronize this booking with Google Calendar, Microsoft Outlook, or Apple Calendar.
            </div>
          </td>
        </tr>
      </table>

      <!-- Prompt Notice -->
      <p style="color: #64748b; font-size: 12px; line-height: 1.6; margin: 0;">
        Need to make changes or release this venue? Coordinate with your department coordinator or the central venue administrator.
      </p>
    </div>

    ${getFooterHtml()}
  </div>
</body>
</html>
  `.trim();

  const text = `
GAT VenueDesk — Booking Confirmed
============================================================
Booking Reference: ${booking.bookingReference}
Venue: ${venue.name}
Booking Date: ${booking.bookingDate}
Time Window: ${slotText}
Department: ${booking.branch}
Faculty In-Charge: ${booking.bookedBy} (${booking.contactEmail || 'N/A'})
Event Title: ${booking.purpose.title}
Event Overview: ${booking.purpose.description}

An official .ics calendar file is attached for 1-click calendar addition.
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
  const subject = `[Cancelled] Venue Booking Released: ${venue.name} (${booking.bookingReference})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  ${EMAIL_HEAD_STYLES}
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div class="email-container" style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; box-shadow: 0 8px 30px rgba(0, 48, 135, 0.08); overflow: hidden; border: 1px solid #cbd5e1;">

    ${getHeaderHtml('Notice of Venue Slot Release')}

    <div class="body-content" style="padding: 28px 24px;">

      <!-- 2D Animated Cancellation Status Badge -->
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin-bottom: 20px;">
        <tr>
          <td style="background-color: #fef2f2; border: 1.5px solid #ef4444; border-radius: 30px; padding: 6px 14px;">
            <table role="presentation" border="0" cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding-right: 8px;">
                  <svg width="14" height="14" viewBox="0 0 14 14" style="vertical-align: middle; display: block;">
                    <circle cx="7" cy="7" r="5" fill="#EF4444" class="pulse-dot-red">
                      <animate attributeName="r" values="4;6.5;4" dur="2s" repeatCount="indefinite"/>
                      <animate attributeName="opacity" values="1;0.4;1" dur="2s" repeatCount="indefinite"/>
                    </circle>
                    <circle cx="7" cy="7" r="3" fill="#ffffff" />
                  </svg>
                </td>
                <td style="font-size: 11px; font-weight: 800; color: #991b1b; letter-spacing: 1.2px; text-transform: uppercase; font-family: monospace;">
                  BOOKING CANCELLED &bull; SLOT RELEASED
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Salutation -->
      <h2 style="color: #991b1b; font-size: 20px; font-weight: 800; margin: 0 0 10px 0; letter-spacing: -0.3px;">
        Dear ${booking.bookedBy},
      </h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 22px 0;">
        Please be informed that the venue booking for <strong>${venue.name}</strong> on <strong>${booking.bookingDate}</strong> has been cancelled and the slot has been returned to the campus availability matrix.
      </p>

      <!-- Ticket Card Breakdown -->
      <div style="background: #ffffff; border: 2px solid #fee2e2; border-radius: 14px; overflow: hidden; margin-bottom: 24px; box-shadow: 0 4px 16px rgba(153, 27, 27, 0.05);">
        <div style="background-color: #fff1f2; border-bottom: 2px dashed #fca5a5; padding: 14px 18px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td align="left">
                <span style="font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #991b1b; font-family: monospace;">Released Reference:</span>
                <div style="font-family: 'Courier New', Courier, monospace; font-size: 16px; font-weight: 900; color: #991b1b; letter-spacing: 0.5px; margin-top: 2px;">
                  ${booking.bookingReference}
                </div>
              </td>
              <td align="right">
                <span style="display: inline-block; background-color: #991b1b; color: #ffffff; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 8px; font-family: monospace;">
                  CANCELLED
                </span>
              </td>
            </tr>
          </table>
        </div>

        <div style="padding: 18px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600; width: 150px;">Facility:</td>
              <td style="padding: 7px 0; color: #0f172a; font-weight: 700;">${venue.name}</td>
            </tr>
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Date &amp; Time:</td>
              <td style="padding: 7px 0; color: #0f172a; font-weight: 600;">${booking.bookingDate} (${slotText})</td>
            </tr>
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Event Title:</td>
              <td style="padding: 7px 0; color: #0f172a; font-weight: 700;">${booking.purpose.title}</td>
            </tr>
            <tr>
              <td style="padding: 7px 0; color: #991b1b; font-weight: 700;">Cancellation Reason:</td>
              <td style="padding: 7px 0; color: #991b1b; font-weight: 700;">${reason || 'Cancelled by administrator'}</td>
            </tr>
            ${
              cancelledByUsername
                ? `<tr><td style="padding: 7px 0; color: #64748b; font-weight: 600;">Cancelled By:</td><td style="padding: 7px 0; color: #0f172a; font-family: monospace;">@${cancelledByUsername}</td></tr>`
                : ''
            }
          </table>
        </div>
      </div>

      <!-- Calendar Cancellation Note -->
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #fef2f2; border: 1.5px solid #fecaca; border-left: 5px solid #ef4444; border-radius: 10px; margin-bottom: 20px;">
        <tr>
          <td style="padding: 14px 16px;">
            <div style="font-size: 13px; font-weight: 700; color: #991b1b; margin-bottom: 4px;">
              Calendar Cancellation Attached
            </div>
            <div style="font-size: 12px; color: #7f1d1d; line-height: 1.5;">
              An updated cancellation event (.ics) is attached to automatically remove or mark this booking as cancelled in your Google Calendar or Outlook.
            </div>
          </td>
        </tr>
      </table>

      <p style="color: #64748b; font-size: 12px; line-height: 1.6; margin: 0;">
        If you wish to schedule an alternative date or facility, please visit the GAT VenueDesk system.
      </p>
    </div>

    ${getFooterHtml()}
  </div>
</body>
</html>
  `.trim();

  const text = `
GAT VenueDesk — Booking Cancelled
============================================================
Booking Reference: ${booking.bookingReference}
Venue: ${venue.name}
Date & Slot: ${booking.bookingDate} (${slotText})
Department: ${booking.branch}
Event Title: ${booking.purpose.title}
Cancellation Reason: ${reason}
Cancelled By: ${cancelledByUsername || 'Administrator'}

An updated cancellation (.ics) is attached.
Global Academy of Technology, Bengaluru
  `.trim();

  return { subject, html, text };
}

/**
 * 3. Administrative Alert Email (Sent to campus admins on new bookings)
 */
export function getAdminAlertEmail(booking: BookingEmailData, venue: VenueEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const slotText = getSlotLabel(booking.slotId, booking.slotIds);
  const subject = `[Admin Alert] New Booking: ${venue.name} by ${booking.branch} (${booking.bookingReference})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  ${EMAIL_HEAD_STYLES}
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div class="email-container" style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; box-shadow: 0 8px 30px rgba(0, 48, 135, 0.08); overflow: hidden; border: 1px solid #cbd5e1;">

    ${getHeaderHtml('Administrator Executive Alert')}

    <div class="body-content" style="padding: 28px 24px;">

      <!-- 2D Animated Admin Badge -->
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin-bottom: 20px;">
        <tr>
          <td style="background-color: #eff6ff; border: 1.5px solid #003087; border-radius: 30px; padding: 6px 14px;">
            <table role="presentation" border="0" cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding-right: 8px;">
                  <svg width="14" height="14" viewBox="0 0 14 14" style="vertical-align: middle; display: block;">
                    <circle cx="7" cy="7" r="5" fill="#003087" class="pulse-dot-blue">
                      <animate attributeName="r" values="4;6.5;4" dur="2s" repeatCount="indefinite"/>
                      <animate attributeName="opacity" values="1;0.4;1" dur="2s" repeatCount="indefinite"/>
                    </circle>
                    <circle cx="7" cy="7" r="3" fill="#ffffff" />
                  </svg>
                </td>
                <td style="font-size: 11px; font-weight: 800; color: #003087; letter-spacing: 1.2px; text-transform: uppercase; font-family: monospace;">
                  ADMINISTRATIVE AUDIT NOTIFICATION
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <h2 style="color: #003087; font-size: 19px; font-weight: 800; margin: 0 0 10px 0;">
        New Venue Booking Placed
      </h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
        A new booking has been confirmed on GAT VenueDesk with the following schedule details:
      </p>

      <div style="background-color: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 22px;">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600; width: 140px;">Reference Code:</td>
            <td style="padding: 7px 0; color: #003087; font-weight: 800; font-family: monospace; font-size: 14px;">${booking.bookingReference}</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Facility:</td>
            <td style="padding: 7px 0; color: #0f172a; font-weight: 700;">${venue.name}</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Date:</td>
            <td style="padding: 7px 0; color: #0f172a; font-weight: 700; font-family: monospace;">${booking.bookingDate}</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Slot(s):</td>
            <td style="padding: 7px 0; color: #0f172a; font-weight: 600;">${slotText}</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Department:</td>
            <td style="padding: 7px 0; color: #0f172a; font-weight: 600;">${booking.branch}</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Organizer:</td>
            <td style="padding: 7px 0; color: #0f172a;">${booking.bookedBy} (${booking.contactEmail || 'No email'})</td>
          </tr>
          ${
            booking.contactPhone
              ? `<tr><td style="padding: 7px 0; color: #64748b; font-weight: 600;">Mobile:</td><td style="padding: 7px 0; color: #0f172a; font-family: monospace;">${booking.contactPhone}</td></tr>`
              : ''
          }
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Event Title:</td>
            <td style="padding: 7px 0; color: #003087; font-weight: 700;">${booking.purpose.title}</td>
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
GAT VenueDesk — Admin Alert: New Booking
============================================================
Reference: ${booking.bookingReference}
Facility: ${venue.name}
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
  const subject = `[Admin Alert] Booking Cancelled: ${venue.name} (${booking.bookingReference})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  ${EMAIL_HEAD_STYLES}
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div class="email-container" style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; box-shadow: 0 8px 30px rgba(0, 48, 135, 0.08); overflow: hidden; border: 1px solid #cbd5e1;">

    ${getHeaderHtml('Administrator Executive Alert')}

    <div class="body-content" style="padding: 28px 24px;">

      <!-- 2D Animated Admin Alert Badge -->
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin-bottom: 20px;">
        <tr>
          <td style="background-color: #fef2f2; border: 1.5px solid #ef4444; border-radius: 30px; padding: 6px 14px;">
            <table role="presentation" border="0" cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding-right: 8px;">
                  <svg width="14" height="14" viewBox="0 0 14 14" style="vertical-align: middle; display: block;">
                    <circle cx="7" cy="7" r="5" fill="#EF4444" class="pulse-dot-red">
                      <animate attributeName="r" values="4;6.5;4" dur="2s" repeatCount="indefinite"/>
                      <animate attributeName="opacity" values="1;0.4;1" dur="2s" repeatCount="indefinite"/>
                    </circle>
                    <circle cx="7" cy="7" r="3" fill="#ffffff" />
                  </svg>
                </td>
                <td style="font-size: 11px; font-weight: 800; color: #991b1b; letter-spacing: 1.2px; text-transform: uppercase; font-family: monospace;">
                  ADMIN ALERT &bull; VENUE SLOT RELEASED
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <h2 style="color: #991b1b; font-size: 19px; font-weight: 800; margin: 0 0 10px 0;">
        Booking Cancelled &amp; Slot Released
      </h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
        A venue booking on GAT VenueDesk has been cancelled. The time slot is now marked available in the schedule:
      </p>

      <div style="background-color: #fff1f2; border: 1.5px solid #fecaca; border-radius: 12px; padding: 18px; margin-bottom: 22px;">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600; width: 150px;">Booking Ref:</td>
            <td style="padding: 7px 0; color: #991b1b; font-weight: 800; font-family: monospace; font-size: 14px;">${booking.bookingReference}</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Facility:</td>
            <td style="padding: 7px 0; color: #0f172a; font-weight: 700;">${venue.name}</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Date &amp; Slot:</td>
            <td style="padding: 7px 0; color: #0f172a; font-weight: 600;">${booking.bookingDate} (${slotText})</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Department:</td>
            <td style="padding: 7px 0; color: #0f172a; font-weight: 600;">${booking.branch}</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Organizer:</td>
            <td style="padding: 7px 0; color: #0f172a;">${booking.bookedBy} (${booking.contactEmail || 'No email'})</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #991b1b; font-weight: 700;">Cancelled By:</td>
            <td style="padding: 7px 0; color: #991b1b; font-weight: 700;">${cancelledBy || 'Administrator'}</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #991b1b; font-weight: 700;">Cancellation Reason:</td>
            <td style="padding: 7px 0; color: #991b1b; font-weight: 700;">${reason}</td>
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
GAT VenueDesk — Admin Alert: Booking Cancelled
============================================================
Ref: ${booking.bookingReference}
Venue: ${venue.name}
Date & Slot: ${booking.bookingDate} (${slotText})
Department: ${booking.branch}
Booked By: ${booking.bookedBy} (${booking.contactEmail || 'N/A'})
Cancelled By: ${cancelledBy || 'Administrator'}
Cancellation Reason: ${reason}
Global Academy of Technology, Bengaluru
  `.trim();

  return { subject, html, text };
}

/**
 * 5. Administrative Cancellation Request Alert Email (Sent to campus admins when department requests cancellation)
 */
export function getAdminCancellationRequestAlertEmail(
  booking: BookingEmailData,
  venue: VenueEmailData,
  reason: string,
  requestedByUsername?: string
): { subject: string; html: string; text: string } {
  const slotText = getSlotLabel(booking.slotId, booking.slotIds);
  const subject = `[Action Required] Cancellation Request: ${venue.name} by ${booking.branch} (${booking.bookingReference})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  ${EMAIL_HEAD_STYLES}
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div class="email-container" style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; box-shadow: 0 8px 30px rgba(0, 48, 135, 0.08); overflow: hidden; border: 1px solid #cbd5e1;">

    ${getHeaderHtml('Administrator Executive Alert')}

    <div class="body-content" style="padding: 28px 24px;">

      <!-- 2D Animated Admin Badge -->
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin-bottom: 20px;">
        <tr>
          <td style="background-color: #fffbeb; border: 1.5px solid #d97706; border-radius: 30px; padding: 6px 14px;">
            <table role="presentation" border="0" cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding-right: 8px;">
                  <svg width="14" height="14" viewBox="0 0 14 14" style="vertical-align: middle; display: block;">
                    <circle cx="7" cy="7" r="5" fill="#d97706" class="pulse-dot-amber">
                      <animate attributeName="r" values="4;6.5;4" dur="2s" repeatCount="indefinite"/>
                      <animate attributeName="opacity" values="1;0.4;1" dur="2s" repeatCount="indefinite"/>
                    </circle>
                    <circle cx="7" cy="7" r="3" fill="#ffffff" />
                  </svg>
                </td>
                <td style="font-size: 11px; font-weight: 800; color: #92400e; letter-spacing: 1.2px; text-transform: uppercase; font-family: monospace;">
                  ACTION REQUIRED &bull; CANCELLATION REQUESTED
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <h2 style="color: #003087; font-size: 19px; font-weight: 800; margin: 0 0 10px 0;">
        Department Cancellation Request Received
      </h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
        A department user has submitted a formal cancellation request for the following venue booking. The venue slot is currently held pending your review and decision:
      </p>

      <div style="background-color: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 22px;">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600; width: 150px;">Reference Code:</td>
            <td style="padding: 7px 0; color: #003087; font-weight: 800; font-family: monospace; font-size: 14px;">${booking.bookingReference}</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Facility:</td>
            <td style="padding: 7px 0; color: #0f172a; font-weight: 700;">${venue.name}</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Date &amp; Slot:</td>
            <td style="padding: 7px 0; color: #0f172a; font-weight: 700; font-family: monospace;">${booking.bookingDate} (${slotText})</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Department:</td>
            <td style="padding: 7px 0; color: #0f172a; font-weight: 600;">${booking.branch}</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Requested By:</td>
            <td style="padding: 7px 0; color: #0f172a;">${booking.bookedBy} (@${requestedByUsername || 'faculty'})</td>
          </tr>
          <tr>
            <td style="padding: 7px 0; color: #92400e; font-weight: 700; vertical-align: top;">Submitted Reason:</td>
            <td style="padding: 7px 0; color: #92400e; font-weight: 700; line-height: 1.5;">${reason}</td>
          </tr>
        </table>
      </div>

      <p style="color: #64748b; font-size: 12px; line-height: 1.6; margin: 0;">
        Log into the GAT VenueDesk Master Schedule to approve (release slot) or reject (maintain booking) this cancellation request.
      </p>
    </div>

    ${getFooterHtml()}
  </div>
</body>
</html>
  `.trim();

  const text = `
GAT VenueDesk — Admin Alert: Cancellation Request
============================================================
Reference: ${booking.bookingReference}
Facility: ${venue.name}
Date & Slot: ${booking.bookingDate} (${slotText})
Department: ${booking.branch}
Requested By: ${booking.bookedBy} (@${requestedByUsername || 'faculty'})
Submitted Reason: ${reason}

Action required: Please review in the GAT VenueDesk Master Schedule.
Global Academy of Technology, Bengaluru
  `.trim();

  return { subject, html, text };
}

/**
 * 6. Cancellation Request Approved Email (Sent to Organizer / contactEmail when admin approves)
 */
export function getBookingCancellationApprovalEmail(
  booking: BookingEmailData,
  venue: VenueEmailData,
  reason: string,
  approvedByUsername?: string
): { subject: string; html: string; text: string } {
  const slotText = getSlotLabel(booking.slotId, booking.slotIds);
  const subject = `[Approved] Cancellation Request Approved: ${venue.name} (${booking.bookingReference})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  ${EMAIL_HEAD_STYLES}
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div class="email-container" style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; box-shadow: 0 8px 30px rgba(0, 48, 135, 0.08); overflow: hidden; border: 1px solid #cbd5e1;">

    ${getHeaderHtml('Notice of Cancellation Request Approval')}

    <div class="body-content" style="padding: 28px 24px;">

      <!-- 2D Animated Badge -->
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin-bottom: 20px;">
        <tr>
          <td style="background-color: #ecfdf5; border: 1.5px solid #10b981; border-radius: 30px; padding: 6px 14px;">
            <table role="presentation" border="0" cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding-right: 8px;">
                  <svg width="14" height="14" viewBox="0 0 14 14" style="vertical-align: middle; display: block;">
                    <circle cx="7" cy="7" r="5" fill="#10B981" class="pulse-dot-green">
                      <animate attributeName="r" values="4;6.5;4" dur="2s" repeatCount="indefinite"/>
                      <animate attributeName="opacity" values="1;0.4;1" dur="2s" repeatCount="indefinite"/>
                    </circle>
                    <circle cx="7" cy="7" r="3" fill="#ffffff" />
                  </svg>
                </td>
                <td style="font-size: 11px; font-weight: 800; color: #065f46; letter-spacing: 1.2px; text-transform: uppercase; font-family: monospace;">
                  CANCELLATION APPROVED &bull; SLOT RELEASED
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Salutation -->
      <h2 style="color: #003087; font-size: 20px; font-weight: 800; margin: 0 0 10px 0; letter-spacing: -0.3px;">
        Dear ${booking.bookedBy},
      </h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 22px 0;">
        Your cancellation request for venue booking <strong>${venue.name}</strong> on <strong>${booking.bookingDate}</strong> has been officially <strong>APPROVED</strong> by the Central Administration. The booking has been cancelled and the slot has been released back to the campus schedule.
      </p>

      <!-- Ticket Card Breakdown -->
      <div style="background: #ffffff; border: 2px solid #fee2e2; border-radius: 14px; overflow: hidden; margin-bottom: 24px; box-shadow: 0 4px 16px rgba(153, 27, 27, 0.05);">
        <div style="background-color: #fff1f2; border-bottom: 2px dashed #fca5a5; padding: 14px 18px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td align="left">
                <span style="font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #991b1b; font-family: monospace;">Released Reference:</span>
                <div style="font-family: 'Courier New', Courier, monospace; font-size: 16px; font-weight: 900; color: #991b1b; letter-spacing: 0.5px; margin-top: 2px;">
                  ${booking.bookingReference}
                </div>
              </td>
              <td align="right">
                <span style="display: inline-block; background-color: #991b1b; color: #ffffff; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 8px; font-family: monospace;">
                  CANCELLED
                </span>
              </td>
            </tr>
          </table>
        </div>

        <div style="padding: 18px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600; width: 150px;">Facility:</td>
              <td style="padding: 7px 0; color: #0f172a; font-weight: 700;">${venue.name}</td>
            </tr>
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Date &amp; Time:</td>
              <td style="padding: 7px 0; color: #0f172a; font-weight: 600;">${booking.bookingDate} (${slotText})</td>
            </tr>
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Event Title:</td>
              <td style="padding: 7px 0; color: #0f172a; font-weight: 700;">${booking.purpose.title}</td>
            </tr>
            <tr>
              <td style="padding: 7px 0; color: #991b1b; font-weight: 700; vertical-align: top;">Cancellation Reason:</td>
              <td style="padding: 7px 0; color: #991b1b; font-weight: 700; line-height: 1.5;">${reason || 'Approved by administrator'}</td>
            </tr>
            ${
              approvedByUsername
                ? `<tr><td style="padding: 7px 0; color: #64748b; font-weight: 600;">Approved By:</td><td style="padding: 7px 0; color: #0f172a; font-family: monospace;">@${approvedByUsername}</td></tr>`
                : ''
            }
          </table>
        </div>
      </div>

      <!-- Calendar Cancellation Note -->
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #fef2f2; border: 1.5px solid #fecaca; border-left: 5px solid #ef4444; border-radius: 10px; margin-bottom: 20px;">
        <tr>
          <td style="padding: 14px 16px;">
            <div style="font-size: 13px; font-weight: 700; color: #991b1b; margin-bottom: 4px;">
              Calendar Cancellation Attached
            </div>
            <div style="font-size: 12px; color: #7f1d1d; line-height: 1.5;">
              An updated cancellation event (.ics) is attached to automatically remove or mark this booking as cancelled in your Google Calendar or Outlook.
            </div>
          </td>
        </tr>
      </table>

      <p style="color: #64748b; font-size: 12px; line-height: 1.6; margin: 0;">
        If you wish to schedule an alternative date or facility, please visit the GAT VenueDesk system.
      </p>
    </div>

    ${getFooterHtml()}
  </div>
</body>
</html>
  `.trim();

  const text = `
GAT VenueDesk — Cancellation Request Approved
============================================================
Booking Reference: ${booking.bookingReference}
Venue: ${venue.name}
Date & Slot: ${booking.bookingDate} (${slotText})
Department: ${booking.branch}
Event Title: ${booking.purpose.title}
Cancellation Reason: ${reason}
Approved By: ${approvedByUsername || 'Central Administration'}

The booking is now cancelled and the venue slot has been released.
An updated calendar cancellation (.ics) is attached.
Global Academy of Technology, Bengaluru
  `.trim();

  return { subject, html, text };
}

/**
 * 7. Cancellation Request Rejected Email (Sent to Organizer / contactEmail when admin rejects)
 */
export function getBookingCancellationRejectionEmail(
  booking: BookingEmailData,
  venue: VenueEmailData,
  adminRemarks: string,
  departmentReason?: string,
  rejectedByUsername?: string
): { subject: string; html: string; text: string } {
  const slotText = getSlotLabel(booking.slotId, booking.slotIds);
  const subject = `[Notice] Cancellation Request Rejected: ${venue.name} (${booking.bookingReference})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  ${EMAIL_HEAD_STYLES}
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div class="email-container" style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; box-shadow: 0 8px 30px rgba(0, 48, 135, 0.08); overflow: hidden; border: 1px solid #cbd5e1;">

    ${getHeaderHtml('Notice of Cancellation Request Decision')}

    <div class="body-content" style="padding: 28px 24px;">

      <!-- 2D Animated Badge -->
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin-bottom: 20px;">
        <tr>
          <td style="background-color: #fffbeb; border: 1.5px solid #f59e0b; border-radius: 30px; padding: 6px 14px;">
            <table role="presentation" border="0" cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding-right: 8px;">
                  <svg width="14" height="14" viewBox="0 0 14 14" style="vertical-align: middle; display: block;">
                    <circle cx="7" cy="7" r="5" fill="#f59e0b" class="pulse-dot-amber">
                      <animate attributeName="r" values="4;6.5;4" dur="2s" repeatCount="indefinite"/>
                      <animate attributeName="opacity" values="1;0.4;1" dur="2s" repeatCount="indefinite"/>
                    </circle>
                    <circle cx="7" cy="7" r="3" fill="#ffffff" />
                  </svg>
                </td>
                <td style="font-size: 11px; font-weight: 800; color: #92400e; letter-spacing: 1.2px; text-transform: uppercase; font-family: monospace;">
                  CANCELLATION REQUEST REJECTED &bull; BOOKING CONFIRMED
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Salutation -->
      <h2 style="color: #003087; font-size: 20px; font-weight: 800; margin: 0 0 10px 0; letter-spacing: -0.3px;">
        Dear ${booking.bookedBy},
      </h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
        Please be informed that your cancellation request for venue booking <strong>${venue.name}</strong> on <strong>${booking.bookingDate}</strong> has been <strong>REJECTED</strong> by the Central Administration.
      </p>

      <!-- Prominent Active Status Banner -->
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #eff6ff; border: 1.5px solid #bfdbfe; border-left: 5px solid #003087; border-radius: 10px; margin-bottom: 22px;">
        <tr>
          <td style="padding: 14px 16px;">
            <div style="font-size: 13px; font-weight: 800; color: #003087; margin-bottom: 4px;">
              📌 Status Confirmed &bull; Event Remains Active
            </div>
            <div style="font-size: 12px; color: #1e3a8a; line-height: 1.5;">
              This venue slot remains officially <strong>CONFIRMED</strong> on the campus master schedule under <strong>${booking.branch}</strong>. Your department remains responsible for the reserved time window.
            </div>
          </td>
        </tr>
      </table>

      <!-- Ticket Card Breakdown -->
      <div style="background: #ffffff; border: 2px solid #e2e8f0; border-radius: 14px; overflow: hidden; margin-bottom: 24px; box-shadow: 0 4px 16px rgba(0, 48, 135, 0.05);">
        <div style="background-color: #f8fafc; border-bottom: 2px dashed #cbd5e1; padding: 14px 18px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td align="left">
                <span style="font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #64748b; font-family: monospace;">Booking Reference:</span>
                <div style="font-family: 'Courier New', Courier, monospace; font-size: 16px; font-weight: 900; color: #003087; letter-spacing: 0.5px; margin-top: 2px;">
                  ${booking.bookingReference}
                </div>
              </td>
              <td align="right">
                <span style="display: inline-block; background-color: #10b981; color: #ffffff; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 8px; font-family: monospace;">
                  CONFIRMED
                </span>
              </td>
            </tr>
          </table>
        </div>

        <div style="padding: 18px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600; width: 160px;">Facility / Hall:</td>
              <td style="padding: 7px 0; color: #0f172a; font-weight: 700;">${venue.name}</td>
            </tr>
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Scheduled Date &amp; Time:</td>
              <td style="padding: 7px 0; color: #0f172a; font-weight: 600;">${booking.bookingDate} (${slotText})</td>
            </tr>
            <tr>
              <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Event Title:</td>
              <td style="padding: 7px 0; color: #0f172a; font-weight: 700;">${booking.purpose.title}</td>
            </tr>
            ${
              departmentReason
                ? `<tr>
                    <td style="padding: 7px 0; color: #64748b; font-weight: 600; vertical-align: top;">Department Justification:</td>
                    <td style="padding: 7px 0; color: #475569; line-height: 1.5;">${departmentReason}</td>
                  </tr>`
                : ''
            }
            <tr>
              <td style="padding: 7px 0; color: #92400e; font-weight: 700; vertical-align: top;">Admin Rejection Reason:</td>
              <td style="padding: 7px 0; color: #92400e; font-weight: 800; line-height: 1.5;">
                ${adminRemarks}
              </td>
            </tr>
            ${
              rejectedByUsername
                ? `<tr>
                    <td style="padding: 7px 0; color: #64748b; font-weight: 600;">Reviewed By:</td>
                    <td style="padding: 7px 0; color: #0f172a; font-family: monospace;">@${rejectedByUsername}</td>
                  </tr>`
                : ''
            }
          </table>
        </div>
      </div>

      <p style="color: #64748b; font-size: 12px; line-height: 1.6; margin: 0;">
        For further questions or to discuss this decision, please reach out directly to the Central Administration office.
      </p>
    </div>

    ${getFooterHtml()}
  </div>
</body>
</html>
  `.trim();

  const text = `
GAT VenueDesk — Cancellation Request Rejected
============================================================
Booking Reference: ${booking.bookingReference}
Status: CONFIRMED (Active)
Venue: ${venue.name}
Date & Slot: ${booking.bookingDate} (${slotText})
Department: ${booking.branch}
Event Title: ${booking.purpose.title}
${departmentReason ? `Department Requested Reason: ${departmentReason}\n` : ''}
Admin Rejection Remarks: ${adminRemarks}
Reviewed By: ${rejectedByUsername || 'Central Administration'}

NOTICE: Your booking remains CONFIRMED and active on the campus schedule.
Global Academy of Technology, Bengaluru
  `.trim();

  return { subject, html, text };
}

/**
 * 8. Two-Factor Authentication Login OTP Email
 */
export function getLoginOtpEmail(params: {
  username: string;
  roleLabel: string;
  departmentName?: string | null;
  otp: string;
  expiresInMinutes: number;
  requestedAtIST: string;
}): { subject: string; html: string; text: string } {
  const { username, roleLabel, departmentName, otp, expiresInMinutes, requestedAtIST } = params;

  const subject = `[GAT VenueDesk] Your Sign-In Verification Code: ${otp}`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GAT VenueDesk Sign-In Verification</title>
  ${EMAIL_HEAD_STYLES}
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a;">
  <div class="email-container" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; box-shadow: 0 12px 32px rgba(0, 48, 135, 0.08); border: 1px solid #e2e8f0; overflow: hidden;">
    ${getHeaderHtml('Two-Factor Security Verification')}

    <div class="body-content" style="padding: 32px 28px;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 20px;">
        <tr>
          <td>
            <div style="display: inline-flex; align-items: center; padding: 6px 14px; background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 9999px;">
              <span class="pulse-dot-blue" style="display: inline-block; width: 9px; height: 9px; background-color: #003087; border-radius: 50%; margin-right: 8px;"></span>
              <span style="color: #003087; font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; font-family: monospace;">
                ONE-TIME VERIFICATION CODE
              </span>
            </div>
          </td>
        </tr>
      </table>

      <h2 style="color: #003087; font-size: 20px; font-weight: 800; margin: 0 0 10px 0; letter-spacing: -0.3px;">
        Sign-In Verification for @${username}
      </h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 22px 0;">
        A sign-in attempt was initiated for your <strong>GAT VenueDesk</strong> account (${roleLabel}${departmentName ? ` &bull; ${departmentName}` : ''}). Enter the 6-digit verification code below to complete login:
      </p>

      <!-- OTP Box -->
      <div style="background: linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%); border: 2px solid #003087; border-radius: 14px; padding: 24px 18px; text-align: center; margin-bottom: 22px;">
        <div style="font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 2px; color: #64748b; font-family: monospace; margin-bottom: 10px;">
          6-Digit Security Code
        </div>
        <div style="font-family: 'Courier New', Courier, monospace; font-size: 36px; font-weight: 900; letter-spacing: 10px; color: #003087; background-color: #ffffff; display: inline-block; padding: 12px 24px; border-radius: 12px; border: 1px solid #cbd5e1; box-shadow: 0 4px 12px rgba(0, 48, 135, 0.06);">
          ${otp}
        </div>
        <div style="margin-top: 12px; font-size: 12px; color: #475569; font-weight: 600;">
          Valid for <strong style="color: #003087;">${expiresInMinutes} minutes</strong> &bull; Requested at <span style="font-family: monospace;">${requestedAtIST}</span>
        </div>
      </div>

      <!-- Security Notice -->
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #fffbeb; border: 1px solid #fde68a; border-left: 4px solid #D4A017; border-radius: 10px; margin-bottom: 12px;">
        <tr>
          <td style="padding: 12px 16px; font-size: 12px; color: #78350f; line-height: 1.55;">
            <strong>Security Notice:</strong> Never share this verification code with anyone. GAT VenueDesk administrators will never ask for your OTP. If you did not initiate this sign-in, please contact your administrator and change your password immediately.
          </td>
        </tr>
      </table>
    </div>

    ${getFooterHtml()}
  </div>
</body>
</html>
  `.trim();

  const text = `
GAT VenueDesk — Two-Factor Sign-In Verification
============================================================
Account: @${username} (${roleLabel}${departmentName ? ` - ${departmentName}` : ''})
Your 6-Digit Verification Code: ${otp}

This code is valid for ${expiresInMinutes} minutes (Requested at ${requestedAtIST}).

SECURITY NOTICE: Never share this OTP with anyone. If you did not attempt to sign in, contact your administrator immediately.
Global Academy of Technology, Bengaluru
  `.trim();

  return { subject, html, text };
}
