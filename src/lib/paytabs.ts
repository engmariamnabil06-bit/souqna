import { getArabCountry } from "@/lib/arab-countries";

type PayTabsProfile = { profileId: number; serverKey: string; baseUrl: string };
const REGIONAL_BASE: Record<string, string> = {
  SA: "https://secure.paytabs.sa", AE: "https://secure.paytabs.com", EG: "https://secure-egypt.paytabs.com",
  OM: "https://secure-oman.paytabs.com", JO: "https://secure-jordan.paytabs.com",
  KW: "https://secure-kuwait.paytabs.com", IQ: "https://secure-iraq.paytabs.com"
};
function profiles(): Record<string, PayTabsProfile> {
  try { const parsed = JSON.parse(process.env.PAYTABS_PROFILES_JSON || "{}"); return parsed && typeof parsed === "object" ? parsed : {}; }
  catch { return {}; }
}
export function isPayTabsCountry(countryCode: string) {
  const code = countryCode.toUpperCase();
  if (!getArabCountry(code)) return false;
  if (REGIONAL_BASE[code]) return true;
  // PayTabs documents a global endpoint for other regions; use it only when the operator provides an approved profile explicitly.
  const globalBase = String(profiles()[code]?.baseUrl || "").replace(/\/$/, "");
  return globalBase === "https://secure-global.paytabs.com";
}
export function getPayTabsProfile(countryCode: string): PayTabsProfile | null {
  const code = countryCode.toUpperCase(); if (!getArabCountry(code)) return null;
  const item = profiles()[code]; if (!item) return null;
  const profileId = Number(item.profileId); const serverKey = String(item.serverKey || "").trim();
  let baseUrl = String(item.baseUrl || REGIONAL_BASE[code] || "").trim();
  try { const url = new URL(baseUrl); if (url.protocol !== "https:") return null; baseUrl = url.origin; } catch { return null; }
  if (!REGIONAL_BASE[code] && baseUrl !== "https://secure-global.paytabs.com") return null;
  if (!Number.isSafeInteger(profileId) || profileId <= 0 || serverKey.length < 16) return null;
  return { profileId, serverKey, baseUrl };
}
const DIAL_CODES: Record<string, string> = { DZ:"213", BH:"973", KM:"269", DJ:"253", EG:"20", IQ:"964", JO:"962", KW:"965", LB:"961", LY:"218", MR:"222", MA:"212", OM:"968", PS:"970", QA:"974", SA:"966", SO:"252", SD:"249", SY:"963", TN:"216", AE:"971", YE:"967" };
function toInternationalPhone(countryCode: string, value: string) {
  const raw = String(value || "").trim();
  if (raw.startsWith("+")) return `+${raw.slice(1).replace(/\D/g, "")}`;
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  const dial = DIAL_CODES[countryCode.toUpperCase()];
  if (!dial) return digits;
  if (digits.startsWith(dial)) return `+${digits}`;
  digits = digits.replace(/^0+/, "");
  return `+${dial}${digits}`;
}
export function canUsePayTabs(countryCode: string, siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "") {
  if (!getArabCountry(countryCode) || !getPayTabsProfile(countryCode)) return false;
  try { const url = new URL(siteUrl); return url.protocol === "https:" && !url.port && !["localhost", "127.0.0.1"].includes(url.hostname); } catch { return false; }
}
async function payTabsRequest<T>(countryCode: string, path: string, body: unknown): Promise<T> {
  const profile = getPayTabsProfile(countryCode); if (!profile) throw new Error("PayTabs غير مفعّلة لهذا السوق. يلزم ملف تاجر نشط من PayTabs.");
  const response = await fetch(`${profile.baseUrl}${path}`, { method: "POST", headers: { authorization: profile.serverKey, "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ profile_id: profile.profileId, ...(body as object) }), cache: "no-store" });
  const data = await response.json().catch(() => null);
  const hasTransactionShape = Boolean(data && (data.redirect_url || data.tran_ref));
  if (!response.ok || !hasTransactionShape || data?.message === "Error") throw new Error(`PayTabs: ${String(data?.message || "تعذر إنشاء/التحقق من العملية").slice(0, 180)}`);
  return data as T;
}
export async function createPayTabsPayment(input: { countryCode: string; orderCode: string; amount: number; currency: string; customerName: string; customerEmail: string; customerPhone: string; city: string; address: string; siteUrl: string }) {
  if (!canUsePayTabs(input.countryCode, input.siteUrl)) throw new Error("PayTabs يحتاج ملف تاجر معتمدًا وعنوان HTTPS عامًا لهذا السوق.");
  const siteUrl = new URL(input.siteUrl).origin;
  const data = await payTabsRequest<{ tran_ref?: string; redirect_url?: string }>(input.countryCode, "/payment/request", {
    tran_type: "sale", tran_class: "ecom", cart_id: input.orderCode, cart_description: `Souqna order ${input.orderCode}`, cart_currency: input.currency, cart_amount: input.amount,
    customer_details: { name: input.customerName, email: input.customerEmail, phone: toInternationalPhone(input.countryCode, input.customerPhone), street1: input.address, city: input.city, state: input.city, country: input.countryCode, zip: "00000" },
    callback: `${siteUrl}/api/webhooks/paytabs`, return: `${siteUrl}/payment/paytabs-callback?orderCode=${encodeURIComponent(input.orderCode)}`
  });
  if (!data.tran_ref || !data.redirect_url) throw new Error("لم يرجع PayTabs رقم العملية ورابط الدفع.");
  return { tranRef: data.tran_ref, paymentUrl: data.redirect_url };
}
export async function verifyPayTabsTransaction(countryCode: string, tranRef: string) {
  if (!/^[A-Za-z0-9._-]{6,100}$/.test(tranRef)) throw new Error("مرجع PayTabs غير صالح.");
  const profile = getPayTabsProfile(countryCode); if (!profile) throw new Error("ملف PayTabs غير مهيأ لهذا البلد.");
  return payTabsRequest<{ tran_ref?: string; cart_id?: string; cart_amount?: string; cart_currency?: string; tran_total?: string; payment_result?: { response_status?: string; response_message?: string } }>(countryCode, "/payment/query", { tran_ref: tranRef });
}
