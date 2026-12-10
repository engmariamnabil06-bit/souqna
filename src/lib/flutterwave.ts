export async function createFlutterwaveCheckout(input: { txRef: string; amount: number; currency: string; email: string; name: string; phone: string; redirectUrl: string }) {
  const secret = process.env.FLW_SECRET_KEY;
  if (!secret) throw new Error("بوابة Flutterwave غير مفعلة. أضيفي بيانات حساب التاجر المعتمد إلى ملف البيئة أولًا.");
  const response = await fetch("https://api.flutterwave.com/v3/payments", { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body: JSON.stringify({ tx_ref: input.txRef, amount: input.amount, currency: input.currency, redirect_url: input.redirectUrl, customer: { email: input.email, name: input.name, phonenumber: input.phone }, customizations: { title: "سوقنا", description: "إتمام طلب من سوقنا" } }) });
  const data = await response.json();
  if (!response.ok || data.status !== "success" || !data.data?.link) throw new Error("تعذر إنشاء جلسة الدفع لدى Flutterwave. راجعي إعدادات حساب التاجر.");
  return String(data.data.link);
}
export async function verifyFlutterwaveTransaction(transactionId: string) {
  const secret = process.env.FLW_SECRET_KEY;
  if (!secret) throw new Error("Flutterwave غير مفعلة.");
  const response = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`, { headers: { Authorization: `Bearer ${secret}` } });
  const data = await response.json();
  if (!response.ok || data.status !== "success") throw new Error("فشل التحقق من المعاملة لدى مزود الدفع.");
  return data.data;
}
