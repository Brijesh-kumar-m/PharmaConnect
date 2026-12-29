# PharmaConnect

[Personal workspace](https://pharmaconnect-bkm.vercel.app) · [Template collection](https://pharmaconnect-bkm.vercel.app/templates) · [Sign in](https://pharmaconnect-bkm.vercel.app/login) · [Architecture](docs/architecture.md)

PharmaConnect publishes reviewed retail and hospital pharmacy information. Customer pages support Hindi and English, search, filters, phone contact, directions and QR signage. The personal deployment uses Supabase authentication and PostgreSQL. There are no online orders, patient records, prescription processing or live charges.

## Personal testing

1. Request a sign-in link with the authorized email. Open the newest email link on the same device and browser. An expired session requires a new link.
2. Register a retail or hospital pharmacy. New accounts start empty. Use fictional information for personal testing. Keep real licence files and personal details out of test records.
3. Under **My website**, preview the designs, pick one and save the draft. Appearance changes need owner publication.
4. **Plans & billing** lets the owner request Professional. In personal mode the single verified tester can also approve the request for 30 days. Renewal extends the current period. You can cancel a pending request or request a downgrade. There is no checkout or automatic billing.
5. Complete the store, licence, pharmacist and inventory checks. Confirm **Publish website** only when ready to make the listed details and approved stock public. Anyone with the link can read a published page. Stock-only updates preserve the approved design.
6. **QR & signage** links to the published address. A plan change keeps that URL working. Use **Settings** to sign out.

| Pharmacy type | Basic | Professional adds |
| --- | --- | --- |
| Retail | Neighbourhood, Quick Find | Grove, Orbit |
| Hospital | Reception, Register | Atrium, Pulse |

All templates can be previewed. The server enforces category and subscription on creation, profile changes, publication and public reads. On expiry or downgrade, premium pages use the default Basic layout for their category. The public projection omits the plan, owner, unapproved details, internal quantities, batches and documents.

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

- Use an isolated Supabase database. Provision a restricted LOGIN role named `pc_workspace_srv` with a unique server-side password and no role inheritance, RLS bypass, database creation or administrator privileges. Run the three SQL files in `production/supabase/migrations/` once in filename order, each within a transaction, as the schema owner. The third file grants the role access only when it already exists. Existing installations should apply only outstanding migrations. Leave `pharma` outside exposed API schemas.
- Configure the exact trusted `APP_ORIGIN` with HTTPS and allow only the matching `/auth/confirmed` callback in Supabase Auth. Keep email confirmation on. Use a verified project team email for the default sender. Store it privately as `PERSONAL_TEST_EMAIL` with `PERSONAL_TEST_ONLY=true`. Only this verified user has application access and test administrator rights in this mode.
- Configure `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL` (restricted transaction pooler login) and `DATABASE_CA` (provider's trusted PEM certificate). Store credentials only in the host's server-side production environment. Set `DEMO_ONLY=false`. The document adapter forwards the signed-in user's token to the private bucket and uses owner-specific policies. It requires no service-role key.
- Deploy using the Next.js preset. Check `/api/health` for the personal installation's database privileges, storage policies and email provider configuration. Test email delivery, authenticated operations, signed document URLs and restoration separately.
- Keep reminders disabled. The personal role has no broad access to Auth or reminder tables. Before a commercial release, review hosting rights, SMTP and rate limits, account provisioning, domain and data location requirements, payment processing, recovery and regulatory obligations. Provision an independent operator before leaving personal mode.
The former public demo address redirects to the workspace. Its old sample URL opens the template collection. Browser-local demo data is never migrated to a personal account.
