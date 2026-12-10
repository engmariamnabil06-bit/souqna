import { db } from "@/lib/db";
import { Prisma, WalletType, LedgerKind, OrderStatus, PaymentStatus, PaymentMethod, PayoutStatus } from "@prisma/client";
import { encryptValue } from "@/lib/secure-data";
export async function getSettings() {
  return db.platformSetting.upsert({ where: { id: "main" }, update: {}, create: { id: "main" } });
}
export async function settleDeliveredOrder(orderId: string) {
  await db.$transaction(async tx => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order || order.status !== OrderStatus.DELIVERED || order.paymentStatus !== PaymentStatus.PAID) return;
    // COD money must be physically remitted by the courier to the company before it becomes a distributable balance.
    if (order.paymentMethod === PaymentMethod.COD && !order.cashRemittedAt) return;
    const existing = await tx.ledgerEntry.findFirst({ where: { reference: `order:${order.id}:platform:commission` } });
    if (existing) return;
    const platformCommission = order.commissionMinor;
    const courierBps = (await tx.platformSetting.findUnique({ where: { id: "main" } }))?.courierPayoutBps ?? 7000;
    const courierShare = order.courierId ? Math.floor(order.shippingFeeMinor * courierBps / 10000) : 0;
    const platformShippingMargin = order.shippingFeeMinor - courierShare;
    await tx.ledgerEntry.create({ data: { walletType: WalletType.PLATFORM, kind: LedgerKind.PLATFORM_COMMISSION, amountMinor: platformCommission, currency: order.currency, orderId: order.id, reference: `order:${order.id}:platform:commission`, note: `عمولة سوقنا من الطلب ${order.code}` } });
    if (platformShippingMargin > 0) await tx.ledgerEntry.create({ data: { walletType: WalletType.PLATFORM, kind: LedgerKind.PLATFORM_SHIPPING_MARGIN, amountMinor: platformShippingMargin, currency: order.currency, orderId: order.id, reference: `order:${order.id}:platform:shipping`, note: `هامش توصيل الطلب ${order.code}` } });
    const sellerGroups = new Map<string, { gross: number; commission: number }>();
    for (const item of order.items) {
      const current = sellerGroups.get(item.sellerId) || { gross: 0, commission: 0 };
      current.gross += item.lineTotalMinor; current.commission += item.commissionMinor; sellerGroups.set(item.sellerId, current);
    }
    for (const [sellerId, group] of sellerGroups) {
      await tx.ledgerEntry.create({ data: { walletType: WalletType.SELLER, walletOwnerId: sellerId, kind: LedgerKind.SELLER_EARNING, amountMinor: group.gross - group.commission, currency: order.currency, orderId: order.id, reference: `order:${order.id}:seller:${sellerId}`, note: `صافي مستحقات التاجر من ${order.code}` } });
    }
    if (order.courierId && courierShare > 0) await tx.ledgerEntry.create({ data: { walletType: WalletType.COURIER, walletOwnerId: order.courierId, kind: LedgerKind.COURIER_EARNING, amountMinor: courierShare, currency: order.currency, orderId: order.id, reference: `order:${order.id}:courier:${order.courierId}`, note: `مستحقات توصيل ${order.code}` } });
  });
}
export async function walletBalance(walletType: WalletType, userId: string | null, currency: string) {
  const entries = await db.ledgerEntry.aggregate({ where: { walletType, walletOwnerId: userId, currency }, _sum: { amountMinor: true } });
  const pending = await db.payoutRequest.aggregate({ where: { walletType, userId, currency, status: { in: ["PENDING", "APPROVED"] } }, _sum: { amountMinor: true } });
  return (entries._sum.amountMinor || 0) - (pending._sum.amountMinor || 0);
}


export async function reservePayout(input: {
  walletType: WalletType; userId: string | null; amountMinor: number; currency: string;
  method: string; destination: string; requestedById: string; adminNote?: string;
}) {
  return db.$transaction(async tx => {
    const ledger = await tx.ledgerEntry.aggregate({ where: { walletType: input.walletType, walletOwnerId: input.userId, currency: input.currency }, _sum: { amountMinor: true } });
    const reserved = await tx.payoutRequest.aggregate({ where: { walletType: input.walletType, userId: input.userId, currency: input.currency, status: { in: [PayoutStatus.PENDING, PayoutStatus.APPROVED] } }, _sum: { amountMinor: true } });
    const available = (ledger._sum.amountMinor || 0) - (reserved._sum.amountMinor || 0);
    if (input.amountMinor > available) throw new Error("INSUFFICIENT_BALANCE");
    const masked = input.destination.length > 6 ? `${input.destination.slice(0, 2)}••••${input.destination.slice(-4)}` : "••••";
    return tx.payoutRequest.create({ data: {
      userId: input.userId, walletType: input.walletType, amountMinor: input.amountMinor, currency: input.currency,
      method: input.method, destinationMasked: masked, destinationEncrypted: encryptValue(input.destination),
      requestedById: input.requestedById, status: PayoutStatus.PENDING, adminNote: input.adminNote || ""
    } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
