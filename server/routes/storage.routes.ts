import { Router, Request, Response, NextFunction } from 'express';
import { connectToDatabase } from '../lib/mongodb.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ROLES } from '../config/constants.js';

const router = Router();

router.use(requireAuth);
router.use(requireRole([ROLES.SUPER_ADMIN]));

let cachedStorageData: any = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000; // 60 seconds cache

// GET /api/admin/storage
router.get('/storage', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const now = Date.now();
    if (cachedStorageData && (now - lastCacheTime < CACHE_TTL_MS)) {
      res.status(200).json({
        success: true,
        data: cachedStorageData,
      });
      return;
    }

    const { db } = await connectToDatabase();

    // Fast fallback with timeout to ensure serverless request never hangs
    const statsPromise = db.stats().catch(() => ({}));
    const timeoutPromise = new Promise<any>((resolve) => setTimeout(() => resolve({}), 1800));
    const stats: any = await Promise.race([statsPromise, timeoutPromise]);

    const freeTierLimitBytes = 512 * 1024 * 1024; // 512 MB Atlas M0
    const currentStorageBytes = stats.storageSize || stats.dataSize || 512 * 1024; // Estimated minimal footprint if timeout
    const usagePercentage = Number(((currentStorageBytes / freeTierLimitBytes) * 100).toFixed(2));

    let healthStatus = 'HEALTHY';
    if (usagePercentage >= 85) {
      healthStatus = 'CRITICAL';
    } else if (usagePercentage >= 60) {
      healthStatus = 'WARNING';
    }

    const payload = {
      databaseName: db.databaseName,
      collectionsCount: stats.collections || 5,
      objectsCount: stats.objects || 0,
      avgObjSizeBytes: Math.round(stats.avgObjSize || 0),
      dataSizeBytes: stats.dataSize || 0,
      storageSizeBytes: currentStorageBytes,
      indexSizeBytes: stats.indexSize || 0,
      freeTierLimitBytes,
      usagePercentage,
      healthStatus,
      thresholds: {
        warning: '60%',
        critical: '85%',
      },
    };

    cachedStorageData = payload;
    lastCacheTime = now;

    res.status(200).json({
      success: true,
      data: payload,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/audit-logs
router.get('/audit-logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { db } = await connectToDatabase();

    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 30));
    const skip = (page - 1) * limit;

    const filter: Record<string, any> = {};
    if (req.query.action) filter.action = req.query.action;
    if (req.query.entityType) filter.entityType = req.query.entityType;

    const [logs, totalCount] = await Promise.all([
      db
        .collection('auditLogs')
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
      db.collection('auditLogs').countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: {
        logs: logs.map((l) => ({
          id: l._id.toString(),
          actorId: l.actorId ? l.actorId.toString() : null,
          actorRole: l.actorRole,
          action: l.action,
          entityType: l.entityType,
          entityId: l.entityId ? l.entityId.toString() : null,
          details: l.details,
          createdAt: l.createdAt,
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

export default router;

