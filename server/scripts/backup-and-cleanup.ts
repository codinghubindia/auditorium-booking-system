import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { spawnSync } from 'child_process';
import { BSON, Db } from 'mongodb';
import { connectToDatabase, closeDatabaseConnection } from '../lib/mongodb.js';
import { syncCompletedBookings } from '../lib/bookings-helper.js';
import { logAuditEvent } from '../lib/audit.js';
import { APP_TIMEZONE } from '../config/constants.js';

dotenv.config();

const DEFAULT_RETENTION_MONTHS = 4;
const DEFAULT_BACKUP_KEEP_COUNT = 4;
const COLLECTIONS_TO_SNAPSHOT = [
  'departments',
  'users',
  'venues',
  'bookings',
  'auditLogs',
  'loginOtps',
] as const;

interface CliOptions {
  dryRun: boolean;
  backupOnly: boolean;
  cleanupOnly: boolean;
}

function parseCliOptions(argv: string[]): CliOptions {
  return {
    dryRun: argv.includes('--dry-run'),
    backupOnly: argv.includes('--backup-only'),
    cleanupOnly: argv.includes('--cleanup-only'),
  };
}

function getTimestampTag(timeZone: string): string {
  const now = new Date();
  const datePart = now.toLocaleDateString('en-CA', { timeZone });
  const timePart = now
    .toLocaleTimeString('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
    .replace(/:/g, '-');
  return `${datePart}_${timePart}`;
}

/**
 * Computes YYYY-MM-DD cutoff date strictly N calendar months before today in APP_TIMEZONE.
 */
function getRetentionCutoff(retentionMonths: number, timeZone: string): {
  todayStr: string;
  cutoffDateStr: string;
  cutoffTimeMs: number;
} {
  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone });
  const [yearStr, monthStr, dayStr] = todayStr.split('-');
  const year = parseInt(yearStr, 10);
  const monthIndex = parseInt(monthStr, 10) - 1;
  const day = parseInt(dayStr, 10);

  // Move to the first of the target month, then clamp day to avoid month-end overflow
  const targetFirst = new Date(Date.UTC(year, monthIndex - retentionMonths, 1));
  const targetYear = targetFirst.getUTCFullYear();
  const targetMonth = targetFirst.getUTCMonth();
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);

  const cutoffDateStr = `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
  // Treat cutoff midnight in UTC minus 5.5h buffer as safe mtime threshold for orphan upload files
  const cutoffTimeMs = Date.UTC(targetYear, targetMonth, clampedDay, 0, 0, 0);

  return { todayStr, cutoffDateStr, cutoffTimeMs };
}

function commandExists(cmd: string): boolean {
  const res = spawnSync(cmd, ['--version'], { stdio: 'ignore' });
  return res.status === 0;
}

async function backupDatabase(db: Db, dbBackupDir: string, stamp: string, dryRun: boolean): Promise<string> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI environment variable is missing.');
  }

  fs.mkdirSync(dbBackupDir, { recursive: true });

  if (commandExists('mongodump')) {
    const outFile = path.join(dbBackupDir, `venuedesk-${stamp}.gz`);
    const tmpFile = `${outFile}.tmp`;

    if (dryRun) {
      console.log(`[DRY_RUN] Would run mongodump -> ${outFile}`);
      return outFile;
    }

    const result = spawnSync(
      'mongodump',
      [`--uri=${mongoUri}`, `--archive=${tmpFile}`, '--gzip'],
      { encoding: 'utf8' }
    );

    if (result.status !== 0 || !fs.existsSync(tmpFile)) {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      throw new Error(`mongodump failed: ${result.stderr || result.stdout || 'Unknown error'}`);
    }

    fs.renameSync(tmpFile, outFile);
    const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
    console.log(`[BACKUP] MongoDB archive saved via mongodump: ${outFile} (${sizeKb} KB)`);
    return outFile;
  }

  // Fallback when MongoDB Database Tools (mongodump) are not installed on host (e.g. native Windows)
  const outFile = path.join(dbBackupDir, `venuedesk-${stamp}.ejson.gz`);
  const tmpFile = `${outFile}.tmp`;

  if (dryRun) {
    console.log(`[DRY_RUN] mongodump not found on PATH; would export lossless EJSON snapshot -> ${outFile}`);
    return outFile;
  }

  const snapshot: Record<string, any> = {
    meta: {
      databaseName: db.databaseName,
      exportedAt: new Date().toISOString(),
      format: 'BSON-EJSON-v1',
    },
    collections: {},
  };

  for (const name of COLLECTIONS_TO_SNAPSHOT) {
    snapshot.collections[name] = await db.collection(name).find({}).toArray();
  }

  const serialized = BSON.EJSON.stringify(snapshot, undefined, 0);
  const compressed = zlib.gzipSync(Buffer.from(serialized, 'utf8'), { level: 6 });
  fs.writeFileSync(tmpFile, compressed);
  fs.renameSync(tmpFile, outFile);

  const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
  console.log(`[BACKUP] MongoDB EJSON snapshot saved (mongodump not on PATH): ${outFile} (${sizeKb} KB)`);
  return outFile;
}

function backupUploadsDirectory(uploadsDir: string, uploadsBackupDir: string, stamp: string, dryRun: boolean): string | null {
  if (!fs.existsSync(uploadsDir)) {
    console.log(`[BACKUP] Uploads directory not found (${uploadsDir}); skipping file archive.`);
    return null;
  }

  fs.mkdirSync(uploadsBackupDir, { recursive: true });

  if (commandExists('tar')) {
    const outFile = path.join(uploadsBackupDir, `uploads-${stamp}.tar.gz`);
    const tmpFile = `${outFile}.tmp`;

    if (dryRun) {
      console.log(`[DRY_RUN] Would archive uploads (${uploadsDir}) -> ${outFile}`);
      return outFile;
    }

    const result = spawnSync('tar', ['-czf', tmpFile, '-C', uploadsDir, '.'], { encoding: 'utf8' });
    if (result.status !== 0 || !fs.existsSync(tmpFile)) {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      throw new Error(`tar upload backup failed: ${result.stderr || result.stdout || 'Unknown error'}`);
    }

    fs.renameSync(tmpFile, outFile);
    const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
    console.log(`[BACKUP] Uploads archive saved: ${outFile} (${sizeKb} KB)`);
    return outFile;
  }

  if (process.platform === 'win32') {
    const outFile = path.join(uploadsBackupDir, `uploads-${stamp}.zip`);
    const tmpFile = `${outFile}.tmp.zip`;

    if (dryRun) {
      console.log(`[DRY_RUN] Would compress uploads (${uploadsDir}) -> ${outFile}`);
      return outFile;
    }

    const psCmd = `Compress-Archive -Path "${uploadsDir}\\*" -DestinationPath "${tmpFile}" -Force`;
    const result = spawnSync('powershell.exe', ['-NoProfile', '-Command', psCmd], { encoding: 'utf8' });
    if (result.status !== 0) {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      throw new Error(`PowerShell Compress-Archive failed: ${result.stderr || result.stdout}`);
    }

    if (fs.existsSync(tmpFile)) {
      fs.renameSync(tmpFile, outFile);
      console.log(`[BACKUP] Uploads zip archive saved: ${outFile}`);
      return outFile;
    }
  }

  console.warn('[BACKUP_WARN] Neither tar nor PowerShell Compress-Archive succeeded; skipped uploads archive.');
  return null;
}

function pruneLegacyBackupFiles(dirPath: string, keepCount: number, dryRun: boolean): number {
  if (!fs.existsSync(dirPath) || keepCount <= 0) return 0;

  const files = fs
    .readdirSync(dirPath)
    .map((name) => {
      const fullPath = path.join(dirPath, name);
      const stat = fs.statSync(fullPath);
      return { name, fullPath, mtimeMs: stat.mtimeMs, isFile: stat.isFile() };
    })
    .filter((entry) => entry.isFile && !entry.name.endsWith('.tmp'))
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  const toDelete = files.slice(keepCount);
  for (const old of toDelete) {
    if (dryRun) {
      console.log(`[DRY_RUN] Would flush legacy backup: ${old.fullPath}`);
    } else {
      fs.unlinkSync(old.fullPath);
      console.log(`[BACKUP] Flushed legacy backup: ${old.fullPath}`);
    }
  }
  return toDelete.length;
}

function resolveUploadAttachmentPath(uploadsDir: string, attachment: any): string | null {
  if (!attachment) return null;

  let relativeDocPath = '';
  if (typeof attachment.filename === 'string' && attachment.filename.trim()) {
    relativeDocPath = path.join('documents', attachment.filename.trim());
  } else if (typeof attachment.url === 'string' && attachment.url.includes('/uploads/')) {
    relativeDocPath = attachment.url.split('/uploads/')[1] || '';
  }

  if (!relativeDocPath) return null;

  const resolvedBase = path.resolve(uploadsDir);
  const resolvedTarget = path.resolve(resolvedBase, relativeDocPath);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return resolvedTarget;
}

function collectFilesRecursively(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) return [];
  const collected: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collected.push(...collectFilesRecursively(full));
    } else if (entry.isFile()) {
      collected.push(full);
    }
  }
  return collected;
}

async function cleanupExpiredData(
  db: Db,
  uploadsDir: string,
  retentionMonths: number,
  timeZone: string,
  dryRun: boolean
): Promise<{ deletedBookings: number; deletedAttachedFiles: number; deletedOrphanFiles: number }> {
  const { todayStr, cutoffDateStr, cutoffTimeMs } = getRetentionCutoff(retentionMonths, timeZone);

  console.log(
    `[RETENTION] Policy: keep latest ${retentionMonths} month(s) | Today (${timeZone}): ${todayStr} | Cutoff bookingDate < ${cutoffDateStr}`
  );

  if (!dryRun) {
    // Sync any past-due CONFIRMED / CANCELLATION_REQUESTED bookings to COMPLETED before evaluating deletion
    await syncCompletedBookings(db);
  }

  const query = dryRun
    ? { bookingDate: { $lt: cutoffDateStr } }
    : {
        bookingDate: { $lt: cutoffDateStr },
        status: { $in: ['COMPLETED', 'CANCELLED'] },
      };

  const expiredBookings = await db.collection('bookings').find(query).toArray();
  console.log(`[RETENTION] Matched ${expiredBookings.length} booking record(s) older than ${retentionMonths} month(s).`);

  let deletedAttachedFiles = 0;
  for (const booking of expiredBookings) {
    const filePath = resolveUploadAttachmentPath(uploadsDir, booking.documentAttachment);
    if (filePath && fs.existsSync(filePath)) {
      if (dryRun) {
        console.log(`[DRY_RUN] Would delete booking document: ${filePath}`);
      } else {
        fs.unlinkSync(filePath);
      }
      deletedAttachedFiles++;
    }
  }

  let deletedBookings = 0;
  if (expiredBookings.length > 0) {
    if (dryRun) {
      deletedBookings = expiredBookings.length;
      console.log(`[DRY_RUN] Would delete ${deletedBookings} expired booking document(s) from MongoDB.`);
    } else {
      const ids = expiredBookings.map((b) => b._id);
      const delRes = await db.collection('bookings').deleteMany({ _id: { $in: ids } });
      deletedBookings = delRes.deletedCount;
      console.log(`[RETENTION] Deleted ${deletedBookings} expired booking record(s) from MongoDB.`);
    }
  }

  // Sweep orphaned files under uploadsDir/documents older than retentionMonths not referenced by remaining bookings
  const remainingBookings = await db
    .collection('bookings')
    .find(
      {
        documentAttachment: { $exists: true, $ne: null },
        ...(dryRun && expiredBookings.length > 0
          ? { _id: { $nin: expiredBookings.map((b) => b._id) } }
          : {}),
      },
      { projection: { documentAttachment: 1 } }
    )
    .toArray();

  const referencedPaths = new Set<string>();
  for (const b of remainingBookings) {
    const resolved = resolveUploadAttachmentPath(uploadsDir, b.documentAttachment);
    if (resolved) referencedPaths.add(resolved);
  }

  const documentsRoot = path.join(uploadsDir, 'documents');
  const allUploadedFiles = collectFilesRecursively(documentsRoot);
  let deletedOrphanFiles = 0;

  for (const filePath of allUploadedFiles) {
    const resolved = path.resolve(filePath);
    if (referencedPaths.has(resolved)) continue;

    const stat = fs.statSync(resolved);
    if (stat.mtimeMs < cutoffTimeMs) {
      if (dryRun) {
        console.log(`[DRY_RUN] Would delete orphaned upload older than ${retentionMonths}m: ${resolved}`);
      } else {
        fs.unlinkSync(resolved);
      }
      deletedOrphanFiles++;
    }
  }

  if (!dryRun && (deletedBookings > 0 || deletedAttachedFiles > 0 || deletedOrphanFiles > 0)) {
    await logAuditEvent(db, {
      actorId: null,
      actorRole: 'SYSTEM',
      action: 'DATA_RETENTION_CLEANUP',
      entityType: 'system',
      details: {
        retentionMonths,
        cutoffDate: cutoffDateStr,
        deletedBookings,
        deletedAttachedFiles,
        deletedOrphanFiles,
      },
    });
  }

  return { deletedBookings, deletedAttachedFiles, deletedOrphanFiles };
}

async function main() {
  const options = parseCliOptions(process.argv.slice(2));
  if (options.backupOnly && options.cleanupOnly) {
    throw new Error('Cannot combine --backup-only and --cleanup-only flags.');
  }

  const timeZone = process.env.APP_TIMEZONE || APP_TIMEZONE || 'Asia/Kolkata';
  const rawMonths = process.env.DATA_RETENTION_MONTHS;
  const retentionMonths =
    rawMonths !== undefined && rawMonths.trim() !== ''
      ? parseInt(rawMonths, 10)
      : DEFAULT_RETENTION_MONTHS;

  if (Number.isNaN(retentionMonths) || retentionMonths < 0) {
    throw new Error(`Invalid DATA_RETENTION_MONTHS value: '${rawMonths}'. Must be a non-negative integer.`);
  }

  const keepCount = Math.max(
    1,
    parseInt(process.env.BACKUP_KEEP_COUNT || String(DEFAULT_BACKUP_KEEP_COUNT), 10) || DEFAULT_BACKUP_KEEP_COUNT
  );

  const backupRoot = path.resolve(process.cwd(), process.env.BACKUP_DIR || 'storage/backups');
  const dbBackupDir = path.join(backupRoot, 'db');
  const uploadsBackupDir = path.join(backupRoot, 'uploads');
  const uploadsDir = path.resolve(process.cwd(), process.env.UPLOADS_DIR || 'server/uploads');
  const stamp = getTimestampTag(timeZone);

  console.log('====================================================');
  console.log(' GAT VENUEDESK — BACKUP & RETENTION MAINTENANCE');
  console.log('====================================================');
  console.log(` Mode:             ${options.dryRun ? 'DRY RUN (no changes)' : 'LIVE EXECUTION'}`);
  console.log(` Retention Window: ${retentionMonths === 0 ? 'DISABLED (0 months)' : `${retentionMonths} month(s)`}`);
  console.log(` Backup Root:      ${backupRoot}`);
  console.log(` Uploads Dir:      ${uploadsDir}`);
  console.log('====================================================\n');

  const { db } = await connectToDatabase();

  // 1. Run verified backups BEFORE deleting any expired data
  if (!options.cleanupOnly) {
    await backupDatabase(db, dbBackupDir, stamp, options.dryRun);
    backupUploadsDirectory(uploadsDir, uploadsBackupDir, stamp, options.dryRun);

    pruneLegacyBackupFiles(dbBackupDir, keepCount, options.dryRun);
    pruneLegacyBackupFiles(uploadsBackupDir, keepCount, options.dryRun);
  }

  // 2. Purge records & files older than DATA_RETENTION_MONTHS
  if (!options.backupOnly) {
    if (retentionMonths === 0) {
      console.log('[RETENTION] DATA_RETENTION_MONTHS=0 -> Deletion disabled; keeping all records.');
    } else {
      const summary = await cleanupExpiredData(db, uploadsDir, retentionMonths, timeZone, options.dryRun);
      console.log(
        `\n[SUMMARY] Expired Bookings: ${summary.deletedBookings} | Attached Docs: ${summary.deletedAttachedFiles} | Orphan Files: ${summary.deletedOrphanFiles}`
      );
    }
  }

  console.log('\n[MAINTENANCE] Completed successfully.');
}

main()
  .then(() => closeDatabaseConnection())
  .catch(async (err) => {
    console.error('[MAINTENANCE_FAILED]', err?.message || err);
    try {
      await closeDatabaseConnection();
    } catch {}
    process.exit(1);
  });
