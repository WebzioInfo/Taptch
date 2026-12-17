# Project audit · 17 December 2026

## Release assessment

Hold release until the failing authorization, NFC lifecycle, payment concurrency and profile tests have been triaged. The completed build and dependency checks do not establish that those flows are safe. No production database, real payment, live OAuth or external messaging workflow was exercised.

## What changed

- Each app installs from its own package-lock.json. Run npm run install:apps from the root. Both npm ci dry runs and npm audit checks passed. The root has no dependencies. The backend uses the Zod 3 compatibility API shipped with Zod 4.6.7. Review the Nest CLI glob override on future upgrades.
- Removed the redundant backend Vitest configuration and unused frontend dependencies. Preserved environment files, uploads, documentation and design assets. Docker now packages public assets. Vercel uses the relevant app lockfile.
- Restored the missing team_members migration before the profile backfill. All SQL files ran in order on an empty in-memory PGlite database. Existing deployments still need normal staging migration checks.
- Razorpay verification requires matching stored and gateway order IDs. Strict template uploads reject inline event handlers. Production Swagger requires ENABLE_API_DOCS=true.
- Fixed duplicate profile builder sections and preview visibility filtering. Fabric 7 uses asynchronous loading and preserves saved top-left coordinates and custom layer metadata. Manually verify existing artwork import and print export before rollout.

## UI review

Edge login smoke tests at 375 and 1440 pixels confirmed no horizontal overflow and a working password reveal control. Login errors now preserve keyboard focus indication and associate feedback with invalid fields. Unknown OAuth errors display a fixed message. The review did not cover every page or a screen reader session.

The artwork bundle is about 960 kB minified. Profile loading on lower-end phones is worth measuring before changing bundle boundaries.

## Test evidence

The last full runs had 220 backend passes and 19 failures, and 297 frontend passes and 33 failures. Later focused runs passed 21 payment and integrity tests, 4 admin template tests and 3 preview and Fabric tests. The lists below preserve the full-run results, including failures subsequently fixed. Do not infer a final full-suite count from targeted runs.

Prioritize NFC access after revocation and refund, concurrent payment verification, and personal versus business account permissions. Several mocks lack current query methods. Some UI tests assert old catalogue sizes, prices or button labels. Confirm intended behavior before revising assertions.

## Backend full-run failures

