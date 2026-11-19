import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ObjectId } from 'mongodb';
import { connectToDatabase } from '../lib/mongodb.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES } from '../config/constants.js';
import { logAuditEvent } from '../lib/audit.js';

const router = Router();

const CreateVenueSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().toUpperCase().min(2).max(20).regex(/^[A-Z0-9_-]+$/, 'Alphanumeric code only'),
});

const UpdateVenueSchema = z.object({
  name: z.string().trim().min(2).max(100),
});

const UpdateVenueStatusSchema = z.object({
  isActive: z.boolean(),
});

// GET /api/venues (Active venues for booking)
router.get('/', requireAuth, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { db } = await connectToDatabase();
    const venues = await db
      .collection('venues')
      .find({ isActive: true })
      .sort({ name: 1 })
      .toArray();

    res.status(200).json({
      success: true,
      data: venues.map((v) => ({
        id: v._id.toString(),
        name: v.name,
        code: v.code,
        isActive: v.isActive,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/venues/admin/all (Super Admin master list)
router.get(
  '/admin/all',
  requireAuth,
  requireRole([ROLES.SUPER_ADMIN]),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const { db } = await connectToDatabase();
      const venues = await db.collection('venues').find().sort({ createdAt: -1 }).toArray();

      // Aggregate bookings count per venue
      const bookingCounts = await db
        .collection('bookings')
        .aggregate([
          { $group: { _id: '$venueId', totalBookings: { $sum: 1 } } },
        ])
        .toArray();

      const countsMap = new Map(bookingCounts.map((b) => [b._id.toString(), b.totalBookings]));

      res.status(200).json({
        success: true,
        data: venues.map((v) => ({
          id: v._id.toString(),
          name: v.name,
          code: v.code,
          isActive: v.isActive,
          totalBookings: countsMap.get(v._id.toString()) || 0,
          createdAt: v.createdAt,
          updatedAt: v.updatedAt,
        })),
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/venues/admin (Super Admin create venue)
router.post(
  '/admin',
  requireAuth,
  requireRole([ROLES.SUPER_ADMIN]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, code } = CreateVenueSchema.parse(req.body);
      const { db } = await connectToDatabase();

      const existing = await db.collection('venues').findOne({ code });
      if (existing) {
        res.status(409).json({
          success: false,
          error: { code: 'DUPLICATE_VENUE_CODE', message: `Venue code '${code}' already exists` },
        });
        return;
      }

      const now = new Date();
      const result = await db.collection('venues').insertOne({
        name,
        code,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });

      await logAuditEvent(db, {
        actorId: req.user!._id,
        actorRole: req.user!.role,
        action: 'VENUE_CREATED',
        entityType: 'venue',
        entityId: result.insertedId,
        details: { name, code },
      });

      res.status(201).json({
        success: true,
        message: 'Venue created successfully',
        data: {
          id: result.insertedId.toString(),
          name,
          code,
          isActive: true,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/venues/admin/:id (Super Admin update venue name)
router.patch(
  '/admin/:id',
  requireAuth,
  requireRole([ROLES.SUPER_ADMIN]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { name } = UpdateVenueSchema.parse(req.body);
      const { db } = await connectToDatabase();

      const result = await db.collection('venues').findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set: { name, updatedAt: new Date() } },
        { returnDocument: 'after' }
      );

      if (!result) {
        res.status(404).json({ success: false, error: { code: 'VENUE_NOT_FOUND', message: 'Venue not found' } });
        return;
      }

      await logAuditEvent(db, {
        actorId: req.user!._id,
        actorRole: req.user!.role,
        action: 'VENUE_UPDATED',
        entityType: 'venue',
        entityId: new ObjectId(id),
        details: { newName: name },
      });

      res.status(200).json({
        success: true,
        message: 'Venue updated successfully',
        data: {
          id: result._id.toString(),
          name: result.name,
          code: result.code,
          isActive: result.isActive,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/venues/admin/:id/status (Super Admin toggle active/inactive)
router.patch(
  '/admin/:id/status',
  requireAuth,
  requireRole([ROLES.SUPER_ADMIN]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { isActive } = UpdateVenueStatusSchema.parse(req.body);
      const { db } = await connectToDatabase();

      const result = await db.collection('venues').findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set: { isActive, updatedAt: new Date() } },
        { returnDocument: 'after' }
      );

      if (!result) {
        res.status(404).json({ success: false, error: { code: 'VENUE_NOT_FOUND', message: 'Venue not found' } });
        return;
      }

      await logAuditEvent(db, {
        actorId: req.user!._id,
        actorRole: req.user!.role,
        action: 'VENUE_STATUS_CHANGED',
        entityType: 'venue',
        entityId: new ObjectId(id),
        details: { isActive },
      });

      res.status(200).json({
        success: true,
        message: `Venue ${isActive ? 'activated' : 'deactivated'} successfully`,
        data: {
          id: result._id.toString(),
          name: result.name,
          code: result.code,
          isActive: result.isActive,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/venues/admin/:id (Super Admin delete venue)
router.delete(
  '/admin/:id',
  requireAuth,
  requireRole([ROLES.SUPER_ADMIN]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { db } = await connectToDatabase();

      const venue = await db.collection('venues').findOne({ _id: new ObjectId(id) });
      if (!venue) {
        res.status(404).json({ success: false, error: { code: 'VENUE_NOT_FOUND', message: 'Venue not found' } });
        return;
      }

      // Check for active / confirmed bookings
      const activeBookingsCount = await db.collection('bookings').countDocuments({
        venueId: new ObjectId(id),
        status: { $in: ['CONFIRMED', 'CANCELLATION_REQUESTED'] },
      });

      if (activeBookingsCount > 0) {
        res.status(400).json({
          success: false,
          error: {
            code: 'CANNOT_DELETE_ACTIVE_VENUE',
            message: `Cannot delete '${venue.name}' because it has ${activeBookingsCount} active confirmed booking(s). Please cancel bookings or deactivate the venue instead.`,
          },
        });
        return;
      }

      await db.collection('venues').deleteOne({ _id: new ObjectId(id) });

      await logAuditEvent(db, {
        actorId: req.user!._id,
        actorRole: req.user!.role,
        action: 'VENUE_DELETED',
        entityType: 'venue',
        entityId: new ObjectId(id),
        details: { name: venue.name, code: venue.code },
      });

      res.status(200).json({
        success: true,
        message: `Venue '${venue.name}' deleted successfully`,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;

