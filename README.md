# PharmaConnect

[PharmaConnect](https://pharmaconnect-bkm.vercel.app) · [Template collection](https://pharmaconnect-bkm.vercel.app/templates) · [Create account](https://pharmaconnect-bkm.vercel.app/signup) · [Sign in](https://pharmaconnect-bkm.vercel.app/login) · [Developer login](https://pharmaconnect-bkm.vercel.app/admin/login) · [Compare plans](https://pharmaconnect-bkm.vercel.app/pricing) · [Architecture](docs/architecture.md)

PharmaConnect publishes reviewed retail and hospital pharmacy information. Customer pages support Hindi and English, search, filters, phone contact, directions and QR signage. The personal deployment uses Supabase authentication and PostgreSQL. There are no online orders, patient records, prescription processing or live charges.

## Pharmacy WhatsApp enquiries

On every plan, open **WhatsApp & QR** as the pharmacy owner. Enter a business number including the country code (India +91), enable enquiries, and check **Test WhatsApp link**. **Save draft → Review website → Publish website** makes the chosen contact public. The phone for calls is independent. To stop new enquiries from the site, disable WhatsApp and publish the website again. Stock-only publication preserves the last approved contact.

Each active website has a website QR. Its WhatsApp QR appears only when the published contact is enabled and valid. Owners can preview, download a high-resolution PNG poster or raw SVG, and print a full-size sign or sticker. Check scans before printing and replace old WhatsApp signage after any contact change. A direct WhatsApp QR already in circulation cannot be revoked by this site. Local browser previews cannot be shared as live websites.

Customers review a Hindi or English availability enquiry and send it in WhatsApp themselves. The site does not read messages, verify WhatsApp registration or send messages automatically.

## Personal testing

1. Create a username and a password of at least 12 characters. Save the one-time recovery code privately. You need it and your username to reset your password. Each reset issues a fresh code and revokes earlier sessions. If both the password and code are lost, there is no email fallback. For a previous email-based workspace, choose **Sign in with an existing email account** and open the newest link in the same browser.
2. Register a retail or hospital pharmacy. New accounts start empty. Use fictional information for personal testing. Keep real licence files and personal details out of test records.
3. Under **My website**, preview the designs, pick one and save the draft. Appearance changes need owner publication.
4. **Plans & billing** lets the owner request Professional or, for a hospital pharmacy, Hospital. Use **Developer console → Plan requests** to approve 30 days or decline with an explanation. The authorized operator must sign in separately through **Developer login**. A customer sign-in never grants platform privileges. Renewal extends the current period. You can cancel a pending request or request a downgrade. The authorized tester’s optional Razorpay test checkout simulates one payment at a time. There is no automatic billing.
5. Complete the store, licence, pharmacist and inventory checks. Confirm **Publish website** only when ready to make the listed details and approved stock public. Anyone with the link can read a published page. Stock-only updates preserve the approved design.
6. **QR & signage** links to the published address. A plan change keeps that URL working. Use **Settings** to sign out.

| Pharmacy type | Basic | Professional adds |
| --- | --- | --- |
| Retail | Neighbourhood, Quick Find, Corner, Index | Grove, Orbit, Marigold, Shelf, Almanac, Lantern |
| Hospital | Reception, Register, Lobby, Ledger | Atrium, Pulse, Concourse, Rounds, Beacon, Terrace |

All templates can be previewed. The server enforces category and subscription on creation, profile changes, publication and public reads. On expiry or a switch to Basic, premium pages use the default Basic layout for their category. The public projection omits the plan, owner, unapproved details, internal quantities, batches and documents.

## Publishing and sharing

Open [My website](https://pharmaconnect-bkm.vercel.app/?section=website) after sign-in. Select any incomplete section to correct its fields and save the changes. Check the business address, owner, city, hours, contact number, current licence, pharmacist registration and stock. If the store requires a pharmacist photo, use an authorized JPEG or PNG up to 10 MB. The browser resizes the image before saving. Hospital inventory rows show missing disclosure fields when that check is enabled. These are internal checks.

Save your chosen address before the first publication. Use **Publish website**, check the public details and link, confirm the review, then select **Publish snapshot**. The first publication locks the address. The live page and QR can be shared with anyone. Draft and paused pages cannot be visited. **Publish stock** keeps the previously published profile unless the owner explicitly chooses to review the full website. Staff cannot publish a new profile.

## Developer and owner responsibilities

- The authorized operator can open **Developer console** before registering a store. Search the directory by name or slug, review plan requests, check upcoming licence dates, respond to support tickets and suspend sites. The recent activity panel lists the latest 30 management events. A website paused by its owner stays under the owner's control.
- Owners manage inventory, staff, public information, QR signage, support requests and publication. A separate operator cannot view an owner's private documents or edit their inventory. Internal review status does not certify a licence.
- [Pricing](https://pharmaconnect-bkm.vercel.app/pricing) shows proposed prices of ₹199 for Basic, ₹399 for Professional and ₹799 for Hospital per pharmacy every 30 days. Personal testing costs ₹0. Manual payment records and live charges are disabled in personal mode.
- Professional adds a bilingual notice and up to four services or counters with separate locations and hours in **My website**. Enter public information only, save the draft and republish. These features also work on Basic layouts while Professional is active.
- Hospital includes Professional and all 10 hospital designs. Under **My website**, add up to 12 desks. Visitors can search by desk name or floor. **Medicine inventory → Hospital price review** lists batches missing brand, generic name, manufacturer, PTR or PTC and exports the review to CSV. The existing hospital price disclosures remain available on every plan.
- A change of tier starts immediately on approval. A renewal adds 30 days to the current term. Moving to Professional hides counter search and displays the first four counters. Basic hides counters and announcements. Recheck the draft before saving or publishing after a plan change.
- Under **Medicine inventory**, Professional and Hospital owners can run a reorder and expiry report and download CSV. Set a threshold for the sum of unexpired comparable batches. The batch watch covers expired stock plus the current month and the next two months in India. Missing expiry dates do not trigger an expiry warning.

## Razorpay checkout for personal testing

1. Generate a **Test Mode** key pair in the [Razorpay Dashboard](https://dashboard.razorpay.com/). Set `RAZORPAY_KEY_ID` (starts with `rzp_test_`) and `RAZORPAY_KEY_SECRET` in the server environment. On Vercel, use the Production environment for the personal deployment and mark secrets Sensitive. Never share secrets in chat, source control or browser configuration. Keep `PERSONAL_TEST_ONLY=true` and `DEMO_ONLY=false`. Live keys disable this checkout.
2. For automatic recovery after a tab closes, optionally set a separate `RAZORPAY_WEBHOOK_SECRET` and use the same webhook secret for a Test Mode `payment.captured` webhook at `https://pharmaconnect-bkm.vercel.app/api/payments/webhook`. For another host, replace the hostname with its HTTPS domain.
3. Redeploy after environment changes. Open **Developer console → Razorpay → Verify test keys** to check authentication without creating any orders. If authentication fails, replace both values with the matching Test Mode pair and redeploy. Use **Plans & billing → Razorpay test checkout** on an active pharmacy with no open plan request. Follow the [Razorpay test instructions](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) and use only test details. The app waits for capture. A verified payment updates the selected pharmacy's plan and records a downloadable test receipt. Basic is the default tier without an expiry. Each Professional or Hospital activation runs for 30 days. A renewal extends the current term.
4. If checkout closes early, use **Check status** before trying again. You can resume the saved order or close an unpaid order. Closing it in the app does not void the provider order. Do not complete a cancelled checkout in another tab.

## Local development and tests

Use Node 24 and npm. Run `npm ci`, copy `.env.example` to an ignored `.env.local` and run `npm run dev`. The optional local sandbox uses browser storage for synthetic records when `DEMO_ONLY=true`. The personal deployment disables the sandbox, sample routes and example-store initialization.

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` for an installed Chromium. Browser tests start an isolated sandbox on port 3199. API tests use SQLite fixtures, embedded PostgreSQL and simulated authentication. Do not point tests at real accounts.

## Configure a new personal deployment

- Use an isolated Supabase database. Provision a restricted LOGIN role named `pc_workspace_srv` with a unique server-side password and no role inheritance, RLS bypass, database creation or administrator privileges. Run all SQL files in `production/supabase/migrations/` once in filename order, each within a transaction, as the schema owner. The third file grants the role access only when it already exists. Existing installations should apply only outstanding migrations. Leave `pharma` outside exposed API schemas.
- Configure the exact trusted `APP_ORIGIN` with HTTPS and allow only the matching `/auth/confirmed` callback in Supabase Auth. Keep email confirmation on. Use a verified project team email for the default sender. Store it privately as `PERSONAL_TEST_EMAIL` with `PERSONAL_TEST_ONLY=true`. Only this existing verified user can request access to the developer console. Optionally set ADMIN_USER_ID to also require a matching Supabase user ID. PERSONAL_TEST_ONLY keeps paid billing off and restricts email access. The separate username signup is open on a configured deployment. Staff can be invited by registered @username. Keep the site limited to free testing with fictional details.
- Configure `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL` (restricted transaction pooler login) and `DATABASE_CA` (provider's trusted PEM certificate). Store credentials only in the host's server-side production environment. Set `DEMO_ONLY=false`. The document adapter forwards the signed-in user's token to the private bucket and uses owner-specific policies. It requires no service-role key.
- Deploy using the Next.js preset. Check `/api/health` for the personal installation's database privileges, storage policies and email provider configuration. Test email delivery, authenticated operations, signed document URLs and restoration separately.
- Keep reminders disabled. The personal role has no broad access to Auth or reminder tables. Before a commercial release, review hosting rights, SMTP and rate limits, account provisioning, domain and data location requirements, payment processing, recovery and regulatory obligations. Review the operator allowlist before leaving personal mode.
The former public demo address redirects to the workspace. Its old sample URL opens the template collection. Browser-local demo data is never migrated to a personal account.
