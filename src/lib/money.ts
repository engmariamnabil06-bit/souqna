const ZERO_DECIMAL = new Set(["JPY", "KRW", "CLP", "KMF", "DJF"]);
const THREE_DECIMAL = new Set(["KWD", "BHD", "OMR", "JOD", "TND", "IQD", "LYD"]);
export function currencyExponent(currency: string) { return ZERO_DECIMAL.has(currency) ? 0 : THREE_DECIMAL.has(currency) ? 3 : 2; }
export function toMinor(amount: number, currency: string) { return Math.round(amount * 10 ** currencyExponent(currency)); }
export function fromMinor(amount: number, currency: string) { return amount / 10 ** currencyExponent(currency); }
export function money(amountMinor: number, currency = "SDG", locale = "ar") {
  return new Intl.NumberFormat(locale === "ar" ? "ar" : "en", { style: "currency", currency, maximumFractionDigits: currencyExponent(currency) }).format(fromMinor(amountMinor, currency));
}
