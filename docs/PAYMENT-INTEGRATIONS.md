# Payment integrations and local payment operations

## Available workflows
- COD: buyer selects cash on delivery; courier/admin must record collection; courier must then remit the cash to the company and admin records the receipt reference. Only then does COD order value enter the distributable ledger.
- Manual transfer: customer enters a payment reference; the order remains in review until an admin matches it to the bank/mobile-wallet statement. Missing transfer instructions suppress this checkout method.
- MyFatoorah API v3 Hosted Payment Page: payment page creation, customer redirection, Get Payment Details verification, and country-key-specific signed webhook validation/server-side re-query are implemented when verified merchant API tokens and webhook secrets are configured.
- PayTabs Hosted Payment Page: country-specific merchant profile/server key, hosted page creation, server-to-server callback, and a separate server-side transaction query are implemented when a verified PT2 profile is configured.

## MyFatoorah
The official API Key documentation lists Kuwait, Bahrain, Jordan, Oman, UAE, Saudi Arabia, Qatar and Egypt as country markets, with a separate API token for each enabled country. The official Live Account and Multiple Suppliers documentation lists the currently served country markets: Kuwait, Saudi Arabia, Bahrain, UAE, Qatar, Egypt, Oman and Jordan. Actual activation, currency and method enablement are tied to the legal merchant account. Multiple Suppliers requires account-manager approval and KYC for suppliers; it is not automatically enabled by hosted checkout.

References:
- https://docs.myfatoorah.com/docs/live-account
- https://docs.myfatoorah.com/docs/api-key
- https://docs.myfatoorah.com/reference/create-payment
- https://docs.myfatoorah.com/reference/get-payment-details
- https://docs.myfatoorah.com/docs/multiple-suppliers
- https://docs.myfatoorah.com/docs/send-payment

Sandbox:
- `MF_API_KEY`: test token for a single test account/country.
- For a multi-country merchant account, `MF_API_KEYS_JSON` maps each ISO country code to its own token. MyFatoorah explicitly requires a different API token for each enabled country; the app selects it by the order's country.
- `MF_WEBHOOK_SECRETS_JSON` maps per-country webhook secrets. `MF_WEBHOOK_SECRET` is the single-country fallback.
- `MF_TEST_MODE=true`.
- `MF_API_BASE_URL=https://apitest.myfatoorah.com` (default sandbox host).

Live:
- Verified merchant account and API role.
- `MF_TEST_MODE=false`.
- Leave `MF_API_BASE_URL` empty for regional auto-selection: Kuwait/Bahrain/Jordan/Oman use `https://api.myfatoorah.com`, UAE uses `https://api-ae.myfatoorah.com`, Saudi uses `https://api-sa.myfatoorah.com`, Qatar uses `https://api-qa.myfatoorah.com`, and Egypt uses `https://api-eg.myfatoorah.com`.
- Each enabled country has a separate API token. Configure `MF_API_KEYS_JSON` with the country ISO code as key, and `MF_WEBHOOK_SECRETS_JSON` with each country's webhook secret. Single-country fallbacks are `MF_API_KEY` and `MF_WEBHOOK_SECRET`.
- `NEXT_PUBLIC_SITE_URL` must be a public HTTPS origin.
- Configure `https://YOUR-DOMAIN/api/webhooks/myfatoorah` and test paid, failed, cancelled, expired, duplicate, signature mismatch, amount mismatch and currency mismatch flows.

## PayTabs Hosted Payment Page
PayTabs documents region-specific PT2 endpoints for UAE, Saudi Arabia, Egypt, Oman, Jordan, Iraq and Kuwait, and a global endpoint for other regions. The integration chooses the endpoint and profile/server key from `PAYTABS_PROFILES_JSON`. For any other Arab country, an explicit approved profile and `https://secure-global.paytabs.com` base URL are required; country visibility alone never turns it on. Configure a separate entry for each approved merchant profile. The callback is server-to-server; the app does not trust the callback body alone and re-queries `/payment/query` before marking an order paid. A public HTTPS `NEXT_PUBLIC_SITE_URL` is required for the callback.

Example server-only environment object (replace every placeholder with the approved account data; never commit actual keys):

```json
{
  "EG": { "profileId": 12345, "serverKey": "EG_SERVER_KEY", "baseUrl": "https://secure-egypt.paytabs.com" },
  "SA": { "profileId": 23456, "serverKey": "SA_SERVER_KEY", "baseUrl": "https://secure.paytabs.sa" },
  "AE": { "profileId": 34567, "serverKey": "AE_SERVER_KEY", "baseUrl": "https://secure.paytabs.com" },
  "OM": { "profileId": 45678, "serverKey": "OM_SERVER_KEY", "baseUrl": "https://secure-oman.paytabs.com" },
  "JO": { "profileId": 56789, "serverKey": "JO_SERVER_KEY", "baseUrl": "https://secure-jordan.paytabs.com" },
  "KW": { "profileId": 67890, "serverKey": "KW_SERVER_KEY", "baseUrl": "https://secure-kuwait.paytabs.com" },
  "IQ": { "profileId": 78901, "serverKey": "IQ_SERVER_KEY", "baseUrl": "https://secure-iraq.paytabs.com" }
}
```

References:
- https://support.paytabs.com/en/support/solutions/articles/60000712880-how-to-switch-between-profiles-based-in-different-regions-within-your-integration-
- https://support.paytabs.com/en/support/solutions/articles/60000805341
- https://support.paytabs.com/en/support/solutions/articles/60000980524

## Other Arab countries and payment rails
All 22 Arab countries are available as market choices, but this does not mean that one provider can collect money in every one of them. The admin must enable a country only after it has a real courier and an approved payment arrangement. Local names such as Bankak, Vodafone Cash, InstaPay, Meeza, Mada, STC Pay, KNET, Benefit, OmanNet, CliQ, PalPay, CMI, Bankily, EVC Plus, ZAAD, Qi and others are labels/operational possibilities, not active API integrations in this code. They require a local bank/acquirer/wallet merchant contract, business verification, beneficiary account, and reconciliation method. The app treats them as manual transfer only when the admin adds actual destination instructions.

Flutterwave source code remains as an optional adapter but is not exposed in the default checkout. Binance Pay is disabled until merchant eligibility and local law/provider approval are verified.

## Owner revenue and payout
1. Online collections enter the platform's approved merchant account under the provider settlement terms.
2. Delivered and verified orders create platform commission and delivery margin, plus seller and courier receivables.
3. COD earnings wait until the courier remits cash to the company and admin records the receipt reference.
4. The admin records gateway fees, taxes, executed refunds and operating costs after statement reconciliation. These reduce the ledger balance.
5. Owner payout requests require a different finance admin for approval, then a separate admin to record the completed external bank/wallet transfer reference.

The current code does not transfer funds automatically to an owner, seller or courier. A real payout API is a separate banking/payments integration that must match the company's legal domicile and each beneficiary country.
