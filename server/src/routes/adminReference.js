// T-5.2: add, rename and retire categories and locations (Milestone 2, section 4.5.2).
// One router is built twice, for categories and for locations.
//   GET    /admin/categories          all entries, including retired ones, with how many listings use them
//   POST   /admin/categories          add        { name }
//   PUT    /admin/categories/:id      rename     { name }   (renames show on every listing that uses it)
//   PUT    /admin/categories/:id/retire
// The same four routes exist under /admin/locations. The location "Other" can never be renamed or retired.
const express = require('express');

const db = require('../db');
const asyncHandler = require('../utils/asyncHandler');

const NAME_MAX = 100;

// table, idColumn and listingColumn are fixed names from this file (never user input).
function makeReferenceRouter({ table, idColumn, idKey, label, protectOther }) {
  const router = express.Router();

  const toEntry = (row) => ({
    [idKey]: row.id,
    name: row.name,
    isActive: row.is_active,
    listingCount: row.listing_count === undefined ? undefined : Number(row.listing_count),
  });

  const cleanName = (value) => (typeof value === 'string' ? value.trim() : '');
  const invalidName = (name) => {
    if (!name) return `Enter a ${label} name`;
    if (name.length > NAME_MAX) return `The name must be ${NAME_MAX} characters or fewer`;
    return null;
  };
  const parseId = (req, res) => {
    if (!/^\d+$/.test(req.params.id)) {
      res.status(404).json({ message: `${label} not found` });
      return null;
    }
    return Number(req.params.id);
  };

  router.get('/', asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT t.${idColumn} AS id, t.name, t.is_active,
              (SELECT count(*) FROM listings l
                WHERE l.${idColumn} = t.${idColumn} AND l.deleted_at IS NULL)::int AS listing_count
         FROM ${table} t
        ORDER BY (t.name = 'Other'), t.${idColumn}`
    );
    res.json(rows.map(toEntry));
  }));

  router.post('/', asyncHandler(async (req, res) => {
    const name = cleanName((req.body || {}).name);
    const problem = invalidName(name);
    if (problem) return res.status(400).json({ message: 'Invalid input', errors: { name: problem } });

    try {
      const { rows } = await db.query(
        `INSERT INTO ${table} (name) VALUES ($1) RETURNING ${idColumn} AS id, name, is_active`,
        [name]
      );
      res.status(201).json(toEntry(rows[0]));
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ message: `A ${label} with this name already exists (it may be retired)` });
      }
      throw err;
    }
  }));

  router.put('/:id', asyncHandler(async (req, res) => {
    const id = parseId(req, res);
    if (id === null) return undefined;

    const name = cleanName((req.body || {}).name);
    const problem = invalidName(name);
    if (problem) return res.status(400).json({ message: 'Invalid input', errors: { name: problem } });

    const current = await db.query(`SELECT name FROM ${table} WHERE ${idColumn} = $1`, [id]);
    if (!current.rows[0]) return res.status(404).json({ message: `${label} not found` });
    if (protectOther && current.rows[0].name === 'Other') {
      return res.status(400).json({ message: 'The "Other" location cannot be renamed' });
    }

    try {
      const { rows } = await db.query(
        `UPDATE ${table} SET name = $1 WHERE ${idColumn} = $2 RETURNING ${idColumn} AS id, name, is_active`,
        [name, id]
      );
      res.json(toEntry(rows[0]));
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ message: `A ${label} with this name already exists` });
      }
      throw err;
    }
  }));

  router.put('/:id/retire', asyncHandler(async (req, res) => {
    const id = parseId(req, res);
    if (id === null) return undefined;

    const current = await db.query(`SELECT name FROM ${table} WHERE ${idColumn} = $1`, [id]);
    if (!current.rows[0]) return res.status(404).json({ message: `${label} not found` });
    if (protectOther && current.rows[0].name === 'Other') {
      return res.status(400).json({ message: 'The "Other" location cannot be retired' });
    }

    // Retiring only hides it from new listings. Old listings keep showing the name.
    const { rows } = await db.query(
      `UPDATE ${table} SET is_active = FALSE WHERE ${idColumn} = $1 RETURNING ${idColumn} AS id, name, is_active`,
      [id]
    );
    res.json(toEntry(rows[0]));
  }));

  return router;
}

module.exports = {
  categoriesRouter: makeReferenceRouter({
    table: 'categories', idColumn: 'category_id', idKey: 'categoryId', label: 'category', protectOther: false,
  }),
  locationsRouter: makeReferenceRouter({
    table: 'locations', idColumn: 'location_id', idKey: 'locationId', label: 'location', protectOther: true,
  }),
};
