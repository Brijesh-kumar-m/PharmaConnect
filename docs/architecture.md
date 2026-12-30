# PharmaConnect architecture and pilot checklist

The personal deployment uses Supabase in London, a restricted database role, public customer registration and a separate verified operator login. A visitor may preview illustrative designs without an account. Only published store data is public. The separate browser sandbox is disabled on the personal deployment.

## Design and plan lifecycle

Retail and hospital pharmacies each have four Basic and six additional Professional designs. The layout key lives in the profile JSON and immutable snapshots. A missing, expired or incompatible key resolves to the appropriate Basic layout. The owner can preview premium designs before approval. Manual requests require a fresh revision and administrator approval. The server can also activate a plan after confirming a test payment. Professional and Hospital each run for 30 days from approval. Renewals extend an active term. A plan switch starts a new term. A downgrade leaves the published link intact. Rendering always checks the active plan. Subscription details are excluded from public data.

Customers sign up at `/signup` and sign in at `/login`. Passwords use salted scrypt. Only digests of random recovery codes and 12-hour session IDs are persisted. Recovery rotates the code and invalidates all prior sessions. Keep the code in a password manager. The API limits requests by IP and username over ten-minute windows. The stored customer ID is an independent UUID with a customer prefix. A registered @username is a staff identifier separate from verified email identities. Customer document uploads use owner-only reads of the private PostgreSQL document table. Use fictional details and files during testing.

The existing email workspace uses `/login?action=email`. The operator signs in separately at `/admin/login`. The two sessions have independent cookies and sign-out controls. Only a verified operator callback registers the server-side session needed by the developer console. Email access is checked before sending an email, during the PKCE callback and on every authenticated request. The short-lived verifier and access token are in HTTP-only cookies. The test administrator is the single verified email configured privately on the server. Email accounts use Supabase Storage with owner JWTs and policies that verify both the account and store path. The database connection verifies the provider certificate and uses a dedicated role with no RLS bypass. Anonymous browsers cannot read draft data.

## Console and subscription boundaries

The server checks the authenticated administrator on the /admin page, on both platform reads and for every management write. The directory returns store metadata and support tickets. It excludes owner records, inventory, documents and receipt details. The history query selects only the last 30 management actions, timestamps and store slugs. Approval, rejection, review, suspension and support actions use the same revision and transaction guards as owner updates. Personal mode blocks manual payment records and accepts verified test receipts only. The operator cannot undo an owner pause. Owners cannot undo a platform suspension.

The /pricing page and workspace comparison share proposed rates. A Professional owner can publish two notice translations and up to four service locations. These optional fields live inside existing JSON profile and snapshot records. Older stores need no migration. Public reads recheck entitlement and project only the notice and counter display fields. Stock-only publication uses the last approved profile. Stock reports require active Professional or Hospital access and ownership of the requested store. The threshold defaults to 10 and can range from 1 to 10,000 units. Comparable batches share a name, strength, form, brand, generic name and manufacturer.

### Personal Razorpay flow

The signed-in tester must own the pharmacy. The server checks plan eligibility, computes INR in paise and saves the provider order ID with the selected plan. A callback signature uses the stored order ID. An optional webhook authenticates the unmodified request body with a separate secret. All settlement paths fetch provider data and require a captured payment with matching order, amount and currency and no recorded refund. The order is located through an immutable audit entry. Receipt creation, plan activation and a unique payment audit entry commit together with a revision check. Duplicate deliveries cannot extend a term twice. This uses the existing schema.

Only the test key prefix is accepted. A closed tab can recover by polling the saved order. The app can discard an unpaid order locally after checking its status. Reconciliation for late captures on discarded orders, refunds after activation and disputes is required before commercial use.

### Hospital tier

The server checks the pharmacy type when requesting or approving Hospital. A hospital pharmacy can use any plan. The Hospital tier adds a directory of up to 12 counters on all 10 hospital layouts. Name and location search runs in the visitor’s browser. On a move to Professional, server reads limit the public directory and editable draft to the first four counters. Basic hides the directory. Unrelated changes preserve the stored draft. Saving a replacement profile or publishing stock uses the fields allowed for that tier.

