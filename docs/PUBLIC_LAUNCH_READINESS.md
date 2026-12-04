# Funded Destruction — guarded public launch plan

Status: **NOT READY TO CUT OVER** (verified 2026-12-04). Preserve current public site until editorial, security and technical approvals are complete.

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
- [x] Inspected the Funded Destruction Cloudflare account on 2026-12-04: **no active DNS zone for `fundeddestruction.com`**, no Worker custom domain, and no Worker routes. Existing apex domain still serves the older Netlify site (confirmed by public fetch).\n- [ ] Obtain current registrar and authoritative DNS inventory (A/AAAA/CNAME, MX, TXT/SPF/DKIM/DMARC, verification, CAA, and any other subdomains) before creating a Cloudflare zone and changing nameservers. Domain transfer/cutover is NOT authorized by this checklist.
- [x] Remove proposed/unverified email calls to action; add draft editorial standards and privacy disclosure pages.
- [ ] Verify a real, monitored contact mailbox and approve the draft editorial/corrections and privacy policies before publication.
- [ ] Conduct legal/source review of case files, attributions, evidentiary claims, case descriptions, accusations, and updated sources.
- [ ] Complete navigational review on mobile and desktop, accessibility checks, and clear links to legal/privacy/corrections pages.

## Phase 2 — Protected staging validation (no public cutover)

- [x] Create a separate staging-only Worker configuration (`wrangler.staging.jsonc`) and a manually triggered deployment workflow (`.github/workflows/deploy-staging.yml`), preserving `PUBLIC_SITE_LOCKDOWN` on the current Worker.
- [ ] Connect Cloudflare in the browser or provide configured GitHub Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` so the isolated staging Worker can actually be deployed. The browser connection required sign-in as of 2026-11-30.
- [x] Confirmed D1 `FD_DB` binding, schema, and source-approved research totals in isolated staging Worker (`https://funded-destruction.fundeddestruction-com.workers.dev/`). `/api/health`, `/api/research/overview`, `/api/companies`, and Amazon, Walmart and Coca-Cola profile lookups passed on 2026-12-03.
- [x] Imported `research/corporate-relationships-2025-2026.sql` through authenticated Cloudflare D1 console, not via a public HTTP seed endpoint; verified staging API on 2026-12-03: 6 companies, 10 approved financial records, 3 EPA enforcement records, 5 approved relationships (Amazon 2, Coca-Cola 1, Walmart 2).
- [ ] Regression-test read-only research queries and authentication for `/editor/` and editorial API.
- [x] Keep `INTAKE_ENABLED=false`; change buttons and status messages to say reporting is closed and remove the broken newsletter form from the staged homepage.
- [ ] Build and verify an actual email signup workflow and consent/retention policy before enabling newsletter registration.
- [x] Added `scripts/prepare_public_release.py` to generate a **separate approval-gated release copy** with `sitemap.xml`, `robots.txt`, canonical metadata and public index directives for eight approved-route candidates. Current staging keeps its `noindex` and `Disallow: /` rules.\n- [ ] Execute and test the release preparation script only after final editorial approval and domain/routing readiness. Confirm all eight page candidates are cleared for publication; remove any unsupported candidates.
- [x] Fixed Follow the Money navigation/footer: local home route and editorial/privacy links; status correctly says public submissions are closed.\n- [ ] Production-only release metadata/indexing is prepared but NOT activated. Confirm canonical/robots/sitemap responses on the final custom domain after approved cutover.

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
\n## 2026-12-04 public-domain and SEO preflight\n\n- Cloudflare account ID `9d2ee47cf2c23662442e5f14f6f2cc0f` hosts the research Workers and D1 but **does not host the `fundeddestruction.com` DNS zone**. Creating the zone alone does not reroute the public website; altering the registrar's nameservers or its existing DNS records can affect the website and email. Do not proceed until the complete authoritative DNS inventory has been reviewed and preserved.\n- `funded-destruction.fundeddestruction-com.workers.dev` is the working research staging app. No custom domain is configured.\n- `fundeddestruction.com` continues serving the original AEMS/Netlify project; preserving its historic ecocide content is an explicit requirement of the replacement content review.\n- The approval-gated SEO release generator modifies only `dist/public-release`; it must not be run as part of the staging build and must not be used until the public site's source material and disclosures pass editorial review.\n- Source links in the main case directory were spot-checked (VA, UNCC, UNEP, NASA, IAEA, NOAA, Stop Ecocide and conservation sources). Link accessibility is not a substitute for claim-level editorial verification.\n