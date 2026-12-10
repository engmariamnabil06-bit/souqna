"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock3, AlertCircle } from "lucide-react";

function MyFatoorahCallbackView() {
  const params = useSearchParams();
  const [state, setState] = useState<{ loading: boolean; paid?: boolean; message: string }>({ loading: true, message: "جارٍ التحقق من حالة الدفع مباشرة لدى بوابة الدفع…" });
  useEffect(() => {
    const paymentId = params.get("paymentId") || "";
    const orderCode = params.get("orderCode") || "";
    if (!paymentId || !orderCode) { setState({ loading: false, message: "لم يصل رقم عملية الدفع. افتحي طلبك من حسابك لمراجعة الحالة." }); return; }
    fetch(`/api/payment/myfatoorah/verify?paymentId=${encodeURIComponent(paymentId)}&orderCode=${encodeURIComponent(orderCode)}`, { cache: "no-store" })
      .then(async r => ({ ok: r.ok, data: await r.json() }))
      .then(({ ok, data }) => setState({ loading: false, paid: ok && data.paid === true, message: data.message || data.error || "تعذر التحقق من حالة الدفع." }))
      .catch(() => setState({ loading: false, message: "تعذر الاتصال بخدمة التحقق. لا تعيدي الدفع قبل مراجعة الطلب." }));
  }, [params]);
  return <main className="dashboard container"><section className="panel" style={{ maxWidth: 620, margin: "55px auto", textAlign: "center", padding: 34 }}>
    {state.loading ? <Clock3 size={48} color="#2475d0"/> : state.paid ? <CheckCircle2 size={52} color="#169b62"/> : <AlertCircle size={52} color="#d18a19"/>}
    <h1>{state.loading ? "جارٍ التحقق من الدفع" : state.paid ? "تم الدفع بنجاح" : "حالة الدفع قيد المراجعة"}</h1>
    <p className="panel-note">{state.message}</p>
    <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 24, flexWrap: "wrap" }}><Link className="btn btn-primary" href="/account">عرض طلباتي</Link><Link className="btn btn-outline" href="/">العودة إلى سوقنا</Link></div>
  </section></main>;
}

export default function MyFatoorahCallback() { return <Suspense fallback={<main className="dashboard container"><section className="panel">جارٍ تحميل حالة الدفع...</section></main>}><MyFatoorahCallbackView/></Suspense>; }
