import { Router, Request, Response, NextFunction } from 'express';
import { ObjectId } from 'mongodb';
import ExcelJS from 'exceljs';
import { stringify } from 'csv-stringify';
import { connectToDatabase } from '../lib/mongodb.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES, SLOTS } from '../config/constants.js';
import { logAuditEvent } from '../lib/audit.js';
import { syncCompletedBookings } from '../lib/bookings-helper.js';

const router = Router();

router.use(requireAuth);
router.use(requireRole([ROLES.SUPER_ADMIN]));

// Build matching query from filters
function buildReportFilter(query: any): Record<string, any> {
  const filter: Record<string, any> = {};

  if (query.departmentId) {
    filter.departmentId = new ObjectId(query.departmentId as string);
  }

  if (query.venueId) {
    filter.venueId = new ObjectId(query.venueId as string);
  }

  if (query.status && ['CONFIRMED', 'COMPLETED', 'CANCELLATION_REQUESTED', 'CANCELLED'].includes(query.status as string)) {
    filter.status = query.status;
  }

  if (query.from || query.to) {
    filter.bookingDate = {};
    if (query.from) filter.bookingDate.$gte = query.from;
    if (query.to) filter.bookingDate.$lte = query.to;
  }

  return filter;
}

// Sanitize string against spreadsheet formula injection
function sanitizeCell(val: any): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/^[=+\-@]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

