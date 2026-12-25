import bcrypt from 'bcryptjs';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { User } from '../src/models/User.js';

async function seedAdmin() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    console.error('ERROR: ADMIN_EMAIL and ADMIN_PASSWORD must be set in environment variables.');
    process.exit(1);
  }

  if (env.ADMIN_PASSWORD.length < 8) {
    console.error('ERROR: ADMIN_PASSWORD must be at least 8 characters long.');
    process.exit(1);
  }

  await connectDatabase();

  const email = env.ADMIN_EMAIL.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);

  const user = await User.findOneAndUpdate(
    { email },
    {
      $set: {
        name: env.ADMIN_NAME || 'Match Admin',
        email,
        passwordHash,
        role: 'admin',
      },
    },
    { upsert: true, new: true }
  );

  console.log(`Admin account ready: ${user.email} (role: ${user.role})`);
  await disconnectDatabase();
}

seedAdmin().catch((err) => {
  console.error('Failed to seed admin:', err.message);
  process.exit(1);
});
