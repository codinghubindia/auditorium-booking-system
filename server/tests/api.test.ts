import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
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
    } catch (err) {
      console.warn('[TEST_CLEANUP_WARN]', err);
    }
  };

  beforeAll(async () => {
    // Ensure database is clean of leftover test data before starting
    await cleanupAllTestData();
    // Seed default baseline venues and system accounts
    await seedDatabase();
  });

  afterAll(async () => {
    // Thoroughly clean up all created test bookings and audit logs so database remains pristine
    await cleanupAllTestData();
    await closeDatabaseConnection();
  });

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

  // 3. Authentication - Department User Login
  it('POST /api/auth/login with valid department credentials should return 200 and set cookie', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'ise_dept', password: 'Password@123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('DEPARTMENT_USER');
    expect(res.body.data.user.department.code).toBe('ISE');

    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    deptCookie = (cookies as unknown as string[])[0];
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

  // 12. Super Admin Login & Dashboard Metrics
  it('POST /api/auth/login as Super Admin should return 200 and access admin dashboard', async () => {
    const adminUsername = (process.env.ADMIN_INITIAL_USERNAME || 'superadmin').toLowerCase();
    const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || 'ChangeMeAdmin2026!';

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: adminUsername, password: adminPassword });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.role).toBe('SUPER_ADMIN');

    const cookies = loginRes.headers['set-cookie'];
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

