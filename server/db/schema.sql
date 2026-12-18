-- Mila? database schema (Sprint 1).
-- Safe to run more than once. Run it with:  npm run migrate
--
-- T-1.1  users table
-- T-2.1  categories, locations, listings and claims tables (used from Sprint 2)
-- The "session" table is created automatically by connect-pg-simple.

CREATE TABLE IF NOT EXISTS users (
  user_id                    SERIAL PRIMARY KEY,
  full_name                  VARCHAR(100) NOT NULL,
  university_email           VARCHAR(255) NOT NULL UNIQUE,
  password_hash              VARCHAR(255) NOT NULL,
  role                       VARCHAR(10)  NOT NULL CHECK (role IN ('Student', 'Staff', 'Admin')),
  contact_number             VARCHAR(20),
  profile_picture_url        TEXT,
  is_verified                BOOLEAN      NOT NULL DEFAULT FALSE,
  verification_token_hash    VARCHAR(64),
  verification_token_expiry  TIMESTAMPTZ,
  reset_token_hash           VARCHAR(64),
  reset_token_expiry         TIMESTAMPTZ,
  failed_login_attempts      INTEGER      NOT NULL DEFAULT 0,
  first_failed_at            TIMESTAMPTZ,
  lockout_until              TIMESTAMPTZ,
  created_at                 TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_verification_token ON users (verification_token_hash);
CREATE INDEX IF NOT EXISTS idx_users_reset_token ON users (reset_token_hash);

CREATE TABLE IF NOT EXISTS categories (
  category_id  SERIAL PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS locations (
  location_id  SERIAL PRIMARY KEY,
  name         VARCHAR(100) NOT NULL UNIQUE,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS listings (
  listing_id             SERIAL PRIMARY KEY,
  user_id                INTEGER NOT NULL REFERENCES users (user_id),
  category_id            INTEGER NOT NULL REFERENCES categories (category_id),
  location_id            INTEGER NOT NULL REFERENCES locations (location_id),
  other_location_text    VARCHAR(100),
  type                   VARCHAR(5)  NOT NULL CHECK (type IN ('Lost', 'Found')),
  title                  VARCHAR(80) NOT NULL,
  description            VARCHAR(500) NOT NULL,
  item_date_time         TIMESTAMPTZ NOT NULL,
  image_url              TEXT,
  status                 VARCHAR(40) NOT NULL DEFAULT 'Active'
                         CHECK (status IN ('Active', 'Pending Claim', 'Claimed',
                                           'Pending Recovery Confirmation', 'Recovered',
                                           'Expired', 'Archived')),
  recovery_initiated_by  INTEGER REFERENCES users (user_id),
  recovery_confirmed_by  INTEGER REFERENCES users (user_id),
  recovery_confirmed_at  TIMESTAMPTZ,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at             TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS claims (
  claim_id              SERIAL PRIMARY KEY,
  listing_id            INTEGER NOT NULL REFERENCES listings (listing_id),
  claimant_id           INTEGER NOT NULL REFERENCES users (user_id),
  proof_of_ownership    TEXT NOT NULL,
  supporting_photo_url  TEXT,
  preferred_contact     VARCHAR(100) NOT NULL,
  status                VARCHAR(10) NOT NULL DEFAULT 'Pending'
                        CHECK (status IN ('Pending', 'Accepted', 'Rejected', 'Closed')),
  rejection_reason      TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A user can only have one pending claim on the same listing.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_pending_claim
  ON claims (listing_id, claimant_id) WHERE status = 'Pending';

-- ---------------------------------------------------------------------------
-- Sprint 2 additions (safe to run on a database that already has Sprint 1 tables)
-- ---------------------------------------------------------------------------

-- Set when an owner renews an Expired listing, so the 60-day clock restarts.
ALTER TABLE listings ADD COLUMN IF NOT EXISTS renewed_at TIMESTAMPTZ;

-- T-3.1: full-text search column (title + description) used by Browse in Sprint 3.
ALTER TABLE listings ADD COLUMN IF NOT EXISTS search_vector tsvector
  GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, ''))
  ) STORED;

CREATE INDEX IF NOT EXISTS idx_listings_search   ON listings USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_listings_user     ON listings (user_id);
CREATE INDEX IF NOT EXISTS idx_listings_category ON listings (category_id);
CREATE INDEX IF NOT EXISTS idx_listings_location ON listings (location_id);
CREATE INDEX IF NOT EXISTS idx_listings_type     ON listings (type);
CREATE INDEX IF NOT EXISTS idx_listings_status   ON listings (status);
CREATE INDEX IF NOT EXISTS idx_listings_created  ON listings (created_at DESC);

-- T-4.1: the claims table above already has status, rejection_reason and created_at,
-- and the one-pending-claim-per-user rule. These indexes speed up the Sprint 4 queries.
CREATE INDEX IF NOT EXISTS idx_claims_listing  ON claims (listing_id);
CREATE INDEX IF NOT EXISTS idx_claims_claimant ON claims (claimant_id);

-- ---------------------------------------------------------------------------
-- Sprint 3 additions (safe to run on a database that already has Sprint 1 and 2)
-- ---------------------------------------------------------------------------

-- Admins can suspend accounts. Suspended users cannot log in.
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT FALSE;

-- T-5.4: reports ("flags") of inappropriate listings, reviewed by an admin.
CREATE TABLE IF NOT EXISTS flags (
  flag_id      SERIAL PRIMARY KEY,
  listing_id   INTEGER NOT NULL REFERENCES listings (listing_id),
  reporter_id  INTEGER NOT NULL REFERENCES users (user_id),
  reason       VARCHAR(300) NOT NULL,
  status       VARCHAR(10) NOT NULL DEFAULT 'Open'
               CHECK (status IN ('Open', 'Dismissed', 'Removed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_by  INTEGER REFERENCES users (user_id),
  resolved_at  TIMESTAMPTZ
);

-- A user can only have one open report on the same listing.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_open_flag ON flags (listing_id, reporter_id) WHERE status = 'Open';
CREATE INDEX IF NOT EXISTS idx_flags_status ON flags (status);

-- T-6.2: in-app notifications.
CREATE TABLE IF NOT EXISTS notifications (
  notification_id  SERIAL PRIMARY KEY,
  user_id          INTEGER NOT NULL REFERENCES users (user_id),
  type             VARCHAR(40) NOT NULL,
  message          VARCHAR(300) NOT NULL,
  link             VARCHAR(200),
  is_read          BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, is_read, created_at DESC);

-- ---------------------------------------------------------------------------
-- Sprint 4 additions (safe to run on a database that already has Sprints 1 to 3)
-- ---------------------------------------------------------------------------

-- A claimant can withdraw their own pending claim, so claims get a fifth status.
ALTER TABLE claims DROP CONSTRAINT IF EXISTS claims_status_check;
ALTER TABLE claims ADD CONSTRAINT claims_status_check
  CHECK (status IN ('Pending', 'Accepted', 'Rejected', 'Closed', 'Withdrawn'));

-- Shown to claimants whose claim was closed when another claim was accepted.
ALTER TABLE claims ADD COLUMN IF NOT EXISTS system_message VARCHAR(200);

-- A listing can only ever have one accepted claim.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_accepted_claim ON claims (listing_id) WHERE status = 'Accepted';

-- "I found this": a finder tells the owner of a Lost listing they have the item.
CREATE TABLE IF NOT EXISTS found_responses (
  response_id        SERIAL PRIMARY KEY,
  listing_id         INTEGER NOT NULL REFERENCES listings (listing_id),
  responder_id       INTEGER NOT NULL REFERENCES users (user_id),
  message            VARCHAR(500) NOT NULL,
  preferred_contact  VARCHAR(100) NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One response per person per listing.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_found_response ON found_responses (listing_id, responder_id);
