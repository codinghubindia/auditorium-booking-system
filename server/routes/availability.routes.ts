import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { connectToDatabase } from '../lib/mongodb.js';
import { requireAuth } from '../middleware/auth.js';
import { SLOTS, SlotId } from '../config/constants.js';
import { syncCompletedBookings } from '../lib/bookings-helper.js';

const router = Router();

const AvailabilityQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD')
    .refine((val) => !isNaN(Date.parse(val)), 'Invalid calendar date'),
});

// GET /api/availability?date=YYYY-MM-DD
router.get('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { date } = AvailabilityQuerySchema.parse(req.query);
    const { db } = await connectToDatabase();
    await syncCompletedBookings(db);

    const requestingDeptId = req.user?.departmentId;

    // 1. Fetch all active venues
    const activeVenues = await db
      .collection('venues')
      .find({ isActive: true })
      .sort({ name: 1 })
      .toArray();

    // 2. Query all active or completed bookings (CONFIRMED, CANCELLATION_REQUESTED, COMPLETED) for the specified date
    const confirmedBookings = await db
      .collection('bookings')
      .aggregate([
        { $match: { bookingDate: date, status: { $in: ['CONFIRMED', 'CANCELLATION_REQUESTED', 'COMPLETED'] } } },
        {
          $lookup: {
            from: 'departments',
            localField: 'departmentId',
            foreignField: '_id',
            as: 'department',
          },
        },
        { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
      ])
      .toArray();

    // Index bookings by venueId and slotId
    // Key: `${venueId}_${slotId}`
    const bookingMap = new Map<string, any>();
    for (const b of confirmedBookings) {
      bookingMap.set(`${b.venueId.toString()}_${b.slotId}`, b);
    }

    // 3. Assemble availability matrix
    const venueMatrix = activeVenues.map((venue) => {
      const venueIdStr = venue._id.toString();
      const availability: Record<SlotId, 'AVAILABLE' | 'BOOKED'> = {
        SLOT_1: 'AVAILABLE',
        SLOT_2: 'AVAILABLE',
        SLOT_3: 'AVAILABLE',
      };

      const myBookings: Record<string, { bookingId: string; reference: string; isOwner: boolean }> = {};
      const slotBookings: Record<
        SlotId,
        {
          bookingId: string;
          reference: string;
          deptName: string;
          deptCode: string;
          purposeTitle: string;
          bookedBy: string;
          isOwner: boolean;
        } | null
      > = {
        SLOT_1: null,
        SLOT_2: null,
        SLOT_3: null,
      };

      for (const slot of SLOTS) {
        const slotKey = `${venueIdStr}_${slot.id}`;
        const existingBooking = bookingMap.get(slotKey);

        if (existingBooking) {
          availability[slot.id] = 'BOOKED';

          const isOwner = Boolean(
            requestingDeptId &&
            existingBooking.departmentId &&
            existingBooking.departmentId.toString() === requestingDeptId.toString()
          );

          slotBookings[slot.id] = {
            bookingId: existingBooking._id.toString(),
            reference: existingBooking.bookingReference,
            deptName: existingBooking.department?.name || existingBooking.branch || 'Campus Department',
            deptCode: existingBooking.department?.code || existingBooking.branch || 'DEPT',
            purposeTitle: existingBooking.purpose?.title || 'Academic Session',
            bookedBy: existingBooking.bookedBy || 'Faculty Coordinator',
            isOwner,
          };

          if (isOwner) {
            myBookings[slot.id] = {
              bookingId: existingBooking._id.toString(),
              reference: existingBooking.bookingReference,
              isOwner: true,
            };
          }
        }
      }

      return {
        id: venueIdStr,
        name: venue.name,
        code: venue.code,
        availability,
        myBookings,
        slotBookings,
      };
    });

    // 4. Summarize all bookings of the day across campus
    const bookingsOfTheDay = confirmedBookings.map((b) => ({
      id: b._id.toString(),
      bookingReference: b.bookingReference,
      venueId: b.venueId.toString(),
      slotId: b.slotId,
      slotLabel: SLOTS.find((s) => s.id === b.slotId)?.label || b.slotId,
      branch: b.branch,
      bookedBy: b.bookedBy,
      purposeTitle: b.purpose?.title || 'Academic Event',
      deptName: b.department?.name || b.branch || 'Department',
      deptCode: b.department?.code || b.branch || 'DEPT',
      isOwner: Boolean(
        requestingDeptId &&
        b.departmentId &&
        b.departmentId.toString() === requestingDeptId.toString()
      ),
    }));

    res.status(200).json({
      success: true,
      data: {
        date,
        slotsConfig: SLOTS.map((s) => ({
          id: s.id,
          label: s.label,
          duration: `${s.durationHours}h`,
        })),
        venues: venueMatrix,
        bookingsOfTheDay,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;

