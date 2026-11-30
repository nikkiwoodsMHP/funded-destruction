# Funded Destruction — guarded public launch plan

Status: **NOT READY TO CUT OVER** (launch preparation updated 2026-11-30). Preserve current public site until editorial, security and technical approvals are complete.

## What is actually deployed

- `fundeddestruction.com` redirects to the original site at `https://fundeddestruction.netlify.app/`.
- The Cloudflare Worker project `holy-resonance-a508` has `PUBLIC_SITE_LOCKDOWN: "true"` in `wrangler.jsonc`. Homepage requests redirect to Netlify; public API requests and research routes are intentionally denied.
- `INTAKE_ENABLED: "false"`. Public intake cannot be enabled until anti-spam, confidential submissions handling, moderation, privacy and consent are verified.
- The preview assets contain `noindex,nofollow`; `public/robots.txt` contains `Disallow: /`. These are correct **while preview remains private**.
- Main HTML includes a **proposed, unverified** `hello@fundeddestruction.com` contact address and links to a not-yet-open submission portal.
- `research/corporate-relationships-2025-2026.sql` contains four proposed source-linked corporate relationships; do not assert import or publication unless D1 is queried successfully.

## Phase 1 — Preserve legacy site, prepare the replacement

- [ ] Confirm who approves changing the main domain and which legacy AEMS/ecocide material must remain prominent. Keep ecocide advocacy distinct from case findings and financial research.
- [ ] Capture all existing main-domain pages and outbound links; produce redirects or retained pages before cutover.
- [ ] Verify DNS, Cloudflare zone status, Worker routes/custom domains, and whether the apex domain is currently proxied/redirected. Do not change DNS until launch readiness tests pass.
- [x] Remove proposed/unverified email calls to action; add draft editorial standards and privacy disclosure pages.
- [ ] Verify a real, monitored contact mailbox and approve the draft editorial/corrections and privacy policies before publication.
- [ ] Conduct legal/source review of case files, attributions, evidentiary claims, case descriptions, accusations, and updated sources.
- [ ] Complete navigational review on mobile and desktop, accessibility checks, and clear links to legal/privacy/corrections pages.

## Phase 2 — Protected staging validation (no public cutover)

- [x] Create a separate staging-only Worker configuration (`wrangler.staging.jsonc`) and a manually triggered deployment workflow (`.github/workflows/deploy-staging.yml`), preserving `PUBLIC_SITE_LOCKDOWN` on the current Worker.
- [ ] Connect Cloudflare in the browser or provide configured GitHub Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` so the isolated staging Worker can actually be deployed. The browser connection required sign-in as of 2026-11-30.
- [ ] Confirm D1 `FD_DB` binding, schema and approved source-linked research totals in staging. Run `/api/health`, `/api/research/overview`, `/api/companies`, and sample profile lookups on staging only.
- [ ] Reconcile/import `research/corporate-relationships-2025-2026.sql` through authenticated Wrangler D1 access, not through a public HTTP seed endpoint. Query counts afterward.
- [ ] Regression-test read-only research queries and authentication for `/editor/` and editorial API.
- [x] Keep `INTAKE_ENABLED=false`; change buttons and status messages to say reporting is closed and remove the broken newsletter form from the staged homepage.
- [ ] Build and verify an actual email signup workflow and consent/retention policy before enabling newsletter registration.
- [ ] Build and test a sitemap with only approved public URLs; do not add staging/secret URLs.
- [ ] In the staged-to-public copy only, update page metadata and robots rules for indexing after the cutover is approved.

## Phase 3 — Publication decision and rollback

- [ ] Obtain explicit approval for final public site, its primary domain, and editorial scope.
- [ ] Snapshot production configuration and ensure a tested rollback to existing Netlify pages.
- [ ] Cut over DNS/routing only after staging passes all tests. Enable public *read-only* research routes deliberately; keep editor Access-guarded and intake disabled.
- [ ] Test HTTPS, canonical URLs, main navigation, robots.txt, sitemap.xml, metadata, redirects, 404, forms, and research profiles against the actual public domain.
- [ ] Submit the sitemap to Google Search Console; monitor crawl, 404, source links and errors.
- [ ] Publish YouTube descriptions with live, verified investigation URLs only.

## CI requirements

`npm run check`, `npm test`, and `python3 scripts/check_database.py` must pass on the launch commit. Tests explicitly assert lockdown behavior, protected editors, approved-only data, and disabled submission intake.

Do not treat a passing GitHub workflow as proof that Cloudflare deployed the new commit. Verify the live hostname separately.
