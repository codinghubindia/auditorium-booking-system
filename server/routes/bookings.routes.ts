import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ObjectId, MongoServerError } from 'mongodb';
import { connectToDatabase } from '../lib/mongodb.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES, SLOTS } from '../config/constants.js';
import { logAuditEvent } from '../lib/audit.js';
import {
  sendBookingConfirmationNotification,
  sendBookingCancellationNotification,
  sendAdminCancellationRequestAlert,
  sendBookingCancellationApprovalNotification,
  sendBookingCancellationRejectionNotification,
} from '../lib/mailer.js';
import {
  syncCompletedBookings,
  isBookingConcluded,
  getSlotEndTime,
} from '../lib/bookings-helper.js';

const router = Router();

const CreateBookingSchema = z
  .object({
    venueId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid Venue ID format'),
    bookingDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD')
      .refine((val) => !isNaN(Date.parse(val)), 'Invalid calendar date'),
    slotId: z.enum(['SLOT_1', 'SLOT_2', 'SLOT_3', 'ALL_DAY']).optional(),
    slotIds: z.array(z.enum(['SLOT_1', 'SLOT_2', 'SLOT_3'])).min(1).optional(),
    branch: z.string().trim().min(2).max(100),
    bookedBy: z.string().trim().min(2).max(100),
    contactPhone: z.string().trim().min(10, 'Valid contact phone number required (min 10 digits)').max(25),
    contactEmail: z.string().trim().email('Valid official email address is required').min(1, 'Official email is required'),
    departmentId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid Department ID format').optional(),
    purpose: z.object({
      title: z.string().trim().min(3).max(150),
      description: z.string().trim().min(5).max(1000),
    }),
    documentAttachment: z.object({
      originalName: z.string().trim().min(1, 'Original document name required'),
      filename: z.string().trim().min(1, 'Stored file path required'),
      mimeType: z.string().trim().min(1, 'File MIME type required'),
      size: z.number().positive('File size must be positive').max(10 * 1024 * 1024, 'File exceeds 10 MB limit'),
      url: z.string().trim().min(1, 'File URL required'),
    }),
  })
  .refine((data) => data.slotId || (data.slotIds && data.slotIds.length > 0), {
    message: 'At least one time slot must be selected (slotId or slotIds)',
  });

const RequestCancellationSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, 'Please provide a genuine cancellation reason of at least 10 characters')
    .max(500, 'Reason cannot exceed 500 characters'),
});

const RejectCancellationSchema = z.object({
  adminRemarks: z
    .string()
    .trim()
    .min(5, 'Please provide administrative remarks of at least 5 characters explaining the rejection')
    .max(500, 'Remarks cannot exceed 500 characters'),
});

const CancelBookingSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

// Helper to generate reference: AUD-20261120-0001
async function generateBookingReference(db: any, venueCode: string, dateStr: string): Promise<string> {
  const compactDate = dateStr.replace(/-/g, '');
  const prefix = `${venueCode}-${compactDate}-`;

  const countToday = await db.collection('bookings').countDocuments({
    bookingReference: { $regex: `^${prefix}` },
  });

  const seq = String(countToday + 1).padStart(4, '0');
  return `${prefix}${seq}`;
}

