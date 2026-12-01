import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { ObjectId } from 'mongodb';
import { connectToDatabase } from '../lib/mongodb.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES, SLOTS } from '../config/constants.js';
import { logAuditEvent } from '../lib/audit.js';
import { syncCompletedBookings } from '../lib/bookings-helper.js';

const router = Router();

// Apply auth and Super Admin role guard to all routes in this module
router.use(requireAuth);
router.use(requireRole([ROLES.SUPER_ADMIN]));

const CreateDepartmentSchema = z.object({
  name: z.string().trim().min(3).max(100),
  code: z.string().trim().toUpperCase().min(2).max(10).regex(/^[A-Z0-9]+$/, 'Alphanumeric code only'),
  initialUsername: z.string().trim().toLowerCase().min(3).max(50).optional(),
  initialPassword: z.string().min(8).max(100).optional(),
  initialEmail: z.string().trim().toLowerCase().email('Please provide a valid institutional email').optional(),
});

const UpdateDepartmentSchema = z.object({
  name: z.string().trim().min(3).max(100),
});

const ResetPasswordSchema = z.object({
  newPassword: z.string().min(8, 'Password must be at least 8 characters long'),
});

const CreateUserSchema = z.object({
  username: z.string().trim().toLowerCase().min(3).max(50).regex(/^[a-z0-9_.-]+$/, 'Lowercase alphanumeric, dots, and underscores only'),
  email: z.string().trim().toLowerCase().email('Please provide a valid institutional email for 2FA OTP delivery'),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
  role: z.enum([ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_USER]),
  departmentId: z.string().optional().nullable(),
});

const UpdateUserSchema = z.object({
  username: z.string().trim().toLowerCase().min(3).max(50).regex(/^[a-z0-9_.-]+$/, 'Lowercase alphanumeric, dots, and underscores only').optional(),
  email: z.string().trim().toLowerCase().email('Please provide a valid institutional email for 2FA OTP delivery').optional(),
  departmentId: z.string().optional().nullable(),
  role: z.enum([ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_USER]).optional(),
  isActive: z.boolean().optional(),
});

// -------------------------------------------------------------
// 1. DEPARTMENT MANAGEMENT
// -------------------------------------------------------------