- [account-type-integration.test.ts](../backend/ src/tests/account-type-integration.test.ts) — Test Case 2: Business account (ESSAR ENTERPRISES) resolves as business, creates business profile, and rejects personal profile
- [admin-template-management.test.ts](../backend/ src/tests/admin-template-management.test.ts) — Test E: rejects script injection, inline event handlers, and unsafe CSS expressions **Passed on rerun.**
- [journey-and-entitlements.test.ts](../backend/ src/tests/journey-and-entitlements.test.ts) — Test A & B: New Personal Customer purchases card without profile, then sets up & attaches profile later
- [nfc-resolution-e2e.test.ts](../backend/ src/tests/nfc-resolution-e2e.test.ts) — 1-7: Admin-issued local card resolves locally, keeps consistent status across Admin & Customer, and preserves URL on reassignment
- [nfc-resolution-e2e.test.ts](../backend/ src/tests/nfc-resolution-e2e.test.ts) — 3 & 8: Production URL generation and legacy redirectToken resolution work cleanly
- [nfc-resolution-e2e.test.ts](../backend/ src/tests/nfc-resolution-e2e.test.ts) — 9: Handles revoked, refunded, suspended, lost, and unpublished profile states
- [orders-flow.test.ts](../backend/ src/tests/orders-flow.test.ts) — verifies Razorpay online payment and transitions status to ORDER_CONFIRMED **Passed on rerun.**
- [personal-profile-limit.test.ts](../backend/ src/tests/personal-profile-limit.test.ts) — EntitlementsService returns maxProfiles = 3 for personal accounts and leaves business accounts unchanged
- [phase02-integrity-hardening.test.ts](../backend/ src/tests/phase02-integrity-hardening.test.ts) — returns unavailable from resolvePublicNfcToken for REVOKED, CANCELLED, and REFUNDED purchased cards
- [phase02-integrity-hardening.test.ts](../backend/ src/tests/phase02-integrity-hardening.test.ts) — rejects attachProfileToPurchasedCard and setPurchasedCardDestination on revoked/cancelled/refunded cards
- [phase02-integrity-hardening.test.ts](../backend/ src/tests/phase02-integrity-hardening.test.ts) — cancelOrder revokes pre-fulfillment purchased_cards without deleting records
- [phase02-integrity-hardening.test.ts](../backend/ src/tests/phase02-integrity-hardening.test.ts) — prevents duplicate payment records and status history under simultaneous verifyPayment calls
- [phase1-admin-foundation.test.ts](../backend/ src/tests/phase1-admin-foundation.test.ts) — records audit log inside transaction for recordExpense and assignSubscription
- [phase2-admin-dashboard-users-profiles.test.ts](../backend/ src/tests/phase2-admin-dashboard-users-profiles.test.ts) — gates recentActivity in getDashboardOverview by activity_logs.view permission
- [profiles.service.test.ts](../backend/ src/tests/profiles.service.test.ts) — excludes DELETED and ARCHIVED profiles when counting user profiles against limit
- [profiles.service.test.ts](../backend/ src/tests/profiles.service.test.ts) — replaces a venture logo with a Cloudinary URL, publishes, and returns the Cloudinary URL from findBySlug
- [support-tickets-two-way.test.ts](../backend/ src/tests/support-tickets-two-way.test.ts) — allows any customer without an NFC card or order to create a ticket and complete full two-way conversation
- [templates-stitch-api.integration.test.ts](../backend/ src/tests/templates-stitch-api.integration.test.ts) — supports create, name check, draft edit, publish, transactional rollback, cache invalidation, and soft delete
- [templates.service.test.ts](../backend/ src/tests/templates.service.test.ts) — should expose active templates including 5 personal templates and 3 business-only templates

## Frontend full-run failures

