# PharmaConnect

A Next.js and Supabase pharmacy directory with a public medicine finder and a private, multi-store workspace. No medicine ordering, patient records, prescription processing or government certification.

## Quick start

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev`. The sample page at `/store/sample-pharmacy` works without credentials. The **Try local demo** button appears on localhost, saves sample changes in that browser and cannot publish real URLs. Sample records are illustrative.

## Hosted setup

1. Provision a dedicated Supabase project. Keep email confirmation enabled. Set the Site URL to your actual application URL and configure trusted redirects and SMTP before onboarding.
2. Run the SQL file under `production/supabase/migrations` in a single transaction as the database owner on an empty project. Keep the pharma schema outside exposed API schemas. The SQL under drizzle is a SQLite test fixture only.
3. Copy `.env.example` to `.env.local` and configure server-only values. Use the Supabase transaction pooler for DATABASE_URL with a trusted TLS chain. Supply SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY from the dedicated project. Use the confirmed administrator’s Auth UUID for ADMIN_USER_ID. Do not commit credentials.
4. Run `npm test`, `npm run typecheck` and `npm run build`. For Vercel, import this repository using the Next.js preset and set the same secrets. No custom build output directory is needed.
5. Set BASE_DOMAIN only after wildcard DNS and certificates are in place, for example example.in. A published store is available at /store/its-slug, with optional slug.example.in routing. Use a trusted host configuration.
6. Confirm registration and email, sign in, create the store, complete the readiness checklist, review the inventory and publish. Test a separate account, staff revocation, a real phone QR scan and the published URL while signed out. Review jurisdiction-specific disclosures and authority guidance before public launch.

## Data and permissions

The server validates the Supabase access token on every authenticated API request. The HTTP-only session expires with the token. Sign in again after expiry. Sign out clears this browser’s cookie. The server database connection requires table-owner privileges and bypasses RLS. Application checks enforce owner, viewer, inventory staff, publisher and platform roles. RLS also restricts direct authenticated reads to the owner's rows and denies browser writes. Invitations are grants to a verified email, without outbound email. Private documents are restricted to the owner. The dashboard has manual billing records and support tickets. Stock reminders are calculated on access. There is no automatic email, WhatsApp or payment collection.

Changes to the draft do not edit published snapshots. The public response excludes exact stock, batch, expiry, private documents and internal notes. Hospital pricing depends on the published policy. Profile, licence and pharmacist contact fields intended for display should be entered only with permission. The review policy is configurable by the platform administrator. A completed checklist does not certify regulatory compliance.

## Validation

The suite uses synthetic data on SQLite and embedded PostgreSQL with simulated Auth roles. It covers tenant separation, upload validation, Excel workbook round-trip, QR decoding, snapshot isolation, role changes and RLS. These checks cannot establish live Supabase authentication, mail delivery, Vercel configuration, domain ownership or legal approval.
