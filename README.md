# Mila? Campus Lost and Found

Final software engineering project by Team Chai Code at IBA Karachi. Mila? lets students and staff report lost or found items, search campus listings, submit claims, and confirm handovers. Administrators manage reports, users, categories, and locations.

## Requirements

- Node.js 18 or newer with npm.
- PostgreSQL 12 or newer and a local database named `mila`.
- A Cloudinary product environment and an unsigned upload preset for image uploads.
- A Brevo API key, a verified sender, and four active transactional templates for email delivery.

Cloudinary and Brevo are optional for a local walkthrough with seeded accounts and text-only listings.

## Start the API

In the project folder, open a terminal:

```bash
cd server
npm ci
cp .env.example .env
```

In PowerShell, use `Copy-Item .env.example .env` for the copy step. Set `DATABASE_URL` to the credentials and port for your own PostgreSQL database. Set `SESSION_SECRET` to a long random string. The default client origin is `http://localhost:5173`.

```bash
npm run migrate
npm run seed
npm run seed:listings
npm run dev
```

`npm run seed` adds reference categories and locations. The optional `npm run seed:listings` adds 36 fictional sample listings and verified demo users. Run it only in a local demo database.

The API is at `http://localhost:4000/api/v1`. Check `/api/v1/health` and `/api/v1/health/db` to confirm that the server and database respond.

To add a local administrator, run the following command from `server/` in a separate terminal with dependencies installed. Replace the example address and password with your own demo credentials.

```bash
npm run seed:admin -- admin@iba.edu.pk "ReplaceWithYourOwnPassword123" "Mila Admin"
```

Run the admin command only for an account you control. It creates the account or promotes an existing account with the supplied email and sets its password.

## Start the web app

In another terminal, from the project folder:

```bash
cd client
npm ci
cp .env.example .env
npm run dev -- --strictPort
```

Open `http://localhost:5173`. In `client/.env`, set `VITE_API_URL` to the API base URL and keep `VITE_ALLOWED_EMAIL_DOMAIN` aligned with the server variable `ALLOWED_EMAIL_DOMAINS`. Use the same hostname in both URLs for the session cookie.

Run `npm run build` from `client/` for a production frontend build.

## Configure optional integrations

### Cloudinary

Create an unsigned preset in Cloudinary for the browser upload flow. Set `VITE_CLOUDINARY_CLOUD_NAME` and `VITE_CLOUDINARY_UPLOAD_PRESET` in `client/.env`. Restart the frontend after changing environment variables. The app accepts JPEG or PNG up to 5 MB in the browser. Its API stores the image URL.

### Brevo

Put the API key and numeric IDs of the active transactional templates in `server/.env`. Use a verified sender with each template. Restart the API after changing environment variables.

| Environment variable | Template parameters |
| --- | --- |
| `BREVO_VERIFICATION_TEMPLATE_ID` | `fullName`, `verificationUrl` |
| `BREVO_RESET_TEMPLATE_ID` | `fullName`, `resetUrl` |
| `BREVO_EXPIRY_TEMPLATE_ID` | `fullName`, `listingTitle`, `listingUrl` |
| `BREVO_NOTIFICATION_TEMPLATE_ID` | `fullName`, `headline`, `message`, `link` |

For the notification email subject, use `{{ params.headline }}`. Verification and reset links use `CLIENT_URL`. Without Brevo credentials, the API logs delivery errors. Use the verified sample accounts for a demo without email delivery.

## Demo accounts and walkthrough

| Role | Email | Local sample password |
| --- | --- | --- |
| Student and finder | `seed.sara@iba.edu.pk` | `Seed12345` |
| Student and claimant | `seed.omar@khi.iba.edu.pk` | `Seed12345` |
| Staff | `seed.hina@iba.edu.pk` | `Seed12345` |

Use separate browser profiles for Sara and Omar. For a text-only demo with external email disabled, let Sara post a Found listing, then let Omar search for it and submit a claim. As Sara, accept the claim and start the handover. As Omar, confirm it. Check that the listing is Recovered and both accounts receive in-app notifications. Sign in with the administrator account and choose **Admin** in the navigation bar to review the dashboard and controls.

The default expiry job runs at server startup and daily at 02:00 in the server's time zone. It marks Active listings with zero claims as Expired after 60 days from posting or renewal. In a disposable local demo database, use `npm run expire` from `server/` to run the check once.

## Project layout

- `client/src/pages/`, `components/`, and `services/` hold the React interface and API calls.
- `server/src/routes/` contains the Express endpoints. `services/` handles notifications and email. `jobs/` holds the listing expiry task.
- `server/db/schema.sql` defines the PostgreSQL schema. The other scripts migrate and seed the database.
