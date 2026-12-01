import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { generateIcsCalendarInvite } from './calendar-invite.js';
import {
  getBookingConfirmationEmail,
  getBookingCancellationEmail,
  getAdminAlertEmail,
  getAdminCancellationAlertEmail,
  getAdminCancellationRequestAlertEmail,
  getBookingCancellationApprovalEmail,
  getBookingCancellationRejectionEmail,
  getLoginOtpEmail,
} from './email-templates.js';
import { connectToDatabase } from './mongodb.js';
import { logAuditEvent } from './audit.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getLogoAttachment(): { filename: string; path: string; cid: string } | null {
  const candidates = [
    path.resolve(process.cwd(), 'server/assets/gat-logo.png'),
    path.resolve(process.cwd(), 'client/public/assets/gat-crest.png'),
    path.resolve(process.cwd(), 'client/public/pwa-gat-192.png'),
    path.resolve(__dirname, '../assets/gat-logo.png'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      return {
        filename: 'gat-logo.png',
        path: c,
        cid: 'gatlogo',
      };
    }
  }
  return null;
}

let transporterInstance: Transporter | null = null;
let currentPrimaryHost = '';
let currentFallbackHost = '';

function createOutlookTransporter(host: string, user: string, pass: string): Transporter {
  return nodemailer.createTransport({
    host,
    port: 587,
    secure: false, // STARTTLS
    requireTLS: true,
    auth: { user, pass },
    tls: {
      minVersion: 'TLSv1.2',
    },
  });
}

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
      const outlookType = (process.env.OUTLOOK_ACCOUNT_TYPE || '').toLowerCase().trim();
      const isPersonalDomain = /@(outlook|hotmail|live|msn)\./i.test(user);

      // Determine primary and secondary fallback hosts
      if (outlookType === 'personal' || (!outlookType && isPersonalDomain)) {
        currentPrimaryHost = 'smtp-mail.outlook.com';
        currentFallbackHost = 'smtp.office365.com';
      } else {
        currentPrimaryHost = 'smtp.office365.com';
        currentFallbackHost = 'smtp-mail.outlook.com';
      }

      transporterInstance = createOutlookTransporter(currentPrimaryHost, user, pass);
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
    content?: string | Buffer;
    path?: string;
    contentType?: string;
    cid?: string;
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

  // Prepare attachments array with official GAT logo CID embedded
  const attachments = [...(options.attachments || [])];
  const logo = getLogoAttachment();
  if (logo && !attachments.some((a) => a.cid === 'gatlogo')) {
    attachments.push(logo);
  }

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
      attachments,
    });

    console.log(`[Mailer] Message sent to ${options.to}: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (err: any) {
    const service = (process.env.EMAIL_SERVICE || 'gmail').toLowerCase().trim();

    // If Outlook primary host failed and a fallback host is available, attempt fallback retry once
    if ((service === 'outlook' || service === 'office365') && currentFallbackHost) {
      console.warn(`[Mailer] Primary Outlook host (${currentPrimaryHost}) failed: ${err?.message || err}. Retrying with fallback host (${currentFallbackHost})...`);
      try {
        const user = process.env.EMAIL_USER?.trim() || '';
        const pass = process.env.EMAIL_PASS?.trim() || '';
        const fallbackTransporter = createOutlookTransporter(currentFallbackHost, user, pass);
        const fallbackInfo = await fallbackTransporter.sendMail({
          from,
          to: options.to,
          subject: options.subject,
          html: options.html,
          text: options.text,
          attachments,
        });

        // Swap primary and fallback hosts so subsequent sends immediately use the working host
        transporterInstance = fallbackTransporter;
        const tempHost = currentPrimaryHost;
        currentPrimaryHost = currentFallbackHost;
        currentFallbackHost = tempHost;

        console.log(`[Mailer] Fallback message successfully sent to ${options.to}: ${fallbackInfo.messageId}`);
        return { success: true, messageId: fallbackInfo.messageId };
      } catch (fallbackErr: any) {
        console.error(`[Mailer] Fallback host (${currentFallbackHost}) also failed:`, fallbackErr?.message || fallbackErr);
      }
    }

    const errorMsg = err?.message || String(err);
    console.error(`[Mailer] Failed sending email to ${options.to}:`, errorMsg);

    if (errorMsg.includes('535 5.7.139') || errorMsg.includes('SmtpClientAuthentication is disabled')) {
      console.warn('[Mailer Notice] Microsoft Outlook SMTP AUTH is disabled for this account. Note: Microsoft permanently disabled Basic SMTP Auth on personal Outlook/Hotmail accounts. For personal testing, switch EMAIL_SERVICE=gmail with an App Password, or for enterprise/school accounts, enable "Authenticated SMTP" in Microsoft 365 Admin Center.');
    }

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

      // 1. Send cancellation with updated calendar invite to organizer if email is provided
      if (recipient) {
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
      }

      // 2. Send cancellation alert to campus admin list
      const adminAlerts = process.env.ADMIN_ALERT_EMAILS?.trim();
      if (adminAlerts) {
        const adminRecipients = adminAlerts.split(',').map((e) => e.trim()).filter(Boolean);
        if (adminRecipients.length > 0) {
          const { subject, html, text } = getAdminCancellationAlertEmail(
            booking,
            venue,
            reason,
            cancelledByUsername
          );
          await sendEmailSafe({
            to: adminRecipients,
            subject,
            html,
            text,
          });
        }
      }
    } catch (err) {
      console.error('[Mailer] Background cancellation dispatch error:', err);
    }
  });
}

/**
 * Dispatches Admin Alert when a Department Requests Cancellation
 * NOTE: Does NOT send an email to the department user; notifies campus admins only.
 */
export function sendAdminCancellationRequestAlert(
  booking: any,
  venue: any,
  reason: string,
  requestedByUsername?: string
): void {
  setImmediate(async () => {
    try {
      const adminAlerts = process.env.ADMIN_ALERT_EMAILS?.trim();
      if (!adminAlerts) return;

      const adminRecipients = adminAlerts.split(',').map((e) => e.trim()).filter(Boolean);
      if (adminRecipients.length === 0) return;

      const { subject, html, text } = getAdminCancellationRequestAlertEmail(
        booking,
        venue,
        reason,
        requestedByUsername
      );

      await sendEmailSafe({
        to: adminRecipients,
        subject,
        html,
        text,
      });
    } catch (err) {
      console.error('[Mailer] Background cancellation request alert error:', err);
    }
  });
}

/**
 * Dispatches Booking Cancellation Approval Email
 * Sent to the department organizer with reasons and calendar cancellation .ics attachment.
 */
export function sendBookingCancellationApprovalNotification(
  booking: any,
  venue: any,
  reason: string,
  approvedByUsername?: string
): void {
  setImmediate(async () => {
    try {
      const recipient = booking.contactEmail?.trim();

      // 1. Send approval email with updated calendar invite to department organizer
      if (recipient) {
        const { subject, html, text } = getBookingCancellationApprovalEmail(
          booking,
          venue,
          reason,
          approvedByUsername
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
      }

      // 2. Send cancellation alert to campus admin list
      const adminAlerts = process.env.ADMIN_ALERT_EMAILS?.trim();
      if (adminAlerts) {
        const adminRecipients = adminAlerts.split(',').map((e) => e.trim()).filter(Boolean);
        if (adminRecipients.length > 0) {
          const { subject, html, text } = getAdminCancellationAlertEmail(
            booking,
            venue,
            reason,
            approvedByUsername
          );
          await sendEmailSafe({
            to: adminRecipients,
            subject,
            html,
            text,
          });
        }
      }
    } catch (err) {
      console.error('[Mailer] Background cancellation approval dispatch error:', err);
    }
  });
}

/**
 * Dispatches Booking Cancellation Rejection Email
 * Sent to the department organizer with administrator rejection remarks.
 */
export function sendBookingCancellationRejectionNotification(
  booking: any,
  venue: any,
  adminRemarks: string,
  departmentReason?: string,
  rejectedByUsername?: string
): void {
  setImmediate(async () => {
    try {
      const recipient = booking.contactEmail?.trim();
      if (!recipient) return;

      const { subject, html, text } = getBookingCancellationRejectionEmail(
        booking,
        venue,
        adminRemarks,
        departmentReason,
        rejectedByUsername
      );

      await sendEmailSafe(
        {
          to: recipient,
          subject,
          html,
          text,
        },
        { bookingRef: booking.bookingReference }
      );
    } catch (err) {
      console.error('[Mailer] Background cancellation rejection dispatch error:', err);
    }
  });
}

/**
 * Synchronously dispatches a 2FA Login Verification OTP email and returns delivery result.
 */
export async function sendLoginOtpEmail(params: {
  to: string;
  username: string;
  role: string;
  departmentName?: string | null;
  otp: string;
  expiresInSeconds: number;
}): Promise<{ success: boolean; error?: string }> {
  const { to, username, role, departmentName, otp, expiresInSeconds } = params;
  const expiresInMinutes = Math.max(1, Math.round(expiresInSeconds / 60));
  const roleLabel = role === 'SUPER_ADMIN' ? 'Central Administrator' : 'Department Delegate';
  const requestedAtIST = new Date().toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }) + ' IST';

  const { subject, html, text } = getLoginOtpEmail({
    username,
    roleLabel,
    departmentName,
    otp,
    expiresInMinutes,
    requestedAtIST,
  });

  if (!getMailerTransporter() && process.env.NODE_ENV === 'development') {
    console.log(`[Mailer Mock] 2FA OTP for @${username} (${to}): ${otp}`);
  }

  return sendEmailSafe({
    to,
    subject,
    html,
    text,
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