- [account-type-ui.test.tsx](../frontend/ src/tests/account-type-ui.test.tsx) — DashboardPage renders Business Account context for business users and Personal Account for personal users
- [account-type-ui.test.tsx](../frontend/ src/tests/account-type-ui.test.tsx) — BuilderPage renders Business Profile creation form for Business accounts and Personal form for Personal accounts
- [admin-layout.test.tsx](../frontend/ src/tests/admin-layout.test.tsx) — shows pure admin sidebar for support_admin without user-side items or Roles
- [admin-orders-page.test.tsx](../frontend/ src/tests/admin-orders-page.test.tsx) — renders order list and supports fulfillment modal mutation
- [admin-orders-page.test.tsx](../frontend/ src/tests/admin-orders-page.test.tsx) — opens centered Order Details modal with all 6 sections, multi-item cards, and closes on Escape
- [auth-redesign.test.tsx](../frontend/ src/tests/auth-redesign.test.tsx) — Login handles invalid credentials and unverified email routing to /verify-otp
- [company-and-employee-ui.test.tsx](../frontend/ src/tests/company-and-employee-ui.test.tsx) — renders loading skeleton until API responds, then displays company fields
- [coupons-ui.test.tsx](../frontend/ src/tests/coupons-ui.test.tsx) — renders AdminCouponsPage with management header and Create Coupon action
- [customer-journey.test.tsx](../frontend/ src/tests/customer-journey.test.tsx) — renders public NFC Cards catalog with all 6 independent products without authentication
- [dark-premium-template.test.tsx](../frontend/ src/tests/dark-premium-template.test.tsx) — is registered in STANDARD_TEMPLATES as a shared public template for both personal and business accounts
- [landing-page.test.tsx](../frontend/ src/tests/landing-page.test.tsx) — renders unified SiteNavbar (3 links), remaining landing sections in order, and SiteFooter
- [landing-page.test.tsx](../frontend/ src/tests/landing-page.test.tsx) — supports Handshake step switching, Templates filtering, and FAQ accordion
- [new-personal-templates.test.tsx](../frontend/ src/tests/new-personal-templates.test.tsx) — excludes all 3 new templates from business account template list
- [nfc-catalogue-redesign.test.tsx](../frontend/ src/tests/nfc-catalogue-redesign.test.tsx) — renders computed counts, staggered grid, out-of-stock state, and filters/search/empty state
- [nfc-management.test.tsx](../frontend/ src/tests/nfc-management.test.tsx) — CardsPage renders profile-based NFC URLs (https://taptch.com/{username}) and legacy migration notice
- [nfc-product-detail.test.tsx](../frontend/ src/tests/nfc-product-detail.test.tsx) — NfcCardsPage renders catalog items with View Details and Design Your Card links
- [nfc-product-detail.test.tsx](../frontend/ src/tests/nfc-product-detail.test.tsx) — NfcProductDetailPage renders gallery, variants, pricing, specifications, how-it-works, and related products
- [pricing-page-redesign.test.tsx](../frontend/ src/tests/pricing-page-redesign.test.tsx) — renders real plan data, comparison rows, popular Mini panel, and opens mobile carousel on Mini (03 / 04)
- [pricing-page-redesign.test.tsx](../frontend/ src/tests/pricing-page-redesign.test.tsx) — shows shimmering loading lines while session/entitlements load
- [pricing-page-redesign.test.tsx](../frontend/ src/tests/pricing-page-redesign.test.tsx) — shows Current plan (disabled) and Upgrade to <Plan> when logged in
- [pricing-page-redesign.test.tsx](../frontend/ src/tests/pricing-page-redesign.test.tsx) — shows quiet error message with Try again button when entitlements fail to load
- [profile-draft-publish-ui.test.tsx](../frontend/ src/tests/profile-draft-publish-ui.test.tsx) — renders Ready status (not Autosaving...) and separate Save Draft / Publish buttons when idle
- [routing-and-designs.test.ts](../frontend/ src/tests/routing-and-designs.test.ts) — includes the active Phase 1 cinematic and Dark Premium templates in standard catalog
- [shipping-ui.test.tsx](../frontend/ src/tests/shipping-ui.test.tsx) — renders AdminShippingPage with configuration header and Reset to Defaults action
- [six-products-sync.test.tsx](../frontend/ src/tests/six-products-sync.test.tsx) — CheckoutPage displays PVC NFC Card — Black (Black) with its exact image and price, without card material/color selectors
- [six-products-sync.test.tsx](../frontend/ src/tests/six-products-sync.test.tsx) — CheckoutPage displays PVC NFC Card — White (White) with its exact image and price, without card material/color selectors
- [six-products-sync.test.tsx](../frontend/ src/tests/six-products-sync.test.tsx) — CheckoutPage displays Metal NFC Card — Black (Black) with its exact image and price, without card material/color selectors
- [six-products-sync.test.tsx](../frontend/ src/tests/six-products-sync.test.tsx) — CheckoutPage displays Metal NFC Card — Silver (Silver) with its exact image and price, without card material/color selectors
- [six-products-sync.test.tsx](../frontend/ src/tests/six-products-sync.test.tsx) — CheckoutPage displays Metal NFC Card — Gold (Gold) with its exact image and price, without card material/color selectors
- [six-products-sync.test.tsx](../frontend/ src/tests/six-products-sync.test.tsx) — CheckoutPage displays Metal NFC Card — Rose Gold (Rose Gold) with its exact image and price, without card material/color selectors
- [tax-and-loading-ui.test.tsx](../frontend/ src/tests/tax-and-loading-ui.test.tsx) — renders AdminTaxPage with GST configuration header and Reset to Defaults action
- [user-module-redesign.test.tsx](../frontend/ src/tests/user-module-redesign.test.tsx) — renders CardsPage with locked card hiding URL/profile/copy and normal cards showing URL & Select profile
- [user-module-redesign.test.tsx](../frontend/ src/tests/user-module-redesign.test.tsx) — renders OrdersPage, OrderTrackingPage, and OrderConfirmationPage with mapped statuses
