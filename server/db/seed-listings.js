// T-3.3: adds 36 sample listings in every status so you can test Browse, search, filters,
// sorting, pagination and the admin screens.
//
//   npm run seed:listings            adds the samples (does nothing if they are already there)
//   npm run seed:listings -- --reset removes the old samples first, then adds them again
//
// Listings that are Pending Claim, Claimed, Pending Recovery or Recovered also get matching sample claims,
// so the claim and handover screens have something to show.
// It creates three sample users (password Seed12345, already verified, with a phone number):
//   seed.sara@iba.edu.pk   seed.omar@khi.iba.edu.pk   seed.hina@iba.edu.pk
// Run "npm run seed" first so the categories and locations exist.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const PASSWORD = 'Seed12345';
const SEED_USERS = [
  { name: 'Sara Khan', email: 'seed.sara@iba.edu.pk', role: 'Student', phone: '03001110001' },
  { name: 'Omar Siddiqui', email: 'seed.omar@khi.iba.edu.pk', role: 'Student', phone: '03001110002' },
  { name: 'Hina Raza', email: 'seed.hina@iba.edu.pk', role: 'Staff', phone: '03001110003' },
];

// type, title, description, category, location, status, days ago it was posted, [other-location text], [deleted]
// Active listings are all posted within the last 50 days so the expiry job leaves them alone.
const LISTINGS = [
  ['Found', 'Black North Face backpack', 'Black backpack with a red zip pull. Found on a bench near the library entrance.', 'Bags', 'Library', 'Active', 0],
  ['Lost', 'Silver house keys', 'Three keys on a silver ring with a small blue tag. Lost somewhere between the cafeteria and the main building.', 'Keys', 'Cafeteria', 'Active', 1],
  ['Found', 'Student ID card', 'ID card of a student from the business school. Found at the sports complex gate.', 'Documents / ID Cards', 'Sports Complex', 'Active', 1],
  ['Lost', 'Black leather wallet', 'Black leather wallet with a metro card inside. Last seen in the main building corridor.', 'Accessories', 'Main Building', 'Active', 2],
  ['Found', 'Blue steel water bottle', 'Dark blue insulated bottle with a dent near the bottom.', 'Other', 'Cafeteria', 'Active', 2],
  ['Lost', 'White AirPods case', 'White wireless earbuds case with a small scratch on the lid.', 'Electronics', 'Library', 'Active', 3],
  ['Found', 'Casio scientific calculator', 'Grey Casio calculator found on a desk after the statistics exam.', 'Electronics', 'Main Building', 'Active', 3],
  ['Lost', 'Prescription glasses', 'Black rectangular frames in a brown case. Needed urgently.', 'Accessories', 'Parking Lot', 'Active', 4],
  ['Found', 'Red umbrella', 'Large red umbrella with a wooden handle left in the cafeteria.', 'Other', 'Cafeteria', 'Active', 4],
  ['Lost', 'Laptop charger', 'Black 65W charger with a white cable tie wrapped around it.', 'Electronics', 'Library', 'Active', 5],
  ['Found', 'Mathematics notebook', 'Green spiral notebook with calculus notes. The name inside is smudged.', 'Books & Stationery', 'Main Building', 'Active', 5],
  ['Lost', 'Grey hoodie', 'Grey zip hoodie with a small university logo, size medium.', 'Clothing', 'Sports Complex', 'Active', 6],
  ['Found', 'Toyota car keys', 'Car key with a Toyota logo and a leather keychain found in the parking lot.', 'Keys', 'Parking Lot', 'Active', 7],
  ['Lost', 'USB flash drive 32GB', 'Silver USB drive with project files. Please contact if found.', 'Electronics', 'Library', 'Active', 8],
  ['Found', 'Analog wrist watch', 'Brown strap wrist watch with a cracked glass found in the hostel common room.', 'Accessories', 'Hostel', 'Active', 9],
  ['Lost', 'Black backpack with laptop', 'Plain black backpack that has a laptop and a notebook inside. Very urgent.', 'Bags', 'Cafeteria', 'Active', 10],
  ['Found', 'Prayer beads', 'Wooden prayer beads found in the main building prayer room.', 'Accessories', 'Main Building', 'Active', 12],
  ['Lost', 'Blue denim jacket', 'Light blue denim jacket with a missing button.', 'Clothing', 'Hostel', 'Active', 14],
  ['Found', 'Physics textbook', 'University Physics textbook with yellow highlights, found on the library second floor.', 'Books & Stationery', 'Library', 'Active', 16],
  ['Lost', 'Set of two keys', 'Two small keys on a red string, one looks like a locker key.', 'Keys', 'Other', 'Active', 18, 'Near the Gate 3 bus stop'],
  ['Found', 'Passport size photos', 'Envelope with passport size photos, found near the admissions office.', 'Documents / ID Cards', 'Main Building', 'Active', 22],
  ['Lost', 'Wireless mouse', 'Black Logitech wireless mouse without its USB receiver.', 'Electronics', 'Library', 'Active', 30],
  ['Found', 'Sports water flask', 'Orange sports flask with a bite mark on the cap.', 'Other', 'Sports Complex', 'Active', 40],
  ['Lost', 'Maroon scarf', 'Maroon wool scarf with a fringe, a gift from my mother.', 'Clothing', 'Cafeteria', 'Active', 48],
  ['Found', 'Green lunch box', 'Green lunch box with a plastic fork inside, found near the hostel.', 'Bags', 'Hostel', 'Pending Claim', 6],
  ['Found', 'Gold earring', 'Single gold earring found in the library washroom corridor.', 'Accessories', 'Library', 'Pending Claim', 11],
  ['Found', 'Bluetooth speaker', 'Small black speaker found on the cafeteria terrace.', 'Electronics', 'Cafeteria', 'Pending Claim', 13],
  ['Found', 'Library card', 'University library card found at the sports complex.', 'Documents / ID Cards', 'Sports Complex', 'Claimed', 15],
  ['Found', 'White sports shoes', 'Pair of white running shoes left outside the sports complex.', 'Clothing', 'Sports Complex', 'Claimed', 19],
  ['Found', 'Black tablet cover', 'Black leather tablet cover found in a classroom.', 'Electronics', 'Main Building', 'Pending Recovery Confirmation', 17],
  ['Found', 'Student ID card (recovered)', 'ID card returned to its owner after the handover.', 'Documents / ID Cards', 'Library', 'Recovered', 25],
  ['Found', 'Brown leather gloves', 'Brown gloves, returned to their owner.', 'Clothing', 'Parking Lot', 'Recovered', 28],
  ['Lost', 'Old calculator', 'Orange calculator lost a long time ago. Nobody came forward.', 'Electronics', 'Main Building', 'Expired', 70],
  ['Found', 'Plain black umbrella', 'Black folding umbrella. Nobody claimed it.', 'Other', 'Cafeteria', 'Expired', 75],
  ['Lost', 'Notebook with blue cover', 'Archived by the owner after it expired.', 'Books & Stationery', 'Library', 'Archived', 90],
  ['Lost', 'Deleted sample listing', 'This listing was deleted, so it must never appear anywhere.', 'Other', 'Other', 'Active', 3, 'Somewhere on campus', true],
];