The hospital owner can request `GET /api/price-review/{store}` on the Hospital plan. The endpoint returns only batch identifiers, medicine labels and a list of absent disclosure fields. The same field checks apply to the existing hospital publication checklist when enabled. The report checks completeness only. Public price fields continue to depend on hospital type and the applicable checklist setting. No new database objects or payment processing are required.

## The 15 MVP tasks

| # | Task | Implementation and evidence | Remaining work for real stores |
| --- | --- | --- | --- |
| 1 | Next.js project | App Router, TypeScript, local fonts, responsive CSS and production build | Monitor real traffic and errors |
| 2 | Supabase schema | Three migrations exercised on embedded PostgreSQL, including tenant keys, indexes, private schema and reporting views | Rehearse backup and restore, and test real Storage operations |
| 3 | Authentication and row policies | Server-validated Supabase user, verified email, HTTP-only cookie, simulated authenticated and anonymous role tests | Confirm live sign-up, sign-out, confirmation links and session expiry |
| 4 | Registration and onboarding | Username registration and legacy email links. Retail and hospital onboarding begin with an empty workspace | Run onboarding with a consenting pilot owner |
| 5 | Licence and pharmacist | Expiry and photo checks, private bucket adapter, owner-only 60-second download links. Tests use a fake file store | Verify live object policies, links, retention and deletion |
| 6 | Inventory | Draft CRUD, filters, batches, expiry, low stock, revisions and 3,000-row tests | Test real export formats using anonymized samples |
| 7 | Excel import | XLSX workbook round trip and CSV browser flow. Mapping, row preview, duplicate and invalid-value checks | Test the target pharmacies' spreadsheets |
| 8 | Public website | English and Hindi, search and stock filter, 20 layouts, logo, stable store path and tested hostname parsing | Verify wildcard DNS and TLS if used. The demo uses a path |
| 9 | QR generator | PNG and SVG, QR decoding tests, browser print for A4, PDF or sticker. Demo codes always target the unchanged sample | Scan a printed sign with physical phones |
| 10 | Compliance rules | Internal version, source, status, effective date, photo, hospital pricing and interval. Published snapshots preserve check results | Obtain jurisdiction-specific guidance before making compliance claims |
| 11 | Stock publication and history | Explicit review, immutable snapshots, owner-only website changes and staff stock publication. Opt-in email job tested with a fake sender | Verify scheduler and mail delivery in a separate pilot |
| 12 | Platform administration | Separate developer console, review queues, suspension, approval or decline, ticket replies and recent activity | Verify a dedicated operator account before onboarding outside owners. Private documents remain owner-only |
| 13 | Tenant separation | API and SQL tests for unrelated users, private archives, role changes, stale revisions and public field filtering | Repeat with real Auth roles on isolated infrastructure |
| 14 | Functional and mobile testing | Production-build Playwright tests on phone and desktop Chromium. Manual layout review at 320, 375 and 1366 pixels | Physical devices, Safari, accessibility and field testing |
| 15 | Deployment and pilot | Personal Vercel deployment with a Supabase database. Paid launch disabled | Email delivery, consent, production hosting and commercial onboarding |

## Request and data flow

The application is a modular monolith. The App Router serves the marketing site, dashboard, public store pages and JSON endpoints. Zod validates inputs. The spreadsheet adapters use read-excel-file and write-excel-file. CSS and Lucide provide the interface. Dashboard navigation and key labels are bilingual. Some management forms remain in English.