// GET /api/admin/reports (Preview / paginated table)
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { db } = await connectToDatabase();
    await syncCompletedBookings(db);
    const filter = buildReportFilter(req.query);

    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 25));
    const skip = (page - 1) * limit;

    const [records, totalCount] = await Promise.all([
      db
        .collection('bookings')
        .aggregate([
          { $match: filter },
          { $sort: { bookingDate: -1, createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: { from: 'venues', localField: 'venueId', foreignField: '_id', as: 'venue' },
          },
          {
            $lookup: { from: 'departments', localField: 'departmentId', foreignField: '_id', as: 'department' },
          },
          { $unwind: { path: '$venue', preserveNullAndEmptyArrays: true } },
          { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
        ])
        .toArray(),
      db.collection('bookings').countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: {
        records: records.map((r) => ({
          id: r._id.toString(),
          bookingReference: r.bookingReference,
          bookingDate: r.bookingDate,
          slotId: r.slotId,
          slotLabel: SLOTS.find((s) => s.id === r.slotId)?.label || r.slotId,
          branch: r.branch,
          bookedBy: r.bookedBy,
          purposeTitle: r.purpose?.title,
          purposeDescription: r.purpose?.description,
          contactPhone: r.contactPhone || '',
          contactEmail: r.contactEmail || '',
          cancellationReason: r.cancellationReason || null,
          status: r.status,
          venueName: r.venue?.name || 'N/A',
          venueCode: r.venue?.code || 'N/A',
          departmentName: r.department?.name || 'N/A',
          departmentCode: r.department?.code || 'N/A',
          createdAt: r.createdAt,
          cancelledAt: r.cancelledAt,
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

// GET /api/admin/reports/export?format=xlsx|csv
router.get('/export', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { format } = req.query;
    if (format !== 'xlsx' && format !== 'csv') {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_FORMAT', message: "Export format must be 'xlsx' or 'csv'" },
      });
      return;
    }

    const { db } = await connectToDatabase();
    await syncCompletedBookings(db);
    const filter = buildReportFilter(req.query);

    // Fetch matching bookings with lookup
    const records = await db
      .collection('bookings')
      .aggregate([
        { $match: filter },
        { $sort: { bookingDate: -1, createdAt: -1 } },
        { $limit: 5000 }, // Serverless memory ceiling safeguard
        {
          $lookup: { from: 'venues', localField: 'venueId', foreignField: '_id', as: 'venue' },
        },
        {
          $lookup: { from: 'departments', localField: 'departmentId', foreignField: '_id', as: 'department' },
        },
        { $unwind: { path: '$venue', preserveNullAndEmptyArrays: true } },
        { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
      ])
      .toArray();

    const timestampStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    await logAuditEvent(db, {
      actorId: req.user!._id,
      actorRole: req.user!.role,
      action: 'REPORT_EXPORTED',
      entityType: 'system',
      details: { format, count: records.length, filter: req.query },
    });

    // 1. CSV EXPORT
    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="auditorium_bookings_${timestampStr}.csv"`
      );

      const columns = [
        'Booking Reference',
        'Department Name',
        'Department Code',
        'Branch',
        'Venue Name',
        'Venue Code',
        'Booking Date',
        'Time Slot',
        'Booked By',
        'Contact Mobile',
        'Contact Email',
        'Purpose Title',
        'Purpose Description',
        'Status',
        'Created At',
        'Cancelled At',
        'Cancellation Reason',
      ];

      const stringifier = stringify({ header: true, columns });
      stringifier.pipe(res);

      for (const r of records) {
        const slotLabel = SLOTS.find((s) => s.id === r.slotId)?.label || r.slotId;
        stringifier.write([
          sanitizeCell(r.bookingReference),
          sanitizeCell(r.department?.name || 'N/A'),
          sanitizeCell(r.department?.code || 'N/A'),
          sanitizeCell(r.branch),
          sanitizeCell(r.venue?.name || 'N/A'),
          sanitizeCell(r.venue?.code || 'N/A'),
          sanitizeCell(r.bookingDate),
          sanitizeCell(`${r.slotId} (${slotLabel})`),
          sanitizeCell(r.bookedBy),
          sanitizeCell(r.contactPhone || 'N/A'),
          sanitizeCell(r.contactEmail || 'N/A'),
          sanitizeCell(r.purpose?.title),
          sanitizeCell(r.purpose?.description),
          sanitizeCell(r.status),
          sanitizeCell(r.createdAt ? new Date(r.createdAt).toISOString() : ''),
          sanitizeCell(r.cancelledAt ? new Date(r.cancelledAt).toISOString() : 'N/A'),
          sanitizeCell(r.cancellationReason || 'N/A'),
        ]);
      }
      stringifier.end();
      return;
    }

    // 2. EXCEL (.XLSX) EXPORT
    if (format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'College Auditorium Booking System';
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet('Bookings Report');

      worksheet.columns = [
        { header: 'Booking Ref', key: 'ref', width: 22 },
        { header: 'Department', key: 'deptName', width: 30 },
        { header: 'Dept Code', key: 'deptCode', width: 12 },
        { header: 'Branch', key: 'branch', width: 15 },
        { header: 'Venue', key: 'venueName', width: 22 },
        { header: 'Venue Code', key: 'venueCode', width: 12 },
        { header: 'Booking Date', key: 'date', width: 15 },
        { header: 'Time Slot', key: 'slot', width: 25 },
        { header: 'Booked By', key: 'bookedBy', width: 20 },
        { header: 'Contact Mobile', key: 'phone', width: 16 },
        { header: 'Contact Email', key: 'email', width: 25 },
        { header: 'Event Title', key: 'title', width: 30 },
        { header: 'Description', key: 'desc', width: 35 },
        { header: 'Status', key: 'status', width: 14 },
        { header: 'Created At (IST)', key: 'createdAt', width: 22 },
        { header: 'Cancelled At (IST)', key: 'cancelledAt', width: 22 },
        { header: 'Cancellation Reason', key: 'cancelReason', width: 30 },
      ];

      // Style header row
      worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E3A8A' }, // Primary Navy Blue
      };

      for (const r of records) {
        const slotLabel = SLOTS.find((s) => s.id === r.slotId)?.label || r.slotId;
        worksheet.addRow({
          ref: sanitizeCell(r.bookingReference),
          deptName: sanitizeCell(r.department?.name || 'N/A'),
          deptCode: sanitizeCell(r.department?.code || 'N/A'),
          branch: sanitizeCell(r.branch),
          venueName: sanitizeCell(r.venue?.name || 'N/A'),
          venueCode: sanitizeCell(r.venue?.code || 'N/A'),
          date: sanitizeCell(r.bookingDate),
          slot: `${r.slotId} (${slotLabel})`,
          bookedBy: sanitizeCell(r.bookedBy),
          phone: sanitizeCell(r.contactPhone || 'N/A'),
          email: sanitizeCell(r.contactEmail || 'N/A'),
          title: sanitizeCell(r.purpose?.title),
          desc: sanitizeCell(r.purpose?.description),
          status: sanitizeCell(r.status),
          createdAt: r.createdAt ? new Date(r.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '',
          cancelledAt: r.cancelledAt ? new Date(r.cancelledAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'N/A',
          cancelReason: sanitizeCell(r.cancellationReason || 'N/A'),
        });
      }

      const buffer = await workbook.xlsx.writeBuffer();
      const fileBuffer = Buffer.from(buffer);

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="auditorium_bookings_${timestampStr}.xlsx"`
      );
      res.setHeader('Content-Length', fileBuffer.length.toString());
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');

      res.status(200).send(fileBuffer);
      return;
    }
  } catch (err) {
    next(err);
  }
});

export default router;

