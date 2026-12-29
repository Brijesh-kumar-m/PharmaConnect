# PharmaConnect architecture and pilot checklist

The public deployment is a demonstration. It serves a generated retail example with 12 items, a hospital draft and a dashboard backed by browser storage. Changes cannot update the public sample. No patient, prescription, order or payment data is required. The display prices and review rules are illustrative.

## The 15 MVP tasks

| # | Task | Implementation and evidence | Remaining work for real stores |
| --- | --- | --- | --- |
| 1 | Next.js project | App Router, TypeScript, local fonts, responsive CSS and production build | Monitor real traffic and errors |
| 2 | Supabase schema | Two migrations exercised on embedded PostgreSQL, including tenant keys, indexes, private schema and reporting views | Apply to a dedicated project and verify Storage, backup and restore |
| 3 | Authentication and row policies | Server-validated Supabase user, verified email, HTTP-only cookie, simulated authenticated and anonymous role tests | Confirm live sign-up, sign-out, confirmation links and session expiry |
| 4 | Registration and onboarding | Email sign-up and retail or hospital profile flow in the configured app. Demo can add fictional stores | Run onboarding with a consenting pilot owner |
| 5 | Licence and pharmacist | Expiry and photo checks, private bucket adapter, owner-only 60-second download links. Tests use a fake file store | Verify live object policies, links, retention and deletion |
| 6 | Inventory | Draft CRUD, filters, batches, expiry, low stock, revisions and 3,000-row tests | Test real export formats using anonymized samples |
| 7 | Excel import | XLSX workbook round trip and CSV browser flow. Mapping, row preview, duplicate and invalid-value checks | Test the target pharmacies' spreadsheets |
| 8 | Public website | English and Hindi, search and stock filter, themes, logo, stable store path and tested hostname parsing | Verify wildcard DNS and TLS if used. The demo uses a path |
| 9 | QR generator | PNG and SVG, QR decoding tests, browser print for A4, PDF or sticker. Demo codes always target the unchanged sample | Scan a printed sign with physical phones |
| 10 | Compliance rules | Internal version, source, status, effective date, photo, hospital pricing and interval. Published snapshots preserve check results | Obtain jurisdiction-specific guidance before making compliance claims |
| 11 | Stock publication and history | Explicit review, immutable snapshots, owner-only website changes and staff stock publication. Opt-in email job tested with a fake sender | Verify scheduler and mail delivery in a separate pilot |
| 12 | Platform administration | Review status, suspension, manual plan decisions, payment records, support tickets and audit trail | Provision and verify a real operator. Private documents remain owner-only |
| 13 | Tenant separation | API and SQL tests for unrelated users, private archives, role changes, stale revisions and public field filtering | Repeat with real Auth roles on isolated infrastructure |
| 14 | Functional and mobile testing | Production-build Playwright tests on phone and desktop Chromium. Manual layout review at 320, 375 and 1366 pixels | Physical devices, Safari, accessibility and field testing |
| 15 | Deployment and pilot | Public Vercel demo only. No live pharmacy database attached | Dedicated Supabase capacity, operator checks, approved data and pilot onboarding |

## Request and data flow

The application is a modular monolith. The App Router serves the marketing site, dashboard, public store pages and JSON endpoints. Zod validates inputs. The spreadsheet adapters use read-excel-file and write-excel-file. CSS and Lucide provide the interface. Dashboard navigation and key labels are bilingual. Some management forms remain in English.

- The dashboard uses `/api/workspace` for aggregate operations. Resource endpoints use the same service. Store membership is resolved from the verified account on each request. Server-side database access uses a privileged connection, so application authorization remains essential alongside row-level security.
- Owner, viewer, staff and publisher roles are store-specific. Staff can update stock. Publishers can additionally publish reviewed stock using the last approved profile. Only the owner publishes profile changes and the initial website. A platform administrator moderates websites and rules without general inventory editing rights.
- A revision check and transaction protect each write. The live version belongs to the same pharmacy through a composite foreign key. Immutable stock versions reference the reviewer. The published web page never reads draft quantities. Hospital disclosure requires a published price policy that still allows it.
- Normalized tenant tables hold inventories, memberships, versions, documents and audit entries. Profile, rule and manual plan data use tenant-scoped JSON with security-invoker reporting views. The shared reference catalogue is empty until curated separately. There is no automatic sharing of private stock.
- The private Auth cookie expires with the access token. Sign in again after expiry. Local sign-out clears that browser's cookie. Email grants take effect for verified members without automatically sending invitations.
- The scheduled handler is off by default. It checks India calendar dates, skips templates and suspended stores, leases delivery records and uses provider idempotency keys. The job cannot publish a snapshot. Configure only after checking consent, quotas and operations.

## HTTP contracts

Authenticated mutations require same-origin JSON. Supply `store` and the current numeric `rev` for existing-store mutations. A stale revision returns 409. Reads can specify a `store` query parameter. The workspace has a 50-writes-per-minute account limit, 2 MB JSON body limit and 3,000 inventory rows per store. Spreadsheet uploads are parsed in the browser with a 1 MB limit.

| Method | Route | Data |
| --- | --- | --- |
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
| GET | `/api/cron/reminders` | Disabled by default. An enabled job requires the operator's bearer secret |

## Separate work

Custom-domain activation, automatic subscriptions, checkout, Razorpay webhooks, WhatsApp, barcode scanning, ERP, AI and native apps remain outside this pilot. Receipts represent manual entries and are not tax invoices. The demonstration does not establish regulatory approval, performance at scale or readiness to process real pharmacy records.
