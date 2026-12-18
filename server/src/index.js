// Mila? API server: Express + express-session (stored in PostgreSQL) under /api/v1.
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);

const config = require('./config');
const db = require('./db');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const listingRoutes = require('./routes/listings');
const referenceRoutes = require('./routes/reference');
const adminRoutes = require('./routes/admin');
const notificationRoutes = require('./routes/notifications');
const listingClaimRoutes = require('./routes/listingClaims');
const recoveryRoutes = require('./routes/recovery');
const claimRoutes = require('./routes/claims');
const { startExpiryJob } = require('./jobs/expiryJob');

const app = express();

// The React app calls this API from another origin and must send the session cookie.
app.use(cors({ origin: config.clientUrl, credentials: true }));
app.use(express.json());

// Server-side sessions: the cookie holds only the session id (HttpOnly).
app.use(
  session({
    name: 'mila.sid',
    store: new PgSession({ pool: db, createTableIfMissing: true }),
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProduction,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  })
);

const api = express.Router();
api.get('/health', (req, res) => res.json({ ok: true }));
api.get('/health/db', async (req, res, next) => {
  try {
    await db.query('SELECT 1');
    res.json({ ok: true, database: 'connected' });
  } catch (err) {
    next(err);
  }
});
api.use('/auth', authRoutes);
api.use('/users', userRoutes);
api.use('/listings', listingClaimRoutes); // /listings/:id/claims, /found-response, /responses
api.use('/listings', recoveryRoutes);     // /listings/:id/recover/...
api.use('/listings', listingRoutes);
api.use('/claims', claimRoutes);
api.use('/admin', adminRoutes);
api.use('/notifications', notificationRoutes);
api.use(referenceRoutes); // GET /categories and GET /locations

app.use('/api/v1', api);
app.use(notFound);
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`Mila? API running on http://localhost:${config.port}/api/v1`);
  startExpiryJob();
});
