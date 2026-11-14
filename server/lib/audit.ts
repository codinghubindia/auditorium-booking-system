import { Db, ObjectId } from 'mongodb';
import { UserRole } from '../config/constants.js';

export interface AuditEvent {
  actorId: ObjectId | null;
  actorRole: UserRole | 'SYSTEM' | 'ANONYMOUS';
  action: string;
  entityType: 'booking' | 'venue' | 'department' | 'user' | 'system';
  entityId?: ObjectId | null;
  details?: Record<string, any>;
}

export const MAX_AUDIT_LOGS_RETENTION = 15;

export async function pruneAuditLogs(db: Db): Promise<number> {
  try {
    const excessLogs = await db
      .collection('auditLogs')
      .find({}, { projection: { _id: 1 } })
      .sort({ createdAt: -1 })
      .skip(MAX_AUDIT_LOGS_RETENTION)
      .toArray();

    if (excessLogs.length > 0) {
      const idsToDelete = excessLogs.map((l) => l._id);
      const res = await db.collection('auditLogs').deleteMany({ _id: { $in: idsToDelete } });
      return res.deletedCount;
    }
  } catch (error) {
    console.error('[AUDIT_PRUNE_ERROR] Failed to prune audit logs:', error);
  }
  return 0;
}

export async function logAuditEvent(db: Db, event: AuditEvent): Promise<void> {
  try {
    await db.collection('auditLogs').insertOne({
      actorId: event.actorId,
      actorRole: event.actorRole,
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId || null,
      details: event.details || {},
      createdAt: new Date(),
    });

    // Enforce keeping only the latest 15 audit logs to keep database clean
    await pruneAuditLogs(db);
  } catch (error) {
    // Non-blocking fault tolerance: log to stderr, never crash primary transactions
    console.error('[AUDIT_LOG_FAILURE] Failed to record audit event:', error);
  }
}
