import dotenv from 'dotenv';
import { connectToDatabase, closeDatabaseConnection } from '../lib/mongodb.js';

dotenv.config();

export async function initializeIndexes() {
  console.log('[INDEXES] Initializing MongoDB database collections and indexes...');
  const { db } = await connectToDatabase();

  // 1. Departments Indexes
  console.log('-> Creating indexes for `departments`...');
  await db.collection('departments').createIndex(
    { code: 1 },
    { unique: true, name: 'idx_dept_code_unique' }
  );

  // 2. Users Indexes
  console.log('-> Creating indexes for `users`...');
  await db.collection('users').createIndex(
    { username: 1 },
    { unique: true, name: 'idx_user_username_unique' }
  );
  await db.collection('users').createIndex(
    { departmentId: 1 },
    { name: 'idx_user_departmentId' }
  );

  // 3. Venues Indexes
  console.log('-> Creating indexes for `venues`...');
  await db.collection('venues').createIndex(
    { code: 1 },
    { unique: true, name: 'idx_venue_code_unique' }
  );

  // 4. Bookings Indexes (CRITICAL CONCURRENCY CONTROL)
  console.log('-> Creating indexes for `bookings`...');
  await db.collection('bookings').createIndex(
    { venueId: 1, bookingDate: 1, slotId: 1 },
    {
      unique: true,
      partialFilterExpression: { status: 'CONFIRMED' },
      name: 'idx_booking_atomic_slot_unique',
    }
  );

  await db.collection('bookings').createIndex(
    { bookingReference: 1 },
    { unique: true, name: 'idx_booking_ref_unique' }
  );

  await db.collection('bookings').createIndex(
    { departmentId: 1, bookingDate: -1 },
    { name: 'idx_booking_dept_history' }
  );

  await db.collection('bookings').createIndex(
    { bookingDate: 1, status: 1 },
    { name: 'idx_booking_date_status' }
  );

  await db.collection('bookings').createIndex(
    { bookingDate: 1, venueId: 1, departmentId: 1 },
    { name: 'idx_booking_report_filter' }
  );

  // 5. Audit Logs Indexes
  console.log('-> Creating indexes for `auditLogs`...');
  await db.collection('auditLogs').createIndex(
    { createdAt: -1 },
    { name: 'idx_audit_created_desc' }
  );
  await db.collection('auditLogs').createIndex(
    { actorId: 1, createdAt: -1 },
    { name: 'idx_audit_actor_created' }
  );

  // 6. Login OTP Challenges Indexes (2FA)
  console.log('-> Creating indexes for `loginOtps`...');
  await db.collection('loginOtps').createIndex(
    { challengeId: 1 },
    { unique: true, name: 'idx_otp_challenge_unique' }
  );
  await db.collection('loginOtps').createIndex(
    { userId: 1, usedAt: 1 },
    { name: 'idx_otp_user_active' }
  );
  await db.collection('loginOtps').createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0, name: 'idx_otp_ttl_expiry' }
  );

  console.log('[INDEXES] All database indexes created successfully!');
}

if (process.argv[1]?.endsWith('init-indexes.ts')) {
  initializeIndexes()
    .then(() => closeDatabaseConnection())
    .catch((err) => {
      console.error('[INDEXES_FAILED]', err);
      process.exit(1);
    });
}

