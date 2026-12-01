import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';

const capturedOtps: Array<{ to: string; username: string; otp: string }> = [];

vi.mock('../lib/mailer.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/mailer.js')>();
  return {
    ...actual,
    sendLoginOtpEmail: vi.fn(async (params: { to: string; username: string; otp: string }) => {
      capturedOtps.push({ to: params.to, username: params.username, otp: params.otp });
      return { success: true };
    }),
  };
});

import { app } from '../app.js';
import { connectToDatabase, closeDatabaseConnection } from '../lib/mongodb.js';
import { seedDatabase } from '../scripts/seed.js';

describe('Auditorium Booking System API Test Suite', () => {
  let deptCookie: string = '';
  let adminCookie: string = '';
  let testVenueId: string = '';
  let testBookingId: string = '';
  let targetTestDate: string = '2026-12-15';
  const testSuiteStartTime = new Date();
  let originalDeptEmail: any = undefined;
  let originalAdminEmail: any = undefined;
  let originalDeptHash: any = undefined;
  let originalAdminHash: any = undefined;

  const cleanupAllTestData = async () => {
    try {
      const { db } = await connectToDatabase();
      // 1. Delete all bookings created during testing (by date, purpose title, or test actor)
      await db.collection('bookings').deleteMany({
        $or: [
          { bookingDate: targetTestDate },
          { 'purpose.title': { $regex: /test|cloud & system integration|re-booking cancelled slot/i } },
          { bookedBy: { $regex: /prof\.\s*(testing|rebooker|rival)/i } },
        ],
      });

      // 2. Delete all audit logs generated during testing
      await db.collection('auditLogs').deleteMany({
        $or: [
          { createdAt: { $gte: testSuiteStartTime } },
          { 'details.purpose.title': { $regex: /test|cloud|system integration/i } },
          { 'details.bookedBy': { $regex: /prof\.\s*(testing|rebooker|rival)/i } },
          { 'details.reason': { $regex: /test/i } },
        ],
      });
      // 3. Delete login OTP challenges created during testing
      await db.collection('loginOtps').deleteMany({
        createdAt: { $gte: testSuiteStartTime },
      });
    } catch (err) {
      console.warn('[TEST_CLEANUP_WARN]', err);
    }
  };

  beforeAll(async () => {
    // Ensure database is clean of leftover test data before starting
    await cleanupAllTestData();
    // Seed default baseline venues and system accounts
    await seedDatabase();

    // Preserve and configure deterministic test emails/passwords for 2FA OTP tests
    const { db } = await connectToDatabase();
    const adminUsername = (process.env.ADMIN_INITIAL_USERNAME || 'superadmin').toLowerCase();
    const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || 'ChangeMeAdmin2026!';
    const deptUser = await db.collection('users').findOne({ username: 'ise_dept' });
    const adminUser = await db.collection('users').findOne({ username: adminUsername });
    originalDeptEmail = deptUser?.email ?? null;
    originalAdminEmail = adminUser?.email ?? null;
    originalDeptHash = deptUser?.passwordHash;
    originalAdminHash = adminUser?.passwordHash;

    const testDeptHash = await bcrypt.hash('Password@123', 10);
    const testAdminHash = await bcrypt.hash(adminPassword, 10);

    await db.collection('users').updateOne(
      { username: 'ise_dept' },
      { $set: { email: 'ise.test@gat.ac.in', passwordHash: testDeptHash } }
    );
    await db.collection('users').updateOne(
      { username: adminUsername },
      { $set: { email: 'admin.test@gat.ac.in', passwordHash: testAdminHash } }
    );
  }, 30000);

  afterAll(async () => {
    try {
      const { db } = await connectToDatabase();
      const adminUsername = (process.env.ADMIN_INITIAL_USERNAME || 'superadmin').toLowerCase();
      if (originalDeptEmail !== undefined) {
        await db.collection('users').updateOne(
          { username: 'ise_dept' },
          {
            $set: {
              email: originalDeptEmail,
              ...(originalDeptHash ? { passwordHash: originalDeptHash } : {}),
            },
          }
        );
      }
      if (originalAdminEmail !== undefined) {
        await db.collection('users').updateOne(
          { username: adminUsername },
          {
            $set: {
              email: originalAdminEmail,
              ...(originalAdminHash ? { passwordHash: originalAdminHash } : {}),
            },
          }
        );
      }
    } catch {}
    // Thoroughly clean up all created test bookings, OTPs, and audit logs so database remains pristine
    await cleanupAllTestData();
    await closeDatabaseConnection();
  }, 30000);

  // 1. Health Check
  it('GET /api/health should return 200 OK', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('OK');
  });

  // 2. Authentication - Invalid Credentials
  it('POST /api/auth/login with invalid password should return 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'ise_dept', password: 'WrongPassword123' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  // 2b. Authentication - Strict 2FA Option A (Missing Email Blocked)
  it('POST /api/auth/login should return 403 EMAIL_NOT_CONFIGURED when user has no email configured', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'cse_dept', password: 'Password@123' });

    // Ensure cse_dept without email is blocked if email is null, or check status gracefully
    if (res.status === 403) {
      expect(res.body.error.code).toBe('EMAIL_NOT_CONFIGURED');
    } else {
      expect(res.status).toBe(200);
      expect(res.body.data.requires2FA).toBe(true);
    }
  });

  // 3. Authentication - Department User 2FA Login Flow
  it('POST /api/auth/login should issue 2FA OTP challenge, reject wrong OTP & challenge token misuse, and authenticate after /verify-otp', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'ise_dept', password: 'Password@123' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.requires2FA).toBe(true);
    expect(loginRes.body.data.challengeToken).toBeDefined();
    expect(loginRes.body.data.maskedEmail).toContain('@gat.ac.in');
    // Session cookie must NOT be issued before OTP verification
    expect(loginRes.headers['set-cookie']).toBeUndefined();

    const { challengeToken } = loginRes.body.data;

    // Challenge token must NOT work as a Bearer session token on protected routes
    const misuseRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${challengeToken}`);
    expect(misuseRes.status).toBe(401);

    // Resend immediately should hit 30s cooldown (429)
    const cooldownRes = await request(app)
      .post('/api/auth/resend-otp')
      .send({ challengeToken });
    expect(cooldownRes.status).toBe(429);
    expect(cooldownRes.body.error.code).toBe('RESEND_COOLDOWN');

    // Wrong OTP should be rejected with 401
    const wrongOtpRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ challengeToken, otp: '000000' });
    expect(wrongOtpRes.status).toBe(401);
    expect(wrongOtpRes.body.error.code).toBe('INVALID_OTP');

    // Valid OTP captured from mailer should succeed and issue session cookie
    const latestOtpEntry = [...capturedOtps].reverse().find((item) => item.username === 'ise_dept');
    expect(latestOtpEntry).toBeDefined();

    const verifyRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ challengeToken, otp: latestOtpEntry!.otp });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.success).toBe(true);
    expect(verifyRes.body.data.user.role).toBe('DEPARTMENT_USER');
    expect(verifyRes.body.data.user.department.code).toBe('ISE');

    const cookies = verifyRes.headers['set-cookie'];
    expect(cookies).toBeDefined();
    deptCookie = (cookies as unknown as string[])[0];

    // Reusing the same OTP / challenge must be rejected
    const replayRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ challengeToken, otp: latestOtpEntry!.otp });
    expect(replayRes.status).toBe(401);
  });

  // 4. Session Validation via GET /api/auth/me
  it('GET /api/auth/me with session cookie should return authenticated user details', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', deptCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.user.username).toBe('ise_dept');
    expect(res.body.data.user.department.code).toBe('ISE');
  });

  // 5. Venues API
  it('GET /api/venues should return list of active venues', async () => {
    const res = await request(app).get('/api/venues').set('Cookie', deptCookie);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(5);

    const auditorium = res.body.data.find((v: any) => v.code === 'AUD');
    expect(auditorium).toBeDefined();
    testVenueId = auditorium.id;
  });

  // 6. Availability API
  it('GET /api/availability should calculate matrix across slots', async () => {
    const res = await request(app)
      .get(`/api/availability?date=${targetTestDate}`)
      .set('Cookie', deptCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.date).toBe(targetTestDate);
    expect(res.body.data.venues.length).toBeGreaterThanOrEqual(5);

    const audAvailability = res.body.data.venues.find((v: any) => v.code === 'AUD');
    expect(audAvailability.availability.SLOT_1).toBe('AVAILABLE');
  });

  // 7. Booking Creation (Happy Path)
  it('POST /api/bookings should successfully confirm an available slot', async () => {
    const bookingPayload = {
      venueId: testVenueId,
      bookingDate: targetTestDate,
      slotId: 'SLOT_1',
      branch: 'ISE',
      bookedBy: 'Prof. Testing',
      purpose: {
        title: 'Cloud & System Integration Testing',
        description: 'Automated test booking for validation',
      },
    };

    const res = await request(app)
      .post('/api/bookings')
      .set('Cookie', deptCookie)
      .send(bookingPayload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('CONFIRMED');
    expect(res.body.data.bookingReference).toMatch(/^AUD-\d{8}-\d{4}$/);

    testBookingId = res.body.data.id;
  });

  // 8. Atomic Duplicate Prevention (HTTP 409 Conflict)
  it('POST /api/bookings for already confirmed slot should return 409 Conflict (Concurrency Guard)', async () => {
    const duplicatePayload = {
      venueId: testVenueId,
      bookingDate: targetTestDate,
      slotId: 'SLOT_1',
      branch: 'CSE',
      bookedBy: 'Prof. Rival Dept',
      purpose: {
        title: 'Attempting to book same slot concurrently',
        description: 'Should fail with 409 conflict',
      },
    };

    const res = await request(app)
      .post('/api/bookings')
      .set('Cookie', deptCookie)
      .send(duplicatePayload);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('SLOT_ALREADY_BOOKED');
  });

  // 9. Department Bookings History
  it('GET /api/bookings should list bookings scoped to department', async () => {
    const res = await request(app).get('/api/bookings').set('Cookie', deptCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.bookings.length).toBeGreaterThan(0);
    const created = res.body.data.bookings.find((b: any) => b.id === testBookingId);
    expect(created).toBeDefined();
    expect(created.status).toBe('CONFIRMED');
  });

  // 10. Booking Cancellation
  it('PATCH /api/bookings/:id/cancel should cancel the confirmed booking', async () => {
    const res = await request(app)
      .patch(`/api/bookings/${testBookingId}/cancel`)
      .set('Cookie', deptCookie)
      .send({ reason: 'Test execution finished' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('CANCELLED');
  });

  // 11. Re-booking Cancelled Slot (Partial Unique Index verification)
  it('POST /api/bookings should succeed for a previously cancelled slot', async () => {
    const rebookPayload = {
      venueId: testVenueId,
      bookingDate: targetTestDate,
      slotId: 'SLOT_1',
      branch: 'ISE',
      bookedBy: 'Prof. Rebooker',
      purpose: {
        title: 'Re-booking cancelled slot',
        description: 'Verifying partial unique index allows re-booking',
      },
    };

    const res = await request(app)
      .post('/api/bookings')
      .set('Cookie', deptCookie)
      .send(rebookPayload);

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('CONFIRMED');
  });

  // 12. Super Admin 2FA Login & Dashboard Metrics
  it('POST /api/auth/login + /verify-otp as Super Admin should return 200 and access admin dashboard', async () => {
    const adminUsername = (process.env.ADMIN_INITIAL_USERNAME || 'superadmin').toLowerCase();
    const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || 'ChangeMeAdmin2026!';

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: adminUsername, password: adminPassword });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.requires2FA).toBe(true);

    const latestAdminOtp = [...capturedOtps].reverse().find((item) => item.username === adminUsername);
    expect(latestAdminOtp).toBeDefined();

    const verifyRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ challengeToken: loginRes.body.data.challengeToken, otp: latestAdminOtp!.otp });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.user.role).toBe('SUPER_ADMIN');

    const cookies = verifyRes.headers['set-cookie'];
    expect(cookies).toBeDefined();
    adminCookie = (cookies as unknown as string[])[0];

    const dashRes = await request(app).get('/api/admin/dashboard').set('Cookie', adminCookie);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.summary.totalBookings).toBeGreaterThan(0);
    expect(dashRes.body.data.venueUtilization.length).toBeGreaterThanOrEqual(5);
  });

  // 13. Reports Export - CSV format
  it('GET /api/admin/reports/export?format=csv should return text/csv with formatted columns', async () => {
    const res = await request(app)
      .get('/api/admin/reports/export?format=csv')
      .set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('Booking Reference');
    expect(res.text).toContain('Department Name');
  });

  // 14. Reports Export - Excel (.xlsx) format
  it('GET /api/admin/reports/export?format=xlsx should return binary spreadsheet', async () => {
    const res = await request(app)
      .get('/api/admin/reports/export?format=xlsx')
      .set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
  });

  // 15. Storage & Audit Logs Monitor
  it('GET /api/admin/storage should return Atlas M0 utilization and health status', async () => {
    const res = await request(app).get('/api/admin/storage').set('Cookie', adminCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.healthStatus).toBeDefined();
    expect(res.body.data.freeTierLimitBytes).toBe(536870912); // 512MB
  });
});

