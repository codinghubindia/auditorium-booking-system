import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { generateIcsCalendarInvite } from './calendar-invite.js';
import {
  getBookingConfirmationEmail,
  getBookingCancellationEmail,
  getAdminAlertEmail,
} from './email-templates.js';
import { connectToDatabase } from './mongodb.js';
import { logAuditEvent } from './audit.js';

let transporterInstance: Transporter | null = null;

/**
 * Resolves or lazily constructs the Nodemailer Transporter
 */
export function getMailerTransporter(): Transporter | null {
  if (transporterInstance) {
    return transporterInstance;
  }

  const service = (process.env.EMAIL_SERVICE || 'gmail').toLowerCase().trim();
  const user = process.env.EMAIL_USER?.trim() || '';
  const pass = process.env.EMAIL_PASS?.trim() || '';

  // If no credentials configured, return null (triggers safe mock mode)
  if (!user || !pass) {
    return null;
  }

  try {
    if (service === 'gmail') {
      transporterInstance = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass },
      });
    } else if (service === 'outlook' || service === 'office365') {
      transporterInstance = nodemailer.createTransport({
        host: 'smtp.office365.com',
        port: 587,
        secure: false, // STARTTLS
        auth: { user, pass },
        tls: {
          ciphers: 'SSLv3',
        },
      });
    } else {
      // Custom SMTP
      const host = process.env.SMTP_HOST || 'smtp.gmail.com';
      const port = parseInt(process.env.SMTP_PORT || '587', 10);
      const secure = process.env.SMTP_SECURE === 'true' || port === 465;

      transporterInstance = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
      });
    }

    return transporterInstance;
  } catch (err) {
    console.error('[Mailer] Failed to initialize email transporter:', err);
    return null;
  }
}

export interface SendMailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  attachments?: Array<{
    filename: string;
    content: string | Buffer;
    contentType?: string;
  }>;
}

/**
 * Resilient, non-blocking email delivery wrapper.
 * Never throws an unhandled exception or aborts caller workflow.
 */
export async function sendEmailSafe(
  options: SendMailOptions,
  meta?: { bookingId?: string; bookingRef?: string }
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const from = process.env.EMAIL_FROM || 'GAT VenueDesk <venuedesk@gat.ac.in>';
  const transporter = getMailerTransporter();

  // If credentials are not configured, simulate delivery safely
  if (!transporter) {
    const toStr = Array.isArray(options.to) ? options.to.join(', ') : options.to;
    console.log(`[Mailer Mock] Email to: ${toStr} | Subject: "${options.subject}" (SMTP credentials unconfigured)`);
    return { success: true, messageId: 'simulated-delivery' };
  }

  try {
    const info = await transporter.sendMail({
      from,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
      attachments: options.attachments,
    });

    console.log(`[Mailer] Message sent to ${options.to}: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (err: any) {
    const errorMsg = err?.message || String(err);
    console.error(`[Mailer] Failed sending email to ${options.to}:`, errorMsg);

    // Record failure in audit log if db available
    try {
      const { db } = await connectToDatabase();
      await logAuditEvent(db, {
        actorId: null,
        actorRole: 'SYSTEM',
        action: 'EMAIL_DELIVERY_FAILED',
        entityType: 'booking',
        details: {
          recipient: options.to,
          subject: options.subject,
          bookingReference: meta?.bookingRef || null,
          error: errorMsg,
        },
      });
    } catch {}

    return { success: false, error: errorMsg };
  }
}

/**
 * Dispatches Booking Confirmation Email + ICS Calendar Attachment
 */
export function sendBookingConfirmationNotification(
  booking: any,
  venue: any
): void {
  // Fire-and-forget in background
  setImmediate(async () => {
    try {
      const recipient = booking.contactEmail?.trim();

      // 1. Send confirmation with calendar invite to organizer if email is provided
      if (recipient) {
        const { subject, html, text } = getBookingConfirmationEmail(booking, venue);
        const icsAttachment = generateIcsCalendarInvite(booking, venue, 'CONFIRMED');

        await sendEmailSafe(
          {
            to: recipient,
            subject,
            html,
            text,
            attachments: [
              {
                filename: icsAttachment.filename,
                content: icsAttachment.content,
                contentType: icsAttachment.contentType,
              },
            ],
          },
          { bookingRef: booking.bookingReference }
        );
      }

      // 2. Send optional alert to campus admin list
      const adminAlerts = process.env.ADMIN_ALERT_EMAILS?.trim();
      if (adminAlerts) {
        const adminRecipients = adminAlerts.split(',').map((e) => e.trim()).filter(Boolean);
        if (adminRecipients.length > 0) {
          const { subject, html, text } = getAdminAlertEmail(booking, venue);
          await sendEmailSafe({
            to: adminRecipients,
            subject,
            html,
            text,
          });
        }
      }
    } catch (err) {
      console.error('[Mailer] Background confirmation dispatch error:', err);
    }
  });
}

/**
 * Dispatches Booking Cancellation Email
 */
export function sendBookingCancellationNotification(
  booking: any,
  venue: any,
  reason: string,
  cancelledByUsername?: string
): void {
  // Fire-and-forget in background
  setImmediate(async () => {
    try {
      const recipient = booking.contactEmail?.trim();
      if (!recipient) return;

      const { subject, html, text } = getBookingCancellationEmail(
        booking,
        venue,
        reason,
        cancelledByUsername
      );
      const icsAttachment = generateIcsCalendarInvite(booking, venue, 'CANCELLED');

      await sendEmailSafe(
        {
          to: recipient,
          subject,
          html,
          text,
          attachments: [
            {
              filename: icsAttachment.filename,
              content: icsAttachment.content,
              contentType: icsAttachment.contentType,
            },
          ],
        },
        { bookingRef: booking.bookingReference }
      );
    } catch (err) {
      console.error('[Mailer] Background cancellation dispatch error:', err);
    }
  });
}

/**
 * Verifies email connection status on demand
 */
export async function verifyEmailConfiguration(): Promise<{
  configured: boolean;
  service: string;
  verified: boolean;
  error?: string;
}> {
  const service = (process.env.EMAIL_SERVICE || 'gmail').toLowerCase();
  const transporter = getMailerTransporter();

  if (!transporter) {
    return {
      configured: false,
      service,
      verified: false,
      error: 'EMAIL_USER or EMAIL_PASS not specified. Running in simulated mock mode.',
    };
  }

  try {
    await transporter.verify();
    return { configured: true, service, verified: true };
  } catch (err: any) {
    return {
      configured: true,
      service,
      verified: false,
      error: err?.message || String(err),
    };
  }
}
