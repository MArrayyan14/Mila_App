// Runs the expiry job once by hand (handy for testing):  npm run expire
// To test, move a listing's created_at back 61 days in the database first, for example:
//   UPDATE listings SET created_at = now() - interval '61 days' WHERE listing_id = 1;
const db = require('../db');
const { runExpiry } = require('./expiryJob');

runExpiry()
  .then((count) => console.log(`Done: ${count} listing(s) marked Expired.`))
  .catch((err) => {
    console.error('Expiry run failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
