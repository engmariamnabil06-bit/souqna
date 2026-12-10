import { createHmac, timingSafeEqual } from "node:crypto";
import { getArabCountry } from "@/lib/arab-countries";

const MYFATOORAH_COUNTRIES = new Set(["EG", "SA", "AE", "KW", "BH", "QA", "OM", "JO"]);

type CountrySecretMap = Record<string, string>;
function parseSecretMap(name: string): CountrySecretMap {
  try {
    const parsed = JSON.parse(process.env[name] || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}
function apiKeyFor(countryCode?: string) {
  const code = countryCode?.toUpperCase() || "";
  const countryKeys = parseSecretMap("MF_API_KEYS_JSON");
  return String(countryKeys[code] || process.env.MF_API_KEY || "").trim();
}
function config(countryCode?: string) {
  const apiKey = apiKeyFor(countryCode);
  if (!apiKey) throw new Error("الدفع الإلكتروني غير مفعّل لهذا السوق: أضيفي مفتاح MyFatoorah الخاص بالدولة بعد اعتماد الحساب.");
  const testMode = process.env.MF_TEST_MODE !== "false";
  const liveHosts: Record<string, string> = {
    AE: "https://api-ae.myfatoorah.com",
    SA: "https://api-sa.myfatoorah.com",
    QA: "https://api-qa.myfatoorah.com",
    EG: "https://api-eg.myfatoorah.com"
  };
  const explicitBase = process.env.MF_API_BASE_URL?.trim();
  const baseUrl = explicitBase || (testMode ? "https://apitest.myfatoorah.com" : liveHosts[countryCode?.toUpperCase() || ""] || "https://api.myfatoorah.com");
  return { apiKey, baseUrl: baseUrl.replace(/\/$/, "") };
}
export function canUseMyFatoorah(countryCode: string) {
  return MYFATOORAH_COUNTRIES.has(countryCode.toUpperCase()) && Boolean(apiKeyFor(countryCode));
}
export function isMyFatoorahCountry(countryCode: string) { return MYFATOORAH_COUNTRIES.has(countryCode.toUpperCase()); }

async function mfPost<T>(path: string, body: unknown, countryCode?: string): Promise<T> {
  const { apiKey, baseUrl } = config(countryCode);
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body), cache: "no-store"
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.IsSuccess) {
    const reason = data?.Message || data?.ValidationErrors?.[0]?.Error || "رفض مزود الدفع إنشاء العملية";
    throw new Error(`MyFatoorah: ${String(reason).slice(0, 220)}`);
  }
  return data.Data as T;
}
async function mfGet<T>(path: string, countryCode: string): Promise<T> {
  const { apiKey, baseUrl } = config(countryCode);
  const response = await fetch(`${baseUrl}${path}`, {
    method: "GET", headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, cache: "no-store"
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.IsSuccess) {
    const reason = data?.Message || data?.ValidationErrors?.[0]?.Error || "تعذر الاستعلام من MyFatoorah";
    throw new Error(`MyFatoorah: ${String(reason).slice(0, 220)}`);
  }
  return data.Data as T;
}

export async function createMyFatoorahInvoice(input: {
  orderCode: string; amount: number; currency: string; customerName: string; customerEmail: string;
  countryCode: string; siteUrl: string;
}) {
  const country = getArabCountry(input.countryCode);
  if (!country || !isMyFatoorahCountry(country.code)) throw new Error("MyFatoorah غير متاح لهذا السوق. اختاري وسيلة الدفع المحلية المعتمدة.");
  const callback = `${input.siteUrl.replace(/\/$/, "")}/payment/myfatoorah-callback?orderCode=${encodeURIComponent(input.orderCode)}`;
  const data = await mfPost<{ InvoiceId: string | number; PaymentURL: string }> ("/v3/payments", {
    Order: { Amount: input.amount },
    Customer: { Name: input.customerName, Email: input.customerEmail },
    IntegrationUrls: { Redirection: callback },
    NotificationOption: "LINK"
  }, input.countryCode);
  if (!data?.InvoiceId || !data?.PaymentURL) throw new Error("لم يرجع مزود الدفع رابط فاتورة صالحًا.");
  return { invoiceId: String(data.InvoiceId), paymentUrl: data.PaymentURL };
}

export async function verifyMyFatoorahPayment(paymentId: string, countryCode: string) {
  if (!/^\d{1,25}$/.test(paymentId)) throw new Error("رقم عملية الدفع غير صالح.");
  return mfGet<{
    Invoice: { Id: string | number; Status: string; ExternalIdentifier?: string | null; Reference?: string };
    Transaction?: { Status?: string; PaymentId?: string | number; PaymentMethod?: string };
    Amount?: { DisplayCurrency?: string; ValueInDisplayCurrency?: string; ReceivableAmount?: string; ServiceCharge?: string; ServiceChargeVAT?: string };
    Order?: { ExternalIdentifier?: string | null; Amount?: number; Currency?: string };
  }>(`/v3/payments/${encodeURIComponent(paymentId)}`, countryCode);
}

export function verifyMyFatoorahWebhookSignature(data: {
  Invoice?: { Id?: string | number; Status?: string; ExternalIdentifier?: string };
  Transaction?: { Status?: string; PaymentId?: string | number };
}, signature: string | null, countryCode: string) {
  const countrySecrets = parseSecretMap("MF_WEBHOOK_SECRETS_JSON");
  const secret = String(countrySecrets[countryCode.toUpperCase()] || process.env.MF_WEBHOOK_SECRET || "").trim();
  if (!secret || !signature || !data.Invoice || !data.Transaction) return false;
  const value = `Invoice.Id=${data.Invoice.Id ?? ""},Invoice.Status=${data.Invoice.Status ?? ""},Transaction.Status=${data.Transaction.Status ?? ""},Transaction.PaymentId=${data.Transaction.PaymentId ?? ""},Invoice.ExternalIdentifier=${data.Invoice.ExternalIdentifier ?? ""}`;
  const expected = createHmac("sha256", secret).update(value, "utf8").digest("base64");
  const a = Buffer.from(expected); const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
