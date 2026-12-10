# Current project status — سوقنا

## Included in this delivery
- Arabic RTL Next.js marketplace with responsive layout, scroll reveal and animated footer.
- Market selector and product filtering for the 22 Arab League countries only.
- Customer, seller, courier, admin and in-app support-ticket experiences.
- Store approval, courier approval, product/inventory CRUD, local cart and one-seller/one-country checkout.
- COD, manual local bank/wallet transfer after destination instructions are configured, MyFatoorah v3 hosted payment page, and PayTabs hosted payment page using approved per-country merchant profiles.
- Per-country MyFatoorah API keys/webhook secrets and regional API host selection. PayTabs profile/server-key selection by country and region endpoint.
- Server-side payment verification, order state management, product stock release on verified decline, and provider callback verification.
- Commission, seller/courier receivable ledger, owner payout requests, two-person owner payout approval, encrypted payout destination, COD cash remittance, and manual fee/tax/refund/expense adjustments.
- Arabic privacy, marketplace terms, shipping/returns, payments and seller policies.

## Checks completed in this environment
- 72 TypeScript/TSX files parsed with zero syntax diagnostics.
- `package.json` parsed and the 22-country registry count/uniqueness check passed.
- Database schema files updated for both SQLite development and PostgreSQL production.

## Checks not completed
- `npm install` timed out because package registry access was unavailable in this environment. Consequently `npm run typecheck`, `prisma validate`, `prisma db push` and `npm run build` were not run. Do not treat this archive as a verified production build.

## Items that still require the business owner/provider accounts
- Actual legal entity, incorporation country, bank accounts and merchant approval.
- Per-country MyFatoorah API token and webhook secret; per-country PayTabs profile ID/server key; or local bank/wallet merchant instructions.
- PayTabs/MyFatoorah merchant method activation in each market. Binance Pay is not enabled.
- Real courier contracts, KYC and operating coverage before each market can be enabled. Sudan is the seeded development market; other Arab markets remain disabled until operational setup.
- Automatic seller/courier payout split, bank/mobile-wallet payout API, provider settlement imports and account reconciliation. Current transfers are executed externally and recorded with references. MyFatoorah Multi-Suppliers requires separate provider approval/KYC and is not enabled in this build.

## Production gates
See `PRODUCTION-GATES.md`. The current app is an expanded functional MVP, not a legal/financial production sign-off.