async function main() {
  const reset = process.argv.includes('--reset');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    const hash = await bcrypt.hash(PASSWORD, 10);
    const userIds = [];
    for (const u of SEED_USERS) {
      const { rows } = await pool.query(
        `INSERT INTO users (full_name, university_email, password_hash, role, is_verified, contact_number)
         VALUES ($1, $2, $3, $4, TRUE, $5)
         ON CONFLICT (university_email) DO UPDATE SET is_verified = TRUE, contact_number = EXCLUDED.contact_number
         RETURNING user_id`,
        [u.name, u.email, hash, u.role, u.phone]
      );
      userIds.push(rows[0].user_id);
    }

    const existing = await pool.query('SELECT count(*)::int AS total FROM listings WHERE user_id = ANY($1::int[])', [userIds]);
    if (existing.rows[0].total > 0 && !reset) {
      console.log(`Sample listings are already there (${existing.rows[0].total}). Use --reset to replace them.`);
      return;
    }
    if (reset) {
      await pool.query('DELETE FROM found_responses WHERE listing_id IN (SELECT listing_id FROM listings WHERE user_id = ANY($1::int[]))', [userIds]);
      await pool.query('DELETE FROM flags WHERE listing_id IN (SELECT listing_id FROM listings WHERE user_id = ANY($1::int[]))', [userIds]);
      await pool.query('DELETE FROM claims WHERE listing_id IN (SELECT listing_id FROM listings WHERE user_id = ANY($1::int[]))', [userIds]);
      await pool.query('DELETE FROM listings WHERE user_id = ANY($1::int[])', [userIds]);
    }

    const categories = Object.fromEntries((await pool.query('SELECT category_id, name FROM categories')).rows.map((r) => [r.name, r.category_id]));
    const locations = Object.fromEntries((await pool.query('SELECT location_id, name FROM locations')).rows.map((r) => [r.name, r.location_id]));

    let added = 0;
    for (let i = 0; i < LISTINGS.length; i += 1) {
      const [type, title, description, category, location, status, daysAgo, otherText, deleted] = LISTINGS[i];
      if (!categories[category] || !locations[location]) {
        throw new Error(`Missing category "${category}" or location "${location}". Run "npm run seed" first.`);
      }
      // Posted "daysAgo" days ago (plus a few hours so same-day items sort in a stable order);
      // the item itself was lost or found a few hours before it was posted.
      const ownerId = userIds[i % userIds.length];
      const claimantId = userIds[(i + 1) % userIds.length];
      const thirdId = userIds[(i + 2) % userIds.length];
      const inserted = await pool.query(
        `INSERT INTO listings
           (user_id, category_id, location_id, other_location_text, type, title, description,
            item_date_time, status, created_at, deleted_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7,
                 now() - make_interval(days => $8::int, hours => $9::int + 3),
                 $10,
                 now() - make_interval(days => $8::int, hours => $9::int),
                 CASE WHEN $11::boolean THEN now() ELSE NULL END)
         RETURNING listing_id`,
        [ownerId, categories[category], locations[location], otherText || null, type, title, description,
         daysAgo, i % 6, status, Boolean(deleted)]
      );
      const listingId = inserted.rows[0].listing_id;
      added += 1;

      // Sample claims that match the listing's status.
      const addClaim = (claimant, claimStatus, proof, contact) => pool.query(
        `INSERT INTO claims (listing_id, claimant_id, proof_of_ownership, preferred_contact, status)
         VALUES ($1, $2, $3, $4, $5)`,
        [listingId, claimant, proof, contact, claimStatus]
      );
      if (status === 'Pending Claim') {
        await addClaim(claimantId, 'Pending', 'It has a small scratch near the corner and my initials inside.', '03004440001');
        if (title === 'Green lunch box') {
          await addClaim(thirdId, 'Pending', 'My name is written under the lid in marker.', 'sample.claimant@iba.edu.pk');
        }
      }
      if (['Claimed', 'Pending Recovery Confirmation', 'Recovered'].includes(status)) {
        await addClaim(claimantId, 'Accepted', 'I can describe what was inside and where I lost it.', '03004440002');
      }
      if (status === 'Pending Recovery Confirmation') {
        await pool.query('UPDATE listings SET recovery_initiated_by = $2 WHERE listing_id = $1', [listingId, ownerId]);
      }
      if (status === 'Recovered') {
        await pool.query(
          `UPDATE listings SET recovery_initiated_by = $2, recovery_confirmed_by = $3,
                  recovery_confirmed_at = now() - interval '1 day' WHERE listing_id = $1`,
          [listingId, ownerId, claimantId]
        );
      }
    }
    console.log(`Added ${added} sample listings. Sample users log in with the password ${PASSWORD}.`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Seeding listings failed:', err.message);
  process.exit(1);
});
