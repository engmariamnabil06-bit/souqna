# Revenue, cash custody and owner withdrawals

## Example configuration only
- Platform commission: 7% of merchandise subtotal.
- Courier share: 70% of the delivery fee.
- Remaining 30% of collected delivery fee is gross platform delivery margin.
- Every country/zone must use a real courier tariff and local currency.

These are initial settings, not a commercial commitment. The operator must approve seller commission, courier share, refunds, taxes, provider fees, reserves, payout timing and dispute rules.

## Example
For merchandise of 1,000 units and delivery fee of 100 units: the platform gross share is 70 commission + 30 delivery margin; seller receivable is 930; courier receivable is 70. Total reconciles to 1,100. This is gross platform revenue before provider fees, taxes, refunds, chargebacks, insurance, operating expenses and reserves; it is not net profit.

## When a balance becomes distributable
1. Checkout creates a pending/review/COD-pending order. No earnings are posted at checkout.
2. Online payment is paid only after provider-side verification. Manual transfer is paid only after bank/mobile-wallet statement review.
3. COD must be explicitly marked as collected from the buyer. Delivery alone does not establish collection.
4. For COD, collected cash is **not distributable** until the courier physically remits it to the company. Admin records the receipt reference in the COD cash-remittance section; the platform then posts the ledger entries.
5. Once paid, delivered and (for COD) remitted, the ledger posts idempotent entries: platform commission, platform delivery margin, seller net receivable and courier delivery share.
6. Gateway fees, taxes, refunds already executed and operating expenses must be manually recorded after reconciliation; these negative adjustments reduce the platform book balance.
7. Seller/courier and owner payout requests reserve a per-currency balance. Another finance admin approves owner withdrawals; a separate admin records the transfer reference after an actual external transfer.

## Platform revenue and owner funds
- Platform balance is held in `walletType=PLATFORM` with no owner ID, grouped by currency. No implicit currency conversion is performed.
- MyFatoorah or another acquiring provider settles customer receipts to the legal company's merchant settlement account according to that provider's contract and schedule. This is separate from a withdrawal to an owner's personal account.
- The app does not initiate bank/mobile-wallet transfers. It records approval, external transfer reference, and ledger debit; an approved payout integration would require a provider with payout support in the company's country, approved beneficiaries/subaccounts, KYC, keys, limits, webhook verification and settlement reconciliation.
- For MyFatoorah, its Multi-Vendors/Suppliers feature requires explicit account-manager activation and KYC approval for each supplier. The current app does not activate supplier split payouts. Seller and courier disbursements are manually executed and reconciled.

## Controls and accounting limitation
- Encrypted payout destinations are masked by default; access is audited.
- Platform owner payout uses maker-checker separation: creator, approver and payment recorder are different admins.
- COD remittance is tracked separately from collection from the buyer.
- Finance adjustments are negative ledger entries with category and memo. Enter them only after the underlying fee/tax/refund/expense is confirmed in an external statement.
- This is an operational marketplace wallet ledger, not a statutory double-entry general ledger. Before launch, add formal chart of accounts, reconciliation imports, tax invoices, credit notes, partial refunds, chargebacks, clearing accounts, reserves, and accountant review.
