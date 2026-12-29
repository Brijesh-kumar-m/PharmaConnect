# Contributing to PharmaConnect

- Keep Next.js routes thin. Implement writes and role checks in `lib/service.ts`, public field selection in `lib/pharma.ts` and database translation in `production/sql.ts`.
- Preserve the browser-only demo. Keep secrets, real documents, user records and database exports out of test fixtures and source control. Use synthetic data.
- Verify identity server-side and check the requested pharmacy and membership on each private operation. Preserve optimistic revisions and atomic history. Only an owner may publish new profile information. Stock publication requires explicit confirmation.
- Use versioned SQL migrations, tenant policies and security-invoker views. Test owner, staff, unrelated users and anonymous access. Keep licence files private.
- Run type checking, unit and database tests, the production build and Playwright checks as described in README.md. Check phone and desktop layouts, English and Hindi, and public field filtering.
- Document policy sources, status and effective dates. Keep proposed settings clearly distinct from confirmed obligations. Exclude patient records, ordering and prescription processing.
