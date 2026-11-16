// T-1.6: creates (or promotes) the Admin account directly in the database,
// because sign up is not allowed to create admins.
//
// Usage:  npm run seed:admin -- admin@iba.edu.pk Admin1234 "Mila Admin"
// or set ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_NAME in .env
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

async function main() {
  const email = (process.argv[2] || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.argv[3] || process.env.ADMIN_PASSWORD;
  const name = process.argv[4] || process.env.ADMIN_NAME || 'Mila Admin';

  if (!email || !password) {
    console.error('Provide an email and password: npm run seed:admin -- <email> <password> "<name>"');
    process.exit(1);
  }
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    console.error('Password needs 8+ characters with at least one letter and one number.');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO users (full_name, university_email, password_hash, role, is_verified)
     VALUES ($1, $2, $3, 'Admin', TRUE)
     ON CONFLICT (university_email)
     DO UPDATE SET role = 'Admin', is_verified = TRUE, password_hash = EXCLUDED.password_hash`,
    [name, email, hash]
  );
  console.log(`Admin account ready: ${email}`);
  await pool.end();
}

main().catch((err) => {
  console.error('Seeding admin failed:', err.message);
  process.exit(1);
});
