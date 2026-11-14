import dotenv from 'dotenv';
import { connectToDatabase, closeDatabaseConnection } from '../lib/mongodb.js';
import { MAX_AUDIT_LOGS_RETENTION } from '../lib/audit.js';

dotenv.config();

export async function cleanDatabase() {
  console.log('====================================================');
  console.log(' CLEANING UP TEST DATA & PRUNING AUDIT LOGS');
  console.log('====================================================');

  const { db } = await connectToDatabase();

  // 1. Clean up bookings
  const bookingDeleteResult = await db.collection('bookings').deleteMany({});
  console.log(`[1/3] Bookings Cleaned: Deleted ${bookingDeleteResult.deletedCount} booking(s).`);

  // 2. Clean up test-specific audit logs
  const testAuditDeleteResult = await db.collection('auditLogs').deleteMany({
    $or: [
      { 'details.purpose.title': { $regex: /test|cloud|system integration/i } },
      { 'details.bookedBy': { $regex: /prof\.\s*(testing|rebooker|rival)/i } },
      { 'details.reason': { $regex: /test/i } },
      { actorUsername: { $regex: /test/i } },
    ],
  });
  console.log(`[2/3] Test Audit Logs Cleaned: Deleted ${testAuditDeleteResult.deletedCount} test log(s).`);

  // 3. Prune auditLogs to keep strictly the last 15
  const totalAuditCountBefore = await db.collection('auditLogs').countDocuments();
  console.log(`[3/3] Audit Logs Status: Total records before prune: ${totalAuditCountBefore}`);

  const excessLogs = await db
    .collection('auditLogs')
    .find({}, { projection: { _id: 1, createdAt: 1, action: 1 } })
    .sort({ createdAt: -1 })
    .skip(MAX_AUDIT_LOGS_RETENTION)
    .toArray();

  let prunedCount = 0;
  if (excessLogs.length > 0) {
    const idsToDelete = excessLogs.map((l) => l._id);
    const deleteRes = await db.collection('auditLogs').deleteMany({ _id: { $in: idsToDelete } });
    prunedCount = deleteRes.deletedCount;
  }

  const remainingCount = await db.collection('auditLogs').countDocuments();
  console.log(`      Pruned ${prunedCount} older audit log(s).`);
  console.log(`      Preserved exactly the latest ${remainingCount} audit log(s) (Maximum cap: ${MAX_AUDIT_LOGS_RETENTION}).`);

  // Show preserved audit logs
  const preserved = await db
    .collection('auditLogs')
    .find()
    .sort({ createdAt: -1 })
    .limit(MAX_AUDIT_LOGS_RETENTION)
    .toArray();

  console.log('\nPreserved Audit Log Entries:');
  preserved.forEach((log, idx) => {
    console.log(`  ${idx + 1}. [${log.action}] by ${log.actorRole} at ${log.createdAt?.toISOString()}`);
  });

  console.log('\n====================================================');
  console.log(' DATABASE IS NOW CLEAN & NORMALIZED');
  console.log('====================================================');
}

cleanDatabase()
  .then(() => closeDatabaseConnection())
  .catch((err) => {
    console.error('[CLEANUP_FAILED]', err);
    process.exit(1);
  });