// POST /api/bookings (Create booking - Supports Department User & Super Admin, single slot or full day)
router.post(
  '/',
  requireAuth,
  requireRole([ROLES.DEPARTMENT_USER, ROLES.SUPER_ADMIN]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = CreateBookingSchema.parse(req.body);
      const { db } = await connectToDatabase();

      // Determine Department ID
      let departmentId: ObjectId;
      if (req.user!.role === ROLES.DEPARTMENT_USER) {
        departmentId = new ObjectId(req.user!.departmentId!);
      } else {
        // Super Admin booking: use specified departmentId or match branch or fallback to first active dept
        if (validated.departmentId) {
          departmentId = new ObjectId(validated.departmentId);
        } else {
          const matchedDept = await db.collection('departments').findOne({ code: validated.branch.toUpperCase() });
          if (matchedDept) {
            departmentId = matchedDept._id;
          } else {
            const firstDept = await db.collection('departments').findOne({ isActive: true });
            departmentId = firstDept ? firstDept._id : new ObjectId();
          }
        }
      }

      const venueObjectId = new ObjectId(validated.venueId);

      // Verify venue exists and is active
      const venue = await db.collection('venues').findOne({ _id: venueObjectId });
      if (!venue || !venue.isActive) {
        res.status(400).json({
          success: false,
          error: { code: 'VENUE_NOT_ACTIVE', message: 'The requested venue is not active for bookings' },
        });
        return;
      }

      // Check date is not in past
      const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      if (validated.bookingDate < todayIST) {
        res.status(400).json({
          success: false,
          error: { code: 'PAST_DATE_NOT_ALLOWED', message: 'Bookings cannot be made for past dates' },
        });
        return;
      }

      // ── Resolve Slots to Book (Supports Single Slot, Multiple Slots, or Full Day) ──
      let slotsToBook: ('SLOT_1' | 'SLOT_2' | 'SLOT_3')[];
      if (validated.slotIds && validated.slotIds.length > 0) {
        const unique = Array.from(new Set(validated.slotIds));
        const order: ('SLOT_1' | 'SLOT_2' | 'SLOT_3')[] = ['SLOT_1', 'SLOT_2', 'SLOT_3'];
        slotsToBook = unique.sort((a, b) => order.indexOf(a) - order.indexOf(b));
      } else if (validated.slotId === 'ALL_DAY') {
        slotsToBook = ['SLOT_1', 'SLOT_2', 'SLOT_3'];
      } else if (validated.slotId) {
        slotsToBook = [validated.slotId as 'SLOT_1' | 'SLOT_2' | 'SLOT_3'];
      } else {
        res.status(400).json({ success: false, error: { code: 'INVALID_SLOT', message: 'No time slot specified' } });
        return;
      }

      // Check conflicts for all requested slots
      const conflicts = await db.collection('bookings').find({
        venueId: venueObjectId,
        bookingDate: validated.bookingDate,
        slotId: { $in: slotsToBook },
        status: { $in: ['CONFIRMED', 'CANCELLATION_REQUESTED', 'COMPLETED'] },
      }).toArray();

      if (conflicts.length > 0) {
        const conflictSlots = conflicts
          .map((c) => SLOTS.find((s) => s.id === c.slotId)?.label || c.slotId)
          .join(', ');
        res.status(409).json({
          success: false,
          error: {
            code: 'SLOT_ALREADY_BOOKED',
            message: `Booking cannot be confirmed because ${conflicts.length} slot(s) are already booked: ${conflictSlots}. Please select alternative available slots.`,
            conflictSlots: conflicts.map((c) => c.slotId),
          },
        });
        return;
      }

      // ── CASE A: Single Slot Booking ──
      if (slotsToBook.length === 1) {
        const sId = slotsToBook[0];
        const bookingReference = await generateBookingReference(db, venue.code, validated.bookingDate);
        const now = new Date();
        const newBooking = {
          bookingReference,
          departmentId,
          venueId: venueObjectId,
          bookingDate: validated.bookingDate,
          slotId: sId,
          branch: validated.branch,
          bookedBy: validated.bookedBy,
          contactPhone: validated.contactPhone,
          contactEmail: validated.contactEmail,
          purpose: validated.purpose,
          documentAttachment: validated.documentAttachment,
          status: 'CONFIRMED',
          createdAt: now,
          updatedAt: now,
          cancelledAt: null,
          cancelledBy: null,
          cancellationReason: null,
        };

        try {
          const result = await db.collection('bookings').insertOne(newBooking);

          await logAuditEvent(db, {
            actorId: req.user!._id,
            actorRole: req.user!.role,
            action: 'BOOKING_CREATED',
            entityType: 'booking',
            entityId: result.insertedId,
            details: {
              bookingReference,
              venue: venue.name,
              date: validated.bookingDate,
              slotId: sId,
              bookedBy: validated.bookedBy,
            },
          });

          // Asynchronous fire-and-forget email dispatch
          sendBookingConfirmationNotification(
            {
              ...validated,
              slotId: sId,
              bookingReference,
            },
            venue
          );

          res.status(201).json({
            success: true,
            message: 'Booking confirmed successfully',
            data: {
              id: result.insertedId.toString(),
              bookingReference,
              status: 'CONFIRMED',
              venue: { id: venue._id.toString(), name: venue.name, code: venue.code },
              bookingDate: validated.bookingDate,
              slotId: sId,
              slotLabel: SLOTS.find((s) => s.id === sId)?.label || sId,
              bookedBy: validated.bookedBy,
              contactPhone: validated.contactPhone,
              contactEmail: validated.contactEmail,
              purpose: validated.purpose,
              documentAttachment: validated.documentAttachment,
            },
          });
          return;
        } catch (insertError) {
          if (insertError instanceof MongoServerError && insertError.code === 11000) {
            res.status(409).json({
              success: false,
              error: {
                code: 'SLOT_ALREADY_BOOKED',
                message: 'This time slot is no longer available. Another booking was just confirmed.',
              },
            });
            return;
          }
          throw insertError;
        }
      }

      // ── CASE B: Multiple Slots / Full Day Booking ──
      const now = new Date();
      const createdBookings = [];

      try {
        for (const sId of slotsToBook) {
          const bookingReference = await generateBookingReference(db, venue.code, validated.bookingDate);
          const doc = {
            bookingReference,
            departmentId,
            venueId: venueObjectId,
            bookingDate: validated.bookingDate,
            slotId: sId,
            branch: validated.branch,
            bookedBy: validated.bookedBy,
            contactPhone: validated.contactPhone,
            contactEmail: validated.contactEmail,
            purpose: validated.purpose,
            documentAttachment: validated.documentAttachment,
            status: 'CONFIRMED',
            createdAt: now,
            updatedAt: now,
            cancelledAt: null,
            cancelledBy: null,
            cancellationReason: null,
          };
          const ins = await db.collection('bookings').insertOne(doc);
          createdBookings.push({
            id: ins.insertedId.toString(),
            bookingReference,
            slotId: sId,
            slotLabel: SLOTS.find((s) => s.id === sId)?.label || sId,
          });
        }
      } catch (insertError) {
        if (insertError instanceof MongoServerError && insertError.code === 11000) {
          res.status(409).json({
            success: false,
            error: {
              code: 'SLOT_ALREADY_BOOKED',
              message: 'One of the requested time slots was just booked by another department. Please adjust your selection.',
            },
          });
          return;
        }
        throw insertError;
      }

      const isAllDay = slotsToBook.length === 3;
      const combinedReferences = createdBookings.map((b) => b.bookingReference).join(', ');
      const combinedSlotLabel = isAllDay
        ? 'Full Operational Day (09:00 AM - 05:00 PM)'
        : createdBookings.map((b) => b.slotLabel).join(' + ');

      await logAuditEvent(db, {
        actorId: req.user!._id,
        actorRole: req.user!.role,
        action: isAllDay ? 'BOOKING_CREATED_FULL_DAY' : 'BOOKING_CREATED_MULTIPLE',
        entityType: 'booking',
        entityId: new ObjectId(createdBookings[0].id),
        details: {
          venue: venue.name,
          date: validated.bookingDate,
          bookedBy: validated.bookedBy,
          allSlots: slotsToBook,
          references: createdBookings.map((b) => b.bookingReference),
        },
      });

      // Asynchronous fire-and-forget email dispatch
      sendBookingConfirmationNotification(
        {
          ...validated,
          slotId: isAllDay ? 'ALL_DAY' : slotsToBook[0],
          slotIds: slotsToBook,
          bookingReference: combinedReferences,
          slotLabel: combinedSlotLabel,
        },
        venue
      );

      res.status(201).json({
        success: true,
        message: isAllDay
          ? 'Full day venue booking confirmed successfully for all operational slots (09:00 AM - 05:00 PM)'
          : `Multi-slot booking confirmed successfully (${slotsToBook.length} slots booked)`,
        data: {
          id: createdBookings[0].id,
          bookingReference: combinedReferences,
          status: 'CONFIRMED',
          venue: { id: venue._id.toString(), name: venue.name, code: venue.code },
          bookingDate: validated.bookingDate,
          slotId: isAllDay ? 'ALL_DAY' : slotsToBook[0],
          slotIds: slotsToBook,
          slotLabel: combinedSlotLabel,
          bookedBy: validated.bookedBy,
          contactPhone: validated.contactPhone,
          contactEmail: validated.contactEmail,
          purpose: validated.purpose,
          documentAttachment: validated.documentAttachment,
          createdSlots: createdBookings,
        },
      });
      return;
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/bookings (List bookings with cancellation details & contact information)
router.get('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { db } = await connectToDatabase();
    await syncCompletedBookings(db);

    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
    const skip = (page - 1) * limit;

    const filter: Record<string, any> = {};

    // Role-based scope
    if (req.user!.role === ROLES.DEPARTMENT_USER) {
      filter.departmentId = new ObjectId(req.user!.departmentId!);
    } else if (req.query.departmentId) {
      filter.departmentId = new ObjectId(req.query.departmentId as string);
    }

    if (req.query.venueId) {
      filter.venueId = new ObjectId(req.query.venueId as string);
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.from || req.query.to || req.query.before) {
      filter.bookingDate = {};
      if (req.query.from) filter.bookingDate.$gte = req.query.from;
      if (req.query.to) filter.bookingDate.$lte = req.query.to;
      if (req.query.before) filter.bookingDate.$lt = req.query.before;
    }

    const [bookings, totalCount] = await Promise.all([
      db
        .collection('bookings')
        .aggregate([
          { $match: filter },
          { $sort: { bookingDate: -1, createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: 'venues',
              localField: 'venueId',
              foreignField: '_id',
              as: 'venue',
            },
          },
          {
            $lookup: {
              from: 'departments',
              localField: 'departmentId',
              foreignField: '_id',
              as: 'department',
            },
          },
          {
            $lookup: {
              from: 'users',
              localField: 'cancelledBy',
              foreignField: '_id',
              as: 'cancelledByUser',
            },
          },
          { $unwind: { path: '$venue', preserveNullAndEmptyArrays: true } },
          { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
          { $unwind: { path: '$cancelledByUser', preserveNullAndEmptyArrays: true } },
        ])
        .toArray(),
      db.collection('bookings').countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: {
        bookings: bookings.map((b) => ({
          id: b._id.toString(),
          bookingReference: b.bookingReference,
          bookingDate: b.bookingDate,
          slotId: b.slotId,
          slotLabel: SLOTS.find((s) => s.id === b.slotId)?.label || b.slotId,
          branch: b.branch,
          bookedBy: b.bookedBy,
          contactPhone: b.contactPhone || '',
          contactEmail: b.contactEmail || '',
          purpose: b.purpose,
          status: b.status,
          venue: b.venue ? { id: b.venue._id.toString(), name: b.venue.name, code: b.venue.code } : null,
          department: b.department
            ? { id: b.department._id.toString(), name: b.department.name, code: b.department.code }
            : null,
          documentAttachment: b.documentAttachment || null,
          cancellationRequest: b.cancellationRequest || null,
          createdAt: b.createdAt,
          cancelledAt: b.cancelledAt,
          cancellationReason: b.cancellationReason || null,
          cancelledBy: b.cancelledByUser
            ? { username: b.cancelledByUser.username, role: b.cancelledByUser.role }
            : null,
        })),
        pagination: {
          page,
          limit,
          totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/bookings/:id (Get single booking details with full cancellation info)
router.get('/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { db } = await connectToDatabase();
    await syncCompletedBookings(db);

    const booking = await db
      .collection('bookings')
      .aggregate([
        { $match: { _id: new ObjectId(id) } },
        {
          $lookup: {
            from: 'venues',
            localField: 'venueId',
            foreignField: '_id',
            as: 'venue',
          },
        },
        {
          $lookup: {
            from: 'departments',
            localField: 'departmentId',
            foreignField: '_id',
            as: 'department',
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: 'cancelledBy',
            foreignField: '_id',
            as: 'cancelledByUser',
          },
        },
        { $unwind: { path: '$venue', preserveNullAndEmptyArrays: true } },
        { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
        { $unwind: { path: '$cancelledByUser', preserveNullAndEmptyArrays: true } },
      ])
      .next();

    if (!booking) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Booking not found' } });
      return;
    }

    // Authorization check: Dept user can only view their own
    if (
      req.user!.role === ROLES.DEPARTMENT_USER &&
      booking.departmentId.toString() !== req.user!.departmentId
    ) {
      res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied' } });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        id: booking._id.toString(),
        bookingReference: booking.bookingReference,
        bookingDate: booking.bookingDate,
        slotId: booking.slotId,
        slotLabel: SLOTS.find((s) => s.id === booking.slotId)?.label || booking.slotId,
        branch: booking.branch,
        bookedBy: booking.bookedBy,
        contactPhone: booking.contactPhone || '',
        contactEmail: booking.contactEmail || '',
        purpose: booking.purpose,
        status: booking.status,
        venue: booking.venue
          ? { id: booking.venue._id.toString(), name: booking.venue.name, code: booking.venue.code }
          : null,
        department: booking.department
          ? { id: booking.department._id.toString(), name: booking.department.name, code: booking.department.code }
          : null,
        documentAttachment: booking.documentAttachment || null,
        cancellationRequest: booking.cancellationRequest || null,
        createdAt: booking.createdAt,
        cancelledAt: booking.cancelledAt,
        cancellationReason: booking.cancellationReason || null,
        cancelledBy: booking.cancelledByUser
          ? { username: booking.cancelledByUser.username, role: booking.cancelledByUser.role }
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/bookings/:id/request-cancellation (Department User raises a cancellation request with genuine reason)
router.patch('/:id/request-cancellation', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { reason } = RequestCancellationSchema.parse(req.body);
    const { db } = await connectToDatabase();

    const booking = await db.collection('bookings').findOne({ _id: new ObjectId(id) });
    if (!booking) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Booking not found' } });
      return;
    }

    // Authorization: Department User can only request cancellation for their own department
    if (
      req.user!.role === ROLES.DEPARTMENT_USER &&
      booking.departmentId.toString() !== req.user!.departmentId
    ) {
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You can only request cancellation for your own department bookings' },
      });
      return;
    }

    if (booking.status === 'CANCELLED') {
      res.status(400).json({
        success: false,
        error: { code: 'ALREADY_CANCELLED', message: 'This booking has already been cancelled' },
      });
      return;
    }

    if (booking.status === 'COMPLETED' || isBookingConcluded(booking)) {
      if (booking.status !== 'COMPLETED') {
        await db.collection('bookings').updateOne(
          { _id: booking._id },
          { $set: { status: 'COMPLETED', completedAt: new Date(), updatedAt: new Date() } }
        );
      }
      res.status(400).json({
        success: false,
        error: { code: 'EVENT_COMPLETED', message: 'Cannot request cancellation for an event that has already concluded.' },
      });
      return;
    }

    if (booking.status === 'CANCELLATION_REQUESTED') {
      res.status(400).json({
        success: false,
        error: { code: 'ALREADY_REQUESTED', message: 'A cancellation request is already pending administrative review' },
      });
      return;
    }

    const now = new Date();
    const cancellationRequest = {
      reason: reason.trim(),
      requestedAt: now,
      requestedBy: req.user!._id,
      status: 'PENDING',
    };

    await db.collection('bookings').updateOne(
      { _id: booking._id },
      {
        $set: {
          status: 'CANCELLATION_REQUESTED',
          cancellationRequest,
          updatedAt: now,
        },
      }
    );

    // Asynchronously notify campus administrators of pending cancellation request (department user is NOT sent cancellation email)
    (async () => {
      try {
        const venue = await db.collection('venues').findOne({ _id: booking.venueId });
        sendAdminCancellationRequestAlert(
          booking,
          venue || { name: 'Institutional Venue' },
          reason.trim(),
          req.user?.username
        );
      } catch {}
    })();

    await logAuditEvent(db, {
      actorId: req.user!._id,
      actorRole: req.user!.role,
      action: 'BOOKING_CANCELLATION_REQUESTED',
      entityType: 'booking',
      entityId: booking._id,
      details: {
        bookingReference: booking.bookingReference,
        venueId: booking.venueId,
        date: booking.bookingDate,
        slotId: booking.slotId,
        reason: reason.trim(),
        requestedByUsername: req.user!.username,
      },
    });

    res.status(200).json({
      success: true,
      message: 'Cancellation request submitted successfully. It has been sent to the administrator for review.',
      data: {
        id: booking._id.toString(),
        bookingReference: booking.bookingReference,
        status: 'CANCELLATION_REQUESTED',
        cancellationRequest,
      },
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/bookings/:id/approve-cancellation (Super Admin approves cancellation request and releases slot)
router.patch(
  '/:id/approve-cancellation',
  requireAuth,
  requireRole([ROLES.SUPER_ADMIN]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { db } = await connectToDatabase();

      const booking = await db.collection('bookings').findOne({ _id: new ObjectId(id) });
      if (!booking) {
        res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Booking not found' } });
        return;
      }

      if (booking.status === 'CANCELLED') {
        res.status(400).json({
          success: false,
          error: { code: 'ALREADY_CANCELLED', message: 'This booking is already cancelled' },
        });
        return;
      }

      if (booking.status === 'COMPLETED' || isBookingConcluded(booking)) {
        res.status(400).json({
          success: false,
          error: { code: 'EVENT_COMPLETED', message: 'Cannot approve cancellation for an event that has already concluded' },
        });
        return;
      }

      const now = new Date();
      const finalReason =
        booking.cancellationRequest?.reason || booking.cancellationReason || 'Cancellation approved by administrator';

      await db.collection('bookings').updateOne(
        { _id: booking._id },
        {
          $set: {
            status: 'CANCELLED',
            cancelledAt: now,
            cancelledBy: req.user!._id,
            cancellationReason: finalReason,
            'cancellationRequest.status': 'APPROVED',
            'cancellationRequest.processedAt': now,
            'cancellationRequest.processedBy': req.user!._id,
            updatedAt: now,
          },
        }
      );

      // Asynchronous cancellation approval email dispatch to department with reasons
      (async () => {
        try {
          const venue = await db.collection('venues').findOne({ _id: booking.venueId });
          sendBookingCancellationApprovalNotification(
            booking,
            venue || { name: 'Institutional Venue' },
            finalReason,
            req.user?.username
          );
        } catch {}
      })();

      await logAuditEvent(db, {
        actorId: req.user!._id,
        actorRole: req.user!.role,
        action: 'BOOKING_CANCELLATION_APPROVED',
        entityType: 'booking',
        entityId: booking._id,
        details: {
          bookingReference: booking.bookingReference,
          venueId: booking.venueId,
          date: booking.bookingDate,
          slotId: booking.slotId,
          approvedByUsername: req.user!.username,
        },
      });

      res.status(200).json({
        success: true,
        message: 'Cancellation request approved. The booking is cancelled and the slot is now available.',
        data: {
          id: booking._id.toString(),
          bookingReference: booking.bookingReference,
          status: 'CANCELLED',
          cancelledAt: now,
          cancellationReason: finalReason,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/bookings/:id/reject-cancellation (Super Admin rejects cancellation request and restores confirmed status)
router.patch(
  '/:id/reject-cancellation',
  requireAuth,
  requireRole([ROLES.SUPER_ADMIN]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { adminRemarks } = RejectCancellationSchema.parse(req.body);
      const { db } = await connectToDatabase();

      const booking = await db.collection('bookings').findOne({ _id: new ObjectId(id) });
      if (!booking) {
        res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Booking not found' } });
        return;
      }

      if (booking.status !== 'CANCELLATION_REQUESTED') {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_STATUS',
            message: 'Only bookings with pending cancellation requests can be rejected',
          },
        });
        return;
      }

      const now = new Date();

      await db.collection('bookings').updateOne(
        { _id: booking._id },
        {
          $set: {
            status: 'CONFIRMED',
            'cancellationRequest.status': 'REJECTED',
            'cancellationRequest.adminRemarks': adminRemarks.trim(),
            'cancellationRequest.processedAt': now,
            'cancellationRequest.processedBy': req.user!._id,
            updatedAt: now,
          },
        }
      );

      await logAuditEvent(db, {
        actorId: req.user!._id,
        actorRole: req.user!.role,
        action: 'BOOKING_CANCELLATION_REJECTED',
        entityType: 'booking',
        entityId: booking._id,
        details: {
          bookingReference: booking.bookingReference,
          venueId: booking.venueId,
          date: booking.bookingDate,
          slotId: booking.slotId,
          adminRemarks: adminRemarks.trim(),
          rejectedByUsername: req.user!.username,
        },
      });

      // Asynchronous rejection email dispatch to department organizer with reasons
      (async () => {
        try {
          const venue = await db.collection('venues').findOne({ _id: booking.venueId });
          sendBookingCancellationRejectionNotification(
            booking,
            venue || { name: 'Institutional Venue' },
            adminRemarks.trim(),
            booking.cancellationRequest?.reason,
            req.user?.username
          );
        } catch {}
      })();

      res.status(200).json({
        success: true,
        message: 'Cancellation request rejected. The booking remains confirmed.',
        data: {
          id: booking._id.toString(),
          bookingReference: booking.bookingReference,
          status: 'CONFIRMED',
          adminRemarks: adminRemarks.trim(),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/bookings/:id/cancel (Direct Cancellation by Super Admin only)
router.patch(
  '/:id/cancel',
  requireAuth,
  requireRole([ROLES.SUPER_ADMIN]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { reason } = CancelBookingSchema.parse(req.body);
      const { db } = await connectToDatabase();

      const booking = await db.collection('bookings').findOne({ _id: new ObjectId(id) });
      if (!booking) {
        res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Booking not found' } });
        return;
      }

      if (booking.status === 'CANCELLED') {
        res.status(400).json({
          success: false,
          error: { code: 'ALREADY_CANCELLED', message: 'This booking is already cancelled' },
        });
        return;
      }

      if (booking.status === 'COMPLETED' || isBookingConcluded(booking)) {
        res.status(400).json({
          success: false,
          error: { code: 'EVENT_COMPLETED', message: 'Cannot approve cancellation for an event that has already concluded' },
        });
        return;
      }

      const now = new Date();
      const cancellationReason = reason && reason.trim().length > 0 ? reason.trim() : 'Directly cancelled by administrator';

      await db.collection('bookings').updateOne(
        { _id: booking._id },
        {
          $set: {
            status: 'CANCELLED',
            cancelledAt: now,
            cancelledBy: req.user!._id,
            cancellationReason,
            updatedAt: now,
          },
        }
      );

      // Asynchronous fire-and-forget cancellation email dispatch
      (async () => {
        try {
          const venue = await db.collection('venues').findOne({ _id: booking.venueId });
          sendBookingCancellationNotification(
            booking,
            venue || { name: 'Institutional Venue' },
            cancellationReason,
            req.user?.username
          );
        } catch {}
      })();

      await logAuditEvent(db, {
        actorId: req.user!._id,
        actorRole: req.user!.role,
        action: 'BOOKING_CANCELLED',
        entityType: 'booking',
        entityId: booking._id,
        details: {
          bookingReference: booking.bookingReference,
          venueId: booking.venueId,
          date: booking.bookingDate,
          slotId: booking.slotId,
          reason: cancellationReason,
          cancelledByUsername: req.user!.username,
        },
      });

      res.status(200).json({
        success: true,
        message: 'Booking cancelled successfully. The venue slot has been released.',
        data: {
          id: booking._id.toString(),
          bookingReference: booking.bookingReference,
          status: 'CANCELLED',
          cancelledAt: now,
          cancellationReason,
          cancelledBy: { username: req.user!.username, role: req.user!.role },
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
