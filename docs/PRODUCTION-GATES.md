# Production launch gates — MUST complete

## Legal and business setup
- Confirm company/merchant legal entity, place of incorporation, tax registration, operating countries and permitted product categories.
- Legal review of consumer, marketplace, privacy, data transfer, AML/KYC, sanctions, payments, tax, electronic commerce, and courier rules for every enabled country.
- Complete real contact information, legal entity details, governing law, complaint escalation and regulator details in policy pages.

## Security
- Change every seeded account password and set a strong random SESSION_SECRET.
- Add email/SMS verification and secure password reset.
- Add CSRF/origin protection for state-changing APIs, rate limiting, login throttling, bot protection, audit trails, CSP/security headers, dependency scanning and penetration testing.
- Add 2FA and maker-checker controls for admin and finance roles.
- Review all role-scoped queries and verify cross-tenant access with automated tests.
- Validate image uploads and store them in private cloud object storage with CDN; scan files and enforce content types/size limits.

## Database and infrastructure
- Replace local SQLite with managed PostgreSQL before production; run migrations rather than `db push`.
- Add backup/restore drills, monitoring, structured logs, error tracking, uptime checks, job queue and database connection pooling.
- Deploy on HTTPS with separate staging and production environments.
- Add an email/SMS sender, external shipment provider, maps/geocoding and live order notifications. The MVP includes in-app support tickets and an admin queue, but no email/SMS notification sender.

## Marketplace and logistics
- Complete independent courier onboarding/KYC evidence and service-zone coverage; the current admin UI supports courier approval and same-country order assignment.
- Implement seller/courier identity verification, tax information, settlement details and contracts.
- Add per-seller suborders/shipments for multi-vendor baskets. Current local checkout intentionally accepts one seller per order to avoid incorrectly combining independent merchant fulfilment and shipping. Clarify cross-border customs/taxes/returns.
- Complete partial/full refund, dispute, chargeback, failed delivery and reverse-logistics workflows. Basic pre-fulfilment order cancellation is present; gateway refunds are not automated.

## Financial launch gates
- Obtain payment-provider merchant approval and live credentials for the actual legal entity.
- Confirm every payment method is enabled in each target country and currency.
- Complete provider sandbox/live tests and server-side webhook verification.
- Implement/contract compliant seller split payments and bank/mobile-wallet payouts. The current owner/seller/courier withdrawal flow reserves balances and records manually completed transfers; it does not call a bank payout API.
- Build a proper double-entry journal, clearing accounts, partial refunds/chargebacks, automated provider-fee imports, reconciliation and statutory accounting reports. The MVP now tracks COD collection separately from cash remittance and allows manual expense/fee/tax/refund ledger adjustments, but it is not a double-entry accounting system.
- Configure `PAYOUT_ENCRYPTION_KEY`; payout account values are encrypted at rest with AES-256-GCM, but key rotation/managed KMS must be planned.
- Add a real payout adapter only for destinations supported by the approved provider. Manual payout recording requires proof/reference and separation of duties.

## Go-live decision
Do not collect public payments or onboard external merchants until all applicable gates above have a named owner, evidence, and sign-off.
