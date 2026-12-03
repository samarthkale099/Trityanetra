import * as dotenv from 'dotenv';
// Same initialisation as the server: uses config/serviceAccountKey.json when present.
import admin from '../src/db/firebase';
import { hashPassword } from '../src/modules/auth/passwordHash.util';

dotenv.config();

async function resetPassword() {
  const email = process.argv[2];
  const newPassword = process.argv[3];

  if (!email || !newPassword) {
    console.error('Usage: npx ts-node scripts/reset-password.ts <EMAIL> <NEW_PASSWORD>');
    process.exit(1);
  }
  if (newPassword.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }

  const db = admin.firestore();
  const existing = await db.collection('users').where('email', '==', email).limit(1).get();
  if (existing.empty) {
    console.error(`No user found with email: ${email}`);
    process.exit(1);
  }

  const hashed = await hashPassword(newPassword);
  await existing.docs[0].ref.set(
    {
      passwordHash: hashed,
      emailVerified: true, // lets the account log in without email verification
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  console.log(`✅ Password reset for ${email}`);
  process.exit(0);
}

resetPassword().catch((err) => {
  console.error('❌ Reset failed:', err);
  process.exit(1);
});