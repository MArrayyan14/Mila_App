# Mila? Sprints 1 to 3: Accounts, Listings, Search and Admin

Campus Lost and Found web app (Team Chai Code, IBA Karachi).
This folder holds everything planned for Sprint 1 on the stack from the project documents:
**React** (client), **Node.js + Express** (server, `/api/v1`), **PostgreSQL**, **express-session**, **bcrypt**,
**Cloudinary** (profile pictures) and **Nodemailer** (emails).

```
mila/
  server/   Express API + PostgreSQL scripts
  client/   React app (Vite)
```

## 1. What you need installed
- Node.js 18 or newer (https://nodejs.org)
- PostgreSQL 14 or newer, with a database called `mila`
- A free Cloudinary account (only for profile pictures)

## 2. Run the server
```bash
cd server
npm install
cp .env.example .env        # on Windows: copy .env.example .env
```
Open `server/.env` and set `DATABASE_URL` (your PostgreSQL user and password) and `SESSION_SECRET`
(any long random text). Then:
```bash
npm run migrate             # creates all tables
npm run seed                # adds the categories and campus locations
npm run seed:admin -- admin@iba.edu.pk Admin1234 "Mila Admin"   # creates the Admin account
npm run dev                 # starts the API on http://localhost:4000
```
Check it works: open http://localhost:4000/api/v1/health and http://localhost:4000/api/v1/health/db.

**Emails in development:** leave `SMTP_HOST` empty in `.env`. Mila? then prints each email, including
the verification and reset links, in the terminal where `npm run dev` is running. Copy the link from there.
To send real emails, fill in the `SMTP_*` values (for example a Gmail app password or a Mailtrap inbox).

## 3. Run the client
```bash
cd client
npm install
cp .env.example .env        # on Windows: copy .env.example .env
npm run dev                 # opens on http://localhost:5173
```

### Cloudinary (profile pictures)
1. In Cloudinary go to Settings, then Upload, then Upload presets, and add a preset.
2. Set **Signing mode** to **Unsigned**, and choose a folder name such as `mila-test`.
3. Put your cloud name and the preset name in `client/.env`
   (`VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET`), then restart `npm run dev`.

Everything else works without Cloudinary. Only choosing a profile picture needs it.

## 4. Sprint 1 ticket to file map (use this to split the code into chunks)

| Ticket | What it is | Files |
|---|---|---|
| T-1.1 | Users table | `server/db/schema.sql` (users section) |
| T-2.1 | Categories, Locations, Listings, Claims tables | `server/db/schema.sql`, `server/db/seed.js` |
| T-1.2 | Sessions, bcrypt, auth middleware | `server/src/index.js`, `server/src/middleware/requireAuth.js` |
| T-1.3 | Lockout and token logic | `server/src/routes/auth.js` (login), `server/src/utils/tokens.js` |
| T-1.4 | Auth and user endpoints | `server/src/routes/auth.js`, `server/src/routes/users.js` |
| T-1.5 | React screens | `client/src/pages/*`, `client/src/components/*` |
| T-1.6 | Seed Admin account | `server/db/seed-admin.js` |
| T-6.1 | Email service and templates | `server/src/services/emailService.js` |
| US-1.1 | Sign up with validation | `pages/Signup.jsx`, `utils/validation.js`, `server/src/utils/validators.js`, `/auth/signup` |
| US-1.2 | Verify email before login | `pages/VerifyEmail.jsx`, `/auth/verify-email`, `/auth/resend-verification` |
| US-1.3 | Log in and log out | `pages/Login.jsx`, `components/Navbar.jsx`, `context/AuthContext.jsx` |
| US-1.4 | Lock after 5 failed logins | `pages/Login.jsx` (countdown), `/auth/login` (lock logic) |
| US-1.5 | Forgot and reset password | `pages/ForgotPassword.jsx`, `pages/ResetPassword.jsx`, `/auth/forgot-password`, `/auth/reset-password` |
| US-1.6 | View and edit profile | `pages/Profile.jsx`, `/users/me` |
| US-1.7 | Profile picture and counters | `pages/Profile.jsx`, `utils/cloudinary.js` |
| US-1.8 | Change password | `pages/Profile.jsx` (ChangePasswordForm), `/users/me/password` |

## 5. How the main flows work
- **Sign up:** the form checks the rules, the server checks them again, hashes the password with bcrypt,
  saves the user as *not verified* and emails a one-time link (24 hours).
- **Verify:** the link opens `/verify-email?token=...`. The server compares the token's SHA-256 hash and marks the user verified.
- **Log in:** the server checks the lock, then the password, then that the email is verified. It then creates a session and
  sends the session id in an HttpOnly cookie. The browser sends that cookie back on every request.
- **Lockout:** 5 wrong passwords within 15 minutes lock the account for 15 minutes. Even the correct password is refused while locked.
- **Forgot and reset:** the answer is always "If this email exists, a reset link has been sent". The link works once and expires after 1 hour.
- **Profile picture:** the browser uploads the image directly to Cloudinary and sends only the returned link to `PUT /users/me`.

## 6. Where this differs from the API Reference (update the document)
- **New endpoints:** `POST /auth/verify-email` and `POST /auth/resend-verification` (email verification is not in the API Reference yet).
- **403 on login has two causes:** account locked (`code: ACCOUNT_LOCKED`, `retryAfterSeconds`) and email not verified (`code: EMAIL_NOT_VERIFIED`).
- **The 5th wrong password** returns 401 with `locked: true` and `retryAfterSeconds`, so the screen can start the countdown straight away.
- **`GET /users/me`** also returns `listingCount` and `claimCount` for the profile counters.
- **`PUT /users/me`** also returns the updated profile.
- **Extra column** `first_failed_at` on `users` (tracks the 15-minute window). The ERD has no such column.
- **bcryptjs** is used instead of the native `bcrypt` package. It is the same hashing algorithm and installs without a C++ compiler on Windows.

## 7. Manual test checklist (matches the Test Strategy)
Do these in the browser. For API-only checks use Postman (log in first so Postman keeps the cookie).

| Case | Try this | Expected |
|---|---|---|
| AUTH-01 | Sign up with a valid @iba.edu.pk email | 201. Check `users.password_hash` starts with `$2` |
| AUTH-02 | Sign up with a gmail address | Error in the form. API returns 400 |
| AUTH-03 | Passwords `abc1234`, `abcdefgh`, `12345678`, then `abcd1234` | First three rejected with red hints; last accepted |
| AUTH-04 | POST `/auth/signup` with role `Admin` | 400, no account |
| AUTH-05 | Sign up twice with the same email | 409, "An account with this email already exists" |
| AUTH-06 | Verify, then log in. Look at the cookie in dev tools | Cookie `mila.sid` is HttpOnly. `GET /users/me` returns the profile |
| AUTH-07 | Wrong password, then unknown email | Same 401 "Invalid email or password" both times |
| AUTH-08 | 5 wrong passwords, then the correct one | Countdown shown, 403 even with the right password. After 15 minutes (or set `lockout_until` to the past in the database) login works |
| AUTH-09 | Log out, then call `GET /users/me` | 401 |
| AUTH-10 | Forgot password for a real and an unknown email | Same message. Only the real one gets an email |
| AUTH-11 | Use a reset link twice; use an expired one | First works, others show "This link no longer works" |
| AUTH-12 | Edit name, number, picture | Saved. Email stays unchanged |
| AUTH-13 | Change password with a wrong current password, then the right one | 401 first, then success |
| AUTH-14 | Call `/users/me` with no session | 401 |
| Extra | Log in before verifying | "Please verify your email first" with a resend button |

To test time rules without waiting, edit timestamps in the database, for example:
`UPDATE users SET lockout_until = now() - interval '1 minute' WHERE university_email = '...';`

## 8. Not in Sprint 1
Listings, search, claims, recovery, the admin panel and notifications are later sprints. Only their database
tables exist already (ticket T-2.1), and the navbar search and "+ New Listing" button are placeholders.

---

# Sprint 2: Lost and Found Listings

Sprint 2 adds listings (report, view, edit, delete, My Listings), image upload, the listing status lifecycle,
60-day expiry with renew and archive, the search indexes, and the admin dashboard endpoint.

## If you already run Sprint 1, update like this
```bash
cd server
npm install                 # installs the new node-cron package (this also updates package-lock.json, commit it)
npm run migrate             # adds the renewed_at column, the search index and other indexes (safe to re-run)
npm run seed                # only needed if categories and locations are empty
npm run dev
```
Then restart the client with `npm run dev` in `client`. PostgreSQL **12 or newer** is needed
(the search column is a generated column).

**New server settings** (see `server/.env.example`):
- `BREVO_EXPIRY_TEMPLATE_ID`: create a third Brevo transactional template for the "your listing has expired" email.
  Its parameters are `fullName`, `listingTitle` and `listingUrl`.
- `EXPIRY_CRON` (default `0 2 * * *`, every day at 02:00) and `EXPIRY_JOB_ENABLED` (set to `false` to switch the job off).

## New pages
| Page | Address |
|---|---|
| Report an item | `/listings/new` |
| Listing detail | `/listings/:id` |
| Edit listing | `/listings/:id/edit` |
| My Listings | `/my-listings` |

## New API endpoints
| Method and path | What it does | Who |
|---|---|---|
| `GET /categories`, `GET /locations` | Active dropdown values ("Other" last) | any logged-in user |
| `POST /listings` | Create a listing (status Active) | any logged-in user |
| `GET /listings/:id` | One listing. Non-owners get 404 for Claimed, Pending Recovery, Recovered and Archived listings | logged in |
| `PUT /listings/:id` | Edit (type cannot change) | owner |
| `DELETE /listings/:id` | Soft delete (sets `deleted_at`) | owner |
| `PUT /listings/:id/renew` | Expired to Active, restarts the 60-day clock | owner |
| `PUT /listings/:id/archive` | Expired to Archived | owner |
| `GET /users/me/listings?status=` | Own listings, newest first, optional status filter | logged in |
| `GET /admin/dashboard` | Counters and listings created per week | Admin only |

Browsing and searching all listings (`GET /listings`) is Sprint 3.

**A listing in the API looks like this:**
`listingId, type, title, description, categoryId, categoryName, locationId, locationName, otherLocationText,
dateTime, imageUrl, status, ownerId, ownerName, createdAt, isOwner`

## Sprint 2 ticket to file map (use this to split the code into commits)

| Ticket | Files |
|---|---|
| US-2.1 Report an Item form | `client/src/pages/NewListing.jsx`, `client/src/components/ListingForm.jsx`, `client/src/utils/time.js`, `client/src/utils/listing.js` |
| US-2.2 Image upload with preview | `client/src/components/ImageUpload.jsx`, `client/src/utils/cloudinary.js` (from Sprint 1) |
| US-2.3 Listing detail page | `client/src/pages/ListingDetail.jsx` |
| US-2.4 Edit and delete | `client/src/pages/EditListing.jsx`, `client/src/components/ListingActions.jsx`, `client/src/components/ConfirmDialog.jsx` |
| US-2.5 My Listings | `client/src/pages/MyListings.jsx` |
| US-2.6 Status lifecycle | `server/src/utils/listingStatus.js` |
| US-2.7 Expiry and reminder email | `server/src/jobs/expiryJob.js`, `server/src/jobs/runExpiryOnce.js`, `server/src/services/emailService.js` |
| US-2.8 Renew and archive | renew/archive routes in `server/src/routes/listings.js`, buttons in `ListingActions.jsx` |
| T-2.2 Listing, category and location endpoints | `server/src/routes/listings.js`, `server/src/routes/reference.js`, `server/src/utils/listingQueries.js`, `server/src/routes/users.js` (`/me/listings`), `server/src/index.js` |
| T-2.3 Cloudinary upload | `client/src/utils/cloudinary.js`, `client/src/components/ImageUpload.jsx` |
| T-2.4 Validation and ownership check | `server/src/utils/listingValidators.js`, `server/src/middleware/listingAccess.js` |
| T-2.5 Listing React components | `ListingCard.jsx`, `TypeBadge.jsx`, `StatusBadge.jsx`, `PlaceholderIcon.jsx`, `client/src/services/listingApi.js`, `client/src/App.jsx`, `client/src/styles.css`, `client/src/api.js` |
| T-2.6 Renew/archive endpoints and expiry job | `server/src/routes/listings.js`, `server/src/jobs/*`, `server/src/config.js`, `server/.env.example`, `server/package.json` |
| T-3.1 Search and filter indexes | `server/db/schema.sql` (Sprint 2 section) |
| T-4.1 Claims table | `server/db/schema.sql` (claims indexes; the table itself already existed) |
| T-5.1 requireAdmin and dashboard | `server/src/middleware/requireAdmin.js`, `server/src/routes/admin.js` |

## Rules to know
- **Dates:** the date cannot be in the future. If you pick today and leave the time empty, the current time is used.
- **Other location:** choosing "Other" shows a text box, which is required and saved in `other_location_text`.
- **Status chips on My Listings:** All, Active, Pending Claim, Claimed, Recovered, plus Expired (so owners can find listings to renew).
  Archived listings are visible under All.
- **Expiry:** an Active listing with no claims at all expires 60 days after it was created or last renewed.
- **Claim This Item** on a detail page is a placeholder until Sprint 4.

## Manual test checklist (Test Strategy LST cases)
| Case | Try this | Expected |
|---|---|---|
| LST-01 | Post a Found listing with a photo | 201, status Active, opens the detail page |
| LST-02 | Title of 81 characters, description of 501, a future date, a missing field | Rejected with messages. 80 and 500 characters accepted. Counters show live |
| LST-03 | Upload a GIF, a PDF, a 6 MB PNG, then a small JPEG | First three rejected, the JPEG shows a preview |
| LST-04 | Choose location Other | A text box appears and is required |
| LST-05 | Open a listing as the owner, then as someone else | Owner sees Edit/Delete. Others see Claim This Item on Active Found listings |
| LST-06 | Edit the title and category, try the type | Saved. The other type button is disabled |
| LST-07 | As another user call `PUT` and `DELETE` on it (Postman) | 403 for both, 404 for an id that does not exist |
| LST-08 | Delete, cancel, delete again and confirm | Cancel keeps it. Confirm removes it. `GET /listings/:id` then gives 404 |
| LST-10 | In the database set `created_at` to 61 days ago, then `npm run expire` | Status Expired, owner gets the reminder email. Listings with a claim or under 60 days are unchanged |
| LST-11 | Renew an Expired listing; try on an Active one | Active again and the clock restarts. Active listing gives 409. Another user gives 403 |
| LST-12 | Archive an Expired listing | Status Archived, visible under All in My Listings, 404 for other users |
| LST-13 | My Listings with each chip, and `?status=Invalid` (Postman) | Filtered lists. Invalid gives 400 |
| ADM-01 | Call `GET /admin/dashboard` as a student, as admin, and logged out | 403, counters plus weekly activity, 401 |

---

# Sprint 3: Search, Filtering and the Admin Panel

Sprint 3 adds Browse (search, filters, sorting, 12 per page), the admin panel (dashboard, categories and
locations, flagged listings, users), reporting a listing, and in-app notifications.

## If you already run Sprint 2, update like this
```bash
cd server
npm run migrate             # adds the flags and notifications tables and the is_suspended column (safe to re-run)
npm run seed:listings       # optional: 36 sample listings in every status, for testing Browse and the admin screens
npm run dev
```
No new packages and no new settings are needed. Restart the client with `npm run dev` in `client`.

`npm run seed:listings` also creates three sample users (password `Seed12345`):
`seed.sara@iba.edu.pk`, `seed.omar@khi.iba.edu.pk`, `seed.hina@iba.edu.pk`.
Use `npm run seed:listings -- --reset` to remove the samples and add them again.
To use the admin panel you need an Admin account: `npm run seed:admin -- admin@iba.edu.pk Admin1234 "Mila Admin"`.

## What changed in the app
- **Home is now Browse.** The page at `/` lists every listing. The old welcome page was removed.
- **The navbar search box is the search bar.** It sends you to Browse with the words in the address and keeps your filters.
- **New pages:** `/notifications`, and the admin pages `/admin` (dashboard), `/admin/listings`, `/admin/flagged`,
  `/admin/categories`, `/admin/locations`, `/admin/users`. Admins see an Admin link in the navbar.
- **Report this listing** appears on the detail page of someone else's listing.

## New API endpoints
| Method and path | What it does | Who |
|---|---|---|
| `GET /listings` | Browse: `search`, `type`, `category`, `location`, `dateFrom`, `dateTo`, `status`, `sort`, `page`. Returns `items`, `page`, `totalPages`, `totalResults` | logged in |
| `POST /listings/:id/flag` | Report a listing (`reason`, up to 300 characters) | logged in, not the owner |
| `GET /notifications`, `GET /notifications/unread-count` | The user's notifications and the unread number | logged in |
| `PUT /notifications/read-all`, `PUT /notifications/:id/read` | Mark as read | logged in |
| `GET /admin/categories`, `GET /admin/locations` | All entries (including retired) with how many listings use each | Admin |
| `POST /admin/categories`, `POST /admin/locations` | Add (`name`) | Admin |
| `PUT /admin/categories/:id`, `PUT /admin/locations/:id` | Rename. "Other" location is protected (400) | Admin |
| `PUT /admin/categories/:id/retire`, `PUT /admin/locations/:id/retire` | Retire (hidden from new listings, kept on old ones) | Admin |
| `GET /admin/flagged` | Open reports with their listings, oldest first | Admin |
| `PUT /admin/flags/:id/dismiss` | Dismiss a report | Admin |
| `PUT /admin/listings/:id/remove` | Remove a listing, resolve its reports, notify the owner | Admin |
| `GET /admin/users?search=&page=` | Find users (20 per page) | Admin |
| `PUT /admin/users/:id/suspend`, `PUT /admin/users/:id/reactivate` | Suspend (also logs them out) or reactivate | Admin |

`GET /admin/dashboard` now also returns real `flaggedItems`. Login now refuses suspended accounts (403, `code: ACCOUNT_SUSPENDED`).

## How Browse works
- **Filters:** different filters are combined with AND. Several values inside one filter (`category=1,4`) are combined with OR.
- **Search:** 3 or more characters use PostgreSQL full-text search with prefix matching (`back` finds `backpack`),
  best match first when you have not chosen a sort. Under 3 characters uses ILIKE.
- **Status:** the default is Active. `All` means every status except Recovered and Archived. `Recovered` is admin-only (403 for others).
  Archived and deleted listings never appear. Archived is not a valid status filter (400).
- **Dates:** the date range filters the date the item was lost or found, including the last day.
- **Claimed listings:** they are not in the default Browse, but the status filter can show them, and anyone logged in can open them
  (this is how a user can check whether their item was already claimed). Recovered and Archived listings stay visible only to the
  owner and admins. This replaces the stricter rule from Sprint 2.
- **Address:** every filter, the sort and the page are in the address, so a filtered view can be copied, refreshed and used with the Back button.
- **Sort:** Most Recent (default), Oldest First, Alphabetical. The sort box sits above the results, next to the result count.

## Sprint 3 ticket to file map (use this to split the code into commits)

| Ticket | Files |
|---|---|
| US-3.1 Browse cards and pagination | `client/src/pages/Browse.jsx`, `client/src/components/Pagination.jsx`, `client/src/components/ListingCard.jsx` (grid layout) |
| US-3.2 Keyword search | `client/src/components/Navbar.jsx` (search box), search part of `server/src/utils/listingSearch.js` |
| US-3.3 Type, category and location filters | `client/src/components/FilterPanel.jsx` |
| US-3.4 Date range and status filters | `FilterPanel.jsx`, `client/src/utils/browseParams.js` (presets), `listingSearch.js` |
| US-3.5 Sorting and filters in the address | `Browse.jsx`, `client/src/utils/browseParams.js` |
| US-5.1 Dashboard counters | `client/src/pages/AdminDashboard.jsx`, `server/src/routes/admin.js` |
| US-5.2 Weekly chart and clickable counters | `AdminDashboard.jsx`, `client/src/pages/AdminListings.jsx` |
| US-5.3 Manage categories and locations | `client/src/pages/AdminReference.jsx` |
| US-5.4 Recovered history | the Recovered tab of `AdminListings.jsx` |
| US-5.5 Report a listing | `client/src/components/ReportDialog.jsx`, `ListingDetail.jsx`, `POST /listings/:id/flag` in `server/src/routes/listings.js` |
| US-5.6 Flagged queue | `client/src/pages/AdminFlagged.jsx` |
| US-5.7 Suspend and reactivate users | `client/src/pages/AdminUsers.jsx`, `server/src/routes/adminModeration.js`, login check in `server/src/routes/auth.js` |
| US-6.2 Notification list | `client/src/pages/Notifications.jsx`, `client/src/components/NotificationBell.jsx`, `client/src/services/notificationApi.js` |
| T-3.2 Query builder and `GET /listings` | `server/src/utils/listingSearch.js`, `server/src/routes/listings.js`, `server/src/utils/roles.js` |
| T-3.3 URL sync, mobile filter panel, seed data | `client/src/utils/browseParams.js`, filter toggle in `Browse.jsx`, `server/db/seed-listings.js`, `server/package.json` |
| T-5.2 Category and location endpoints | `server/src/routes/adminReference.js` |
| T-5.3 Admin React pages | `client/src/components/AdminLayout.jsx`, `client/src/pages/Admin*.jsx`, `client/src/services/adminApi.js`, `client/src/App.jsx`, `client/src/styles.css` |
| T-5.4 Flags table and moderation endpoints | `server/db/schema.sql` (flags, is_suspended), `server/src/routes/adminModeration.js`, `server/src/routes/admin.js` |
| T-6.2 notify() service and Notifications table | `server/src/services/notifier.js`, `server/src/routes/notifications.js`, `server/db/schema.sql`, hooks in `server/src/jobs/expiryJob.js` and `adminModeration.js` |

## Notifications created in Sprint 3
- A listing of yours expired (from the expiry job).
- An administrator removed a listing of yours.

Claim and recovery notifications, and the matching emails, are Sprint 4.

## Manual test checklist (Test Strategy SRCH and ADM cases)
After `npm run seed:listings`, a student sees 24 Active listings (2 pages), 32 with status `All` (3 pages), and 0 Recovered.

| Case | Try this | Expected |
|---|---|---|
| SRCH-01 | Open Browse | Newest first, 12 cards per page, numbered pagination, page 2 has the rest |
| SRCH-02 | Search `back`, then `wallet`, then `North Face` | Backpack listings for `back` (partial word works), the wallet listing, the North Face backpack |
| SRCH-03 | Search `id` | Results containing "id", no error (ILIKE path) |
| SRCH-04 | Type filter Lost, Found, All | Only that type; All shows both |
| SRCH-05 | Tick Bags and Keys | Bags and Keys listings (OR), nothing else |
| SRCH-06 | Search `wallet` + Found + a category + a location together | Only listings matching every condition (AND) |
| SRCH-07 | Date range, the three presets, and a From date after To | Only listings in range. The To date moves up if you pick an earlier one |
| SRCH-08 | Status: default, All, Claimed, then `?status=Recovered` as student and as admin | Active only; All excludes Recovered; Claimed shows 2; student gets an error (403); admin sees 2 Recovered |
| SRCH-09 | Look for the deleted and archived sample listings | Never visible in Browse |
| SRCH-10 | Sort: Most Recent, Oldest First, Alphabetical; `?sort=x` (Postman) | Correct order, A to Z by title; `x` gives 400 |
| SRCH-11 | Apply filters, copy the address, refresh, open in a new tab, press Back | Same filters and results each time |
| ADM-01 | Call every `/admin/*` endpoint as a student, as admin, and logged out | 403, success, 401 |
| ADM-02 | Open the dashboard and compare with the database | Counters match. Each card opens the matching list. The chart shows 8 weeks |
| ADM-03 | Add a category, rename it, retire it, then post a listing | Appears in the form; rename shows on old listings; retired one is missing from the form but old listings keep it |
| ADM-04 | Same for locations, and try to rename or retire "Other" | Same behaviour. "Other" is refused (400) and its buttons are disabled |
| ADM-05 | Add an empty or duplicate name; rename a non-existent id | 400, 409, 404 |
| Report | Report someone else's listing twice; report your own | First works, second 409, own listing 403 |
| Flagged | Dismiss one report, remove another listing | Dismissed report leaves the queue. Removed listing disappears everywhere and its owner gets a notification |
| Suspend | Suspend a student who is logged in elsewhere, then try to log in as them | They are logged out at once and login says the account is suspended. Reactivate lets them in again |
| Notify | Run `npm run expire` on an old listing; remove a listing as admin | The owner's bell shows the notification; opening it marks it read |
