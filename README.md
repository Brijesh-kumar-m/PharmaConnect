# PharmaConnect

A Next.js pharmacy directory and multi-store workspace. The public demo runs with fictional stock and browser-local changes. It does not take orders, collect payments, accept real pharmacy registrations or certify legal compliance.

[Home](https://pharmaconnect-demo.vercel.app) · [Dashboard](https://pharmaconnect-demo.vercel.app/demo) · [Customer sample](https://pharmaconnect-demo.vercel.app/store/sample-pharmacy) · [Architecture and verification](docs/architecture.md)

## Try the demo

1. Open the dashboard. The example retail store has 12 items, including two unavailable items. Use the pharmacy selector for the hospital draft.
2. In **Medicine inventory**, add a fictional item or import a sample CSV or Excel workbook. Preview errors before confirming.
3. Select **Publish stock**, review the changes and confirm the snapshot. **My website → Open website** shows the result in the same browser. Use **Publish website** to include profile changes.
4. The demo QR always opens the unchanged public sample. Browser-local edits never reach another phone. **Settings → Reset demo** clears the local changes.

Please use fictional details only. Anyone using this browser profile can see its saved demo state. The example prices are proposals. Account creation, cloud storage, staff invitations, reminders by email and private documents require a separate configured app.

## Run and test

Use Node 24 and npm. Run `npm ci` and `npm run dev`. Without server credentials the app defaults to the demo. To run the production build tests locally, stop the dev server and run these commands.

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

A machine with an existing Chromium executable can provide `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` instead of installing Chromium. The tests start an isolated demo instance on port 3199. The SQL under `drizzle/` is a SQLite test fixture. Embedded PostgreSQL tests apply the real migration files.

## Configure a separate private pilot

1. Create an isolated Supabase project when capacity is available. Keep email confirmation enabled. Configure the site URL, trusted redirects and SMTP.
2. Apply both files in `production/supabase/migrations/` in timestamp order as the database owner, each in a transaction. Keep the `pharma` schema outside the exposed API schemas. Check the private `pharmacy-licences` bucket and all Storage policies before allowing any uploads. Configure and test database and object backup recovery.
3. Copy `.env.example` to an untracked `.env.local` or use the private host's secret store. Set `DEMO_ONLY=false` only on the separate deployment. Supply `DATABASE_URL` for the transaction pooler with a trusted TLS chain, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` for private Storage and the verified operator's Auth UUID in `ADMIN_USER_ID`. Never expose database or secret keys to the browser.
4. Set `APP_ORIGIN` to the exact trusted HTTPS dashboard origin. Use the Next.js preset, the repository root and the standard output directory. Leave `BASE_DOMAIN` blank until wildcard DNS and certificates are verified. Use `/store/<slug>` for QR codes. Public subdomains resolve from the configured base domain.
5. Test with two verified accounts and fictional data. Exercise staff revocation, document replacement and signed-link expiry, suspension, QR scans from another device, and recovery before inviting real stores. Review the proposed disclosures, publication intervals, consent and domain requirements with the competent authority.

### Optional review emails

The public deployment has no active schedule. On a private pilot, configure a verified sender in `REMINDER_FROM`, a server-only `RESEND_API_KEY`, a random `CRON_SECRET`, and `ENABLE_REMINDERS=true`. The server connection must be able to read the confirmed owner email from Auth. Copy `vercel.cron.example.json` to `vercel.json` only after approval to send. The sample schedule is 03:30 UTC daily, 09:00 in India. Test retry handling and monitor delivery. The job never publishes stock automatically.