- The dashboard uses `/api/workspace` for aggregate operations. Resource endpoints use the same service. Store membership is resolved from the verified account on each request. Server-side database access uses a scoped service connection, so application authorization remains essential alongside row-level security.
- Owner, viewer, staff and publisher roles are store-specific. Staff can update stock. Publishers can additionally publish reviewed stock using the last approved profile. Only the owner publishes profile changes and the initial website. A platform administrator moderates websites and rules without general inventory editing rights.
- A revision check and transaction protect each write. The live version belongs to the same pharmacy through a composite foreign key. Immutable stock versions reference the reviewer. The published web page never reads draft quantities. Hospital disclosure requires a published price policy that still allows it.
- Normalized tenant tables hold inventories, memberships, versions, documents and audit entries. Profile, rule and manual plan data use tenant-scoped JSON with security-invoker reporting views. The shared reference catalogue is empty until curated separately. There is no automatic sharing of private stock.
- The email Auth cookie expires with the access token. Sign in again after expiry. Customer and operator sign-out revoke their respective database sessions. Email grants take effect for verified members without automatically sending invitations.
- The scheduled handler is off by default. It checks India calendar dates, skips templates and suspended stores, leases delivery records and uses provider idempotency keys. The job cannot publish a snapshot. Configure only after checking consent, quotas and operations.

## HTTP contracts

Authenticated mutations require same-origin JSON. Supply `store` and the current numeric `rev` for existing-store mutations. A stale revision returns 409. Reads can specify a `store` query parameter. The workspace has a 50-writes-per-minute account limit, 2 MB JSON body limit and 3,000 inventory rows per store. Spreadsheet uploads are parsed in the browser with a 1 MB limit.

| Method | Route | Data |
| --- | --- | --- |
| POST | `/api/customer` | Same-origin JSON with register, login or reset action, username, password and recovery code on reset |
| POST | `/api/auth` | Form-encoded verified email login or portal-specific sign-out |
| GET | `/api/platform`, `/api/platform/history` | Operator session required |
| POST | `/api/platform/action` | Operator-only changes with store ID and expected revision |
| POST | `/api/pharmacies` | Full profile |
| GET, PATCH | `/api/pharmacies/current` | Store identity and revision or partial profile |
| GET, POST | `/api/inventory` | Search with q, offset and limit or submit an item |
| PATCH, DELETE | `/api/inventory/:id` | Partial item or removal |
| POST | `/api/inventory/import` | Validated items array with optional replace flag |
| POST | `/api/stock/publish` | Explicit confirmed flag, uses approved profile |
| POST | `/api/website/publish` | Owner confirmation for profile and stock |
| GET | `/api/compliance` | Rules, checklist and alerts |
| GET | `/api/qr` | Published address and SVG |
| GET | `/api/public/:slug/stock` | Anonymous public projection. Demo allows sample-pharmacy only |
| POST | `/api/payments/connection` | Developer login required. Checks API authentication using a read-only request with a unique receipt filter |
| POST | `/api/payments/order` | Owner and tester, store, revision and plan |
| POST | `/api/payments/verify` | Store, order ID, payment ID and checkout signature |
| POST | `/api/payments/status`, `/api/payments/cancel` | Store and order ID. Cancel closes only an unpaid test order |
| POST | `/api/payments/webhook` | Signed raw provider JSON for payment.captured or order.paid. No browser session required |
| GET | `/api/cron/reminders` | Disabled by default. An enabled job requires the operator's bearer secret |

## Pharmacy contact

The optional `profile.whatsapp` with opt-in `profile.whatsappEnabled` belongs to an individual pharmacy. The existing profile and snapshot JSON support it without a migration. Only the owner can change or publish it. Public projection returns enabled, validated international numbers in E.164 format (+91 default) and omits missing, invalid and disabled contacts. Unpublished WhatsApp settings are withheld from other members and the QR management API checks ownership. Website and WhatsApp codes use the live snapshot. Printable PNG posters are drawn locally. Store pages use `wa.me` links with a localised availability question and, for an item, its public name, strength, form and brand. The chat is external. The voice phone number and platform sales contact are never used as fallbacks.

## Separate work

Custom-domain activation, automatic subscriptions, live checkout, WhatsApp automation, barcode scanning, ERP, AI and native apps remain outside this pilot. Test receipts record simulations only. No tax invoices are issued. The personal workspace has no regulatory certification. Validate performance and privacy before processing real pharmacy records.