// GET /api/admin/departments
router.get('/departments', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { db } = await connectToDatabase();
    const departments = await db.collection('departments').find().sort({ name: 1 }).toArray();

    // Fetch user accounts for each department
    const deptIds = departments.map((d) => d._id);
    const users = await db
      .collection('users')
      .find({ departmentId: { $in: deptIds } })
      .toArray();

    const userMap = new Map(users.map((u) => [u.departmentId.toString(), u]));

    res.status(200).json({
      success: true,
      data: departments.map((d) => {
        const u = userMap.get(d._id.toString());
        return {
          id: d._id.toString(),
          name: d.name,
          code: d.code,
          isActive: d.isActive,
          createdAt: d.createdAt,
          user: u
            ? {
                id: u._id.toString(),
                username: u.username,
                email: u.email || null,
                isActive: u.isActive,
              }
            : null,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/departments
router.post('/departments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = CreateDepartmentSchema.parse(req.body);
    const { db } = await connectToDatabase();

    const existing = await db.collection('departments').findOne({ code: data.code });
    if (existing) {
      res.status(409).json({
        success: false,
        error: { code: 'DUPLICATE_DEPT_CODE', message: `Department code '${data.code}' already exists` },
      });
      return;
    }

    const now = new Date();
    const deptResult = await db.collection('departments').insertOne({
      name: data.name,
      code: data.code,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    let createdUser = null;
    if (data.initialUsername && data.initialPassword) {
      const existingUser = await db.collection('users').findOne({ username: data.initialUsername });
      if (existingUser) {
        res.status(409).json({
          success: false,
          error: { code: 'DUPLICATE_USERNAME', message: `Username '${data.initialUsername}' is already taken` },
        });
        return;
      }

      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(data.initialPassword, salt);

      const userResult = await db.collection('users').insertOne({
        username: data.initialUsername,
        email: data.initialEmail || null,
        passwordHash,
        role: ROLES.DEPARTMENT_USER,
        departmentId: deptResult.insertedId,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });

      createdUser = {
        id: userResult.insertedId.toString(),
        username: data.initialUsername,
        email: data.initialEmail || null,
      };
    }

    await logAuditEvent(db, {
      actorId: req.user!._id,
      actorRole: req.user!.role,
      action: 'DEPARTMENT_CREATED',
      entityType: 'department',
      entityId: deptResult.insertedId,
      details: { name: data.name, code: data.code },
    });

    res.status(201).json({
      success: true,
      message: 'Department registered successfully',
      data: {
        id: deptResult.insertedId.toString(),
        name: data.name,
        code: data.code,
        isActive: true,
        user: createdUser,
      },
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/departments/:id
router.patch('/departments/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { name } = UpdateDepartmentSchema.parse(req.body);
    const { db } = await connectToDatabase();

    const result = await db.collection('departments').findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { name, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );

    if (!result) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Department not found' } });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Department name updated',
      data: { id: result._id.toString(), name: result.name, code: result.code, isActive: result.isActive },
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/departments/:id/status
router.patch('/departments/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
    const { db } = await connectToDatabase();

    const result = await db.collection('departments').findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { isActive, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );

    if (!result) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Department not found' } });
      return;
    }

    await logAuditEvent(db, {
      actorId: req.user!._id,
      actorRole: req.user!.role,
      action: 'DEPARTMENT_STATUS_CHANGED',
      entityType: 'department',
      entityId: new ObjectId(id),
      details: { isActive },
    });

    res.status(200).json({
      success: true,
      message: `Department ${isActive ? 'activated' : 'deactivated'} successfully`,
      data: { id: result._id.toString(), isActive: result.isActive },
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/departments/:id
router.delete('/departments/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { db } = await connectToDatabase();

    const dept = await db.collection('departments').findOne({ _id: new ObjectId(id) });
    if (!dept) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Department not found' } });
      return;
    }

    // Check for active confirmed bookings
    const activeBookingsCount = await db.collection('bookings').countDocuments({
      departmentId: new ObjectId(id),
      status: 'CONFIRMED',
    });

    if (activeBookingsCount > 0) {
      res.status(400).json({
        success: false,
        error: {
          code: 'CANNOT_DELETE_ACTIVE_DEPARTMENT',
          message: `Cannot delete department '${dept.name}' because it has ${activeBookingsCount} active confirmed booking(s). Please cancel bookings or deactivate the department instead.`,
        },
      });
      return;
    }

    // Disassociate any users assigned to this department
    await db.collection('users').updateMany(
      { departmentId: dept._id },
      { $set: { departmentId: null, updatedAt: new Date() } }
    );

    await db.collection('departments').deleteOne({ _id: new ObjectId(id) });

    await logAuditEvent(db, {
      actorId: req.user!._id,
      actorRole: req.user!.role,
      action: 'DEPARTMENT_DELETED',
      entityType: 'department',
      entityId: new ObjectId(id),
      details: { name: dept.name, code: dept.code },
    });

    res.status(200).json({
      success: true,
      message: `Department '${dept.name}' deleted successfully`,
    });
  } catch (err) {
    next(err);
  }
});

// -------------------------------------------------------------
// 2. USER CREDENTIAL & PASSWORD MANAGEMENT
// -------------------------------------------------------------

// GET /api/admin/users
router.get('/users', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { db } = await connectToDatabase();
    const users = await db
      .collection('users')
      .aggregate([
        {
          $lookup: {
            from: 'departments',
            localField: 'departmentId',
            foreignField: '_id',
            as: 'department',
          },
        },
        { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
        { $sort: { username: 1 } },
      ])
      .toArray();

    res.status(200).json({
      success: true,
      data: users.map((u) => ({
        id: u._id.toString(),
        username: u.username,
        email: u.email || null,
        role: u.role,
        isActive: u.isActive,
        department: u.department
          ? { id: u.department._id.toString(), name: u.department.name, code: u.department.code }
          : null,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users/:id/reset-password
router.post('/users/:id/reset-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { newPassword } = ResetPasswordSchema.parse(req.body);
    const { db } = await connectToDatabase();

    const user = await db.collection('users').findOne({ _id: new ObjectId(id) });
    if (!user) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    await db.collection('users').updateOne(
      { _id: user._id },
      { $set: { passwordHash, updatedAt: new Date() } }
    );

    await logAuditEvent(db, {
      actorId: req.user!._id,
      actorRole: req.user!.role,
      action: 'ADMIN_PASSWORD_RESET',
      entityType: 'user',
      entityId: user._id,
      details: { targetUsername: user.username },
    });

    res.status(200).json({
      success: true,
      message: `Password reset successfully for user '${user.username}'`,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users (Create User)
router.post('/users', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = CreateUserSchema.parse(req.body);
    const { db } = await connectToDatabase();

    const existing = await db.collection('users').findOne({ username: data.username });
    if (existing) {
      res.status(409).json({
        success: false,
        error: { code: 'DUPLICATE_USERNAME', message: `Username '${data.username}' is already taken.` },
      });
      return;
    }

    let deptObjectId: ObjectId | null = null;
    if (data.departmentId) {
      deptObjectId = new ObjectId(data.departmentId);
      const deptExists = await db.collection('departments').findOne({ _id: deptObjectId });
      if (!deptExists) {
        res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Assigned academic department not found' },
        });
        return;
      }
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(data.password, salt);
    const now = new Date();

    const insertResult = await db.collection('users').insertOne({
      username: data.username,
      email: data.email,
      passwordHash,
      role: data.role,
      departmentId: deptObjectId,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    await logAuditEvent(db, {
      actorId: req.user!._id,
      actorRole: req.user!.role,
      action: 'USER_CREATED',
      entityType: 'user',
      entityId: insertResult.insertedId,
      details: { username: data.username, email: data.email, role: data.role, departmentId: data.departmentId },
    });

    res.status(201).json({
      success: true,
      message: `User account '${data.username}' created successfully`,
      data: {
        id: insertResult.insertedId.toString(),
        username: data.username,
        email: data.email,
        role: data.role,
        departmentId: data.departmentId || null,
        isActive: true,
      },
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id (Update User - including username change)
router.patch('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const data = UpdateUserSchema.parse(req.body);
    const { db } = await connectToDatabase();

    const user = await db.collection('users').findOne({ _id: new ObjectId(id) });
    if (!user) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }

    const updates: Record<string, any> = { updatedAt: new Date() };

    // If username is changing, ensure uniqueness
    if (data.username && data.username !== user.username) {
      const existingUser = await db.collection('users').findOne({
        username: data.username,
        _id: { $ne: user._id },
      });
      if (existingUser) {
        res.status(409).json({
          success: false,
          error: { code: 'DUPLICATE_USERNAME', message: `Username '${data.username}' is already in use by another account.` },
        });
        return;
      }
      updates.username = data.username;
    }

    if (data.role !== undefined) {
      updates.role = data.role;
    }

    if (data.email !== undefined) {
      updates.email = data.email;
    }

    if (data.isActive !== undefined) {
      updates.isActive = data.isActive;
    }

    if (data.departmentId !== undefined) {
      if (data.departmentId === null || data.departmentId === '') {
        updates.departmentId = null;
      } else {
        const deptId = new ObjectId(data.departmentId);
        const dept = await db.collection('departments').findOne({ _id: deptId });
        if (!dept) {
          res.status(404).json({
            success: false,
            error: { code: 'NOT_FOUND', message: 'Assigned academic department not found' },
          });
          return;
        }
        updates.departmentId = deptId;
      }
    }

    await db.collection('users').updateOne(
      { _id: user._id },
      { $set: updates }
    );

    await logAuditEvent(db, {
      actorId: req.user!._id,
      actorRole: req.user!.role,
      action: 'USER_UPDATED',
      entityType: 'user',
      entityId: user._id,
      details: { previousUsername: user.username, ...updates },
    });

    res.status(200).json({
      success: true,
      message: `User '${data.username || user.username}' updated successfully`,
      data: {
        id: user._id.toString(),
        username: data.username || user.username,
        email: updates.email !== undefined ? updates.email : (user.email || null),
        role: updates.role || user.role,
        isActive: updates.isActive !== undefined ? updates.isActive : user.isActive,
        departmentId: updates.departmentId !== undefined ? (updates.departmentId ? updates.departmentId.toString() : null) : (user.departmentId ? user.departmentId.toString() : null),
      },
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/users/:id (Super Admin delete user)
router.delete('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { db } = await connectToDatabase();

    const userToDelete = await db.collection('users').findOne({ _id: new ObjectId(id) });
    if (!userToDelete) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }

    // Prevent self-deletion
    if (req.user!._id.toString() === id) {
      res.status(400).json({
        success: false,
        error: { code: 'CANNOT_DELETE_SELF', message: 'You cannot delete your own logged-in administrator account.' },
      });
      return;
    }

    await db.collection('users').deleteOne({ _id: new ObjectId(id) });

    await logAuditEvent(db, {
      actorId: req.user!._id,
      actorRole: req.user!.role,
      action: 'USER_DELETED',
      entityType: 'user',
      entityId: new ObjectId(id),
      details: { username: userToDelete.username, role: userToDelete.role },
    });

    res.status(200).json({
      success: true,
      message: `User account '${userToDelete.username}' deleted successfully`,
    });
  } catch (err) {
    next(err);
  }
});

// -------------------------------------------------------------
// 3. ADMIN DASHBOARD KPI METRICS
// -------------------------------------------------------------

// GET /api/admin/dashboard
router.get('/dashboard', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { db } = await connectToDatabase();
    await syncCompletedBookings(db);

    const [
      bookingStats,
      activeVenuesCount,
      activeDeptsCount,
      venues,
      upcomingBookings,
      recentLogs,
    ] = await Promise.all([
      db
        .collection('bookings')
        .aggregate([
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              confirmed: { $sum: { $cond: [{ $eq: ['$status', 'CONFIRMED'] }, 1, 0] } },
              cancelled: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } },
            },
          },
        ])
        .toArray(),
      db.collection('venues').countDocuments({ isActive: true }),
      db.collection('departments').countDocuments({ isActive: true }),
      db.collection('venues').find().toArray(),
      db
        .collection('bookings')
        .aggregate([
          { $match: { status: 'CONFIRMED' } },
          { $sort: { bookingDate: 1, slotId: 1 } },
          { $limit: 8 },
          {
            $lookup: { from: 'venues', localField: 'venueId', foreignField: '_id', as: 'venue' },
          },
          {
            $lookup: { from: 'departments', localField: 'departmentId', foreignField: '_id', as: 'dept' },
          },
          { $unwind: { path: '$venue', preserveNullAndEmptyArrays: true } },
          { $unwind: { path: '$dept', preserveNullAndEmptyArrays: true } },
        ])
        .toArray(),
      db.collection('auditLogs').find().sort({ createdAt: -1 }).limit(10).toArray(),
    ]);

    const totalBookings = bookingStats[0]?.total || 0;
    const confirmedBookings = bookingStats[0]?.confirmed || 0;
    const cancelledBookings = bookingStats[0]?.cancelled || 0;

    // Utilization calculation per venue (Confirmed + Completed)
    const venueBookings = await db
      .collection('bookings')
      .aggregate([
        { $match: { status: { $in: ['CONFIRMED', 'COMPLETED'] } } },
        { $group: { _id: '$venueId', count: { $sum: 1 } } },
      ])
      .toArray();

    const venueCounts = new Map(venueBookings.map((vb) => [vb._id.toString(), vb.count]));

    const venueUtilization = venues.map((v) => ({
      id: v._id.toString(),
      name: v.name,
      code: v.code,
      isActive: v.isActive,
      confirmedCount: venueCounts.get(v._id.toString()) || 0,
    }));

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalBookings,
          confirmedBookings,
          cancelledBookings,
          activeVenuesCount,
          activeDeptsCount,
        },
        venueUtilization,
        upcomingBookings: upcomingBookings.map((b) => ({
          id: b._id.toString(),
          bookingReference: b.bookingReference,
          bookingDate: b.bookingDate,
          slotId: b.slotId,
          slotLabel: SLOTS.find((s) => s.id === b.slotId)?.label || b.slotId,
          venueName: b.venue?.name || 'Unknown',
          venueCode: b.venue?.code || 'N/A',
          deptName: b.dept?.name || 'Unknown',
          deptCode: b.dept?.code || 'N/A',
          purposeTitle: b.purpose?.title,
          bookedBy: b.bookedBy,
        })),
        recentLogs: recentLogs.map((l) => ({
          id: l._id.toString(),
          action: l.action,
          actorRole: l.actorRole,
          entityType: l.entityType,
          createdAt: l.createdAt,
          details: l.details,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;

