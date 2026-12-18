// T-4.4: runs several SQL statements as one all-or-nothing step.
// Accepting a claim changes three things (the claim, the other claims, the listing), and they
// must never be half done. The functions that use this lock the listing row first
// (SELECT ... FOR UPDATE), so two people acting at the same moment are handled one after the other.
//
//   const result = await withTransaction(async (client) => {
//     ...client.query(...)
//     if (somethingIsWrong) return { abort: true, status: 409, body: { message: '...' } };
//     return { ok: true, ... };
//   });
//
// Returning { abort: true } undoes everything done so far. Throwing an error does too.
const db = require('../db');

async function withTransaction(work) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    if (result && result.abort) {
      await client.query('ROLLBACK');
    } else {
      await client.query('COMMIT');
    }
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('Rollback failed:', rollbackError.message);
    }
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { withTransaction };
