import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { connectToDatabase, closeDatabaseConnection } from '../lib/mongodb.js';
import { initializeIndexes } from './init-indexes.js';
import {
  DEFAULT_VENUES,
  DEFAULT_DEPARTMENTS,
  ROLES,
} from '../config/constants.js';

dotenv.config();

export async function seedDatabase() {
  console.log('====================================================');
  console.log(' SEEDING AUDITORIUM BOOKING SYSTEM DATABASE');
  console.log('====================================================');

  await initializeIndexes();

  const { db } = await connectToDatabase();
  const now = new Date();

  // 1. Seed 5 Default Venues
  console.log('\n[1/4] Seeding venues...');
  for (const v of DEFAULT_VENUES) {
    const existing = await db.collection('venues').findOne({ code: v.code });
    if (!existing) {
      await db.collection('venues').insertOne({
        name: v.name,
        code: v.code,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
      console.log(`  + Created venue: ${v.name} (${v.code})`);
    } else {
      console.log(`  = Venue already exists: ${v.name} (${v.code})`);
    }
  }

  // 2. Seed Default Departments
  console.log('\n[2/4] Seeding academic departments...');
  const deptMap = new Map<string, any>();
  for (const d of DEFAULT_DEPARTMENTS) {
    let dept = await db.collection('departments').findOne({ code: d.code });
    if (!dept) {
      const res = await db.collection('departments').insertOne({
        name: d.name,
        code: d.code,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
      dept = { _id: res.insertedId, ...d };
      console.log(`  + Created department: ${d.name} (${d.code})`);
    } else {
      console.log(`  = Department already exists: ${d.name} (${d.code})`);
    }
    deptMap.set(d.code, dept);
  }

  // 3. Seed Super Admin User
  console.log('\n[3/4] Seeding Super Admin account...');
  const adminUsername = (process.env.ADMIN_INITIAL_USERNAME || 'superadmin').toLowerCase();
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || 'ChangeMeAdmin2026!';
  const adminEmail = process.env.ADMIN_INITIAL_EMAIL?.trim().toLowerCase() || null;

  const existingAdmin = await db.collection('users').findOne({ username: adminUsername });
  if (!existingAdmin) {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(adminPassword, salt);

    await db.collection('users').insertOne({
      username: adminUsername,
      email: adminEmail,
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      departmentId: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    console.log(`  + Super Admin created: '${adminUsername}'`);
  } else {
    const adminUpdate: Record<string, any> = { isActive: true, updatedAt: now };
    if (adminEmail && !existingAdmin.email) {
      adminUpdate.email = adminEmail;
    }
    await db.collection('users').updateOne(
      { _id: existingAdmin._id },
      { $set: adminUpdate }
    );
    console.log(`  = Super Admin already exists (preserved password): '${adminUsername}'`);
  }

  // 4. Seed Department User Accounts
  console.log('\n[4/4] Seeding Department user accounts...');
  const defaultDeptPassword = 'Password@123';
  const salt = await bcrypt.genSalt(10);
  const deptPasswordHash = await bcrypt.hash(defaultDeptPassword, salt);

  for (const d of DEFAULT_DEPARTMENTS) {
    const existingUser = await db.collection('users').findOne({ username: d.username });
    const dept = deptMap.get(d.code);

    if (!existingUser && dept) {
      await db.collection('users').insertOne({
        username: d.username,
        email: null,
        passwordHash: deptPasswordHash,
        role: ROLES.DEPARTMENT_USER,
        departmentId: dept._id,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
      console.log(`  + Created department login: '${d.username}' (Department: ${d.code})`);
    } else if (existingUser) {
      await db.collection('users').updateOne(
        { _id: existingUser._id },
        { $set: { isActive: true, updatedAt: now } }
      );
      console.log(`  = Department login already exists (preserved password): '${d.username}'`);
    }
  }

  console.log('\n====================================================');
  console.log(' DATABASE SEEDING COMPLETED SUCCESSFULLY');
  console.log('====================================================');
}

if (process.argv[1]?.endsWith('seed.ts')) {
  seedDatabase()
    .then(() => closeDatabaseConnection())
    .catch((err) => {
      console.error('[SEED_FAILED]', err);
      process.exit(1);
    });
}

