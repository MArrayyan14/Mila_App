// Adds the default categories and campus locations (from Milestone 2).
require('dotenv').config();
const { Pool } = require('pg');

const categories = [
  'Electronics', 'Documents / ID Cards', 'Bags', 'Keys',
  'Clothing', 'Accessories', 'Books & Stationery', 'Other',
];
const locations = [
  'Main Building', 'Cafeteria', 'Library', 'Sports Complex',
  'Parking Lot', 'Hostel', 'Other',
];

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  for (const name of categories) {
    await pool.query('INSERT INTO categories (name) VALUES ($1) ON CONFLICT (name) DO NOTHING', [name]);
  }
  for (const name of locations) {
    await pool.query('INSERT INTO locations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING', [name]);
  }
  console.log('Seeded categories and locations.');
  await pool.end();
}

main().catch((err) => {
  console.error('Seeding failed:', err.message);
  process.exit(1);
});
