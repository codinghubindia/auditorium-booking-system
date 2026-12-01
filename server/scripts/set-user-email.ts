import dotenv from 'dotenv';
import { z } from 'zod';
import { connectToDatabase, closeDatabaseConnection } from '../lib/mongodb.js';

dotenv.config();

/**
 * CLI utility to set or update the 2FA email field for an existing user account.
 * Usage: npm run user:set-email -- <username> <email>
 */
async function setUserEmail() {
  const [, , rawUsername, rawEmail] = process.argv;

  if (!rawUsername || !rawEmail) {
    console.error('Usage: npm run user:set-email -- <username> <email>');
    process.exit(1);
  }

  const username = rawUsername.trim().toLowerCase();
  const email = z.string().trim().toLowerCase().email('Please provide a valid email address').parse(rawEmail);

  const { db } = await connectToDatabase();
  const result = await db.collection('users').findOneAndUpdate(
    { username },
    { $set: { email, updatedAt: new Date() } },
    { returnDocument: 'after' }
  );

  if (!result) {
    console.error(`User '${username}' was not found in the database.`);
    process.exit(1);
  }

  console.log(`Updated 2FA email for '@${result.username}' (${result.role}) -> ${result.email}`);
}

setUserEmail()
  .then(() => closeDatabaseConnection())
  .catch((err) => {
    console.error('[SET_USER_EMAIL_FAILED]', err?.message || err);
    process.exit(1);
  });
