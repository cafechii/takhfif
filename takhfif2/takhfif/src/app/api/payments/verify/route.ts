import { NextResponse } from "next/server";
import { db } from "@/db";
import { payments, orders, offers, vouchers } from "@/db/schema";
import { getCurrentUser, logAudit } from "@/lib/auth";
import { paymentGateway } from "@/lib/payment-gateway";
import { generateVoucherCode } from "@/lib/format";
import { eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "نیاز به ورود" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const paymentId = Number(searchParams.get("paymentId"));
  if (!paymentId) {
    return NextResponse.json({ error: "شناسه پرداخت نامعتبر است." }, { status: 400 });
  }

  const [row] = await db
    .select({
      payment: payments,
      order: orders,
    })
    .from(payments)
    .innerJoin(orders, eq(payments.orderId, orders.id))
    .where(eq(payments.id, paymentId))
    .limit(1);

  if (!row || (row.order.userId !== user.id && user.role !== "admin")) {
    return NextResponse.json({ error: "تراکنش یافت نشد." }, { status: 404 });
  }

  const signature = paymentGateway.signRef(row.payment.gatewayRef, row.payment.amount);

  return NextResponse.json({
    payment: row.payment,
    order: row.order,
    signature,
  });
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    const body = await req.json();
    const paymentId = Number(body.paymentId);
    const outcome = body.outcome === "success" ? "success" : "failed";
    const signature = String(body.signature || "");

    if (!paymentId) {
      return NextResponse.json({ error: "شناسه تراکنش نامعتبر است." }, { status: 400 });
    }

    const [row] = await db
      .select({
        payment: payments,
        order: orders,
        offer: offers,
      })
      .from(payments)
      .innerJoin(orders, eq(payments.orderId, orders.id))
      .innerJoin(offers, eq(orders.offerId, offers.id))
      .where(eq(payments.id, paymentId))
      .limit(1);

    if (!row) {
      return NextResponse.json({ error: "تراکنش یافت نشد." }, { status: 404 });
    }

    // Ownership check (prevent IDOR)
    if (user && row.order.userId !== user.id && user.role !== "admin") {
      return NextResponse.json({ error: "تراکنش یافت نشد." }, { status: 404 });
    }

    // IDEMPOTENCY: If already verified/paid, return existing vouchers without re-generating!
    if (row.order.status === "paid" || row.payment.status === "verified") {
      const existingVouchers = await db
        .select()
        .from(vouchers)
        .where(eq(vouchers.orderId, row.order.id));
      return NextResponse.json({
        ok: true,
        alreadyProcessed: true,
        status: "paid",
        orderNumber: row.order.orderNumber,
        vouchers: existingVouchers,
      });
    }

    if (row.order.status !== "pending_payment") {
      return NextResponse.json(
        { error: `این سفارش در وضعیت ${row.order.status} قرار دارد و قابل پرداخت نیست.` },
        { status: 409 }
      );
    }

    // Server-to-server verification via abstract PaymentGateway
    const verification = await paymentGateway.verify({
      gatewayRef: row.payment.gatewayRef,
      expectedAmount: row.order.totalAmount,
      outcome,
      signature,
    });

    if (!verification.verified) {
      // Release reserved capacity & mark order failed
      await db.transaction(async (tx) => {
        await tx
          .update(payments)
          .set({ status: "failed" })
          .where(eq(payments.id, row.payment.id));

        await tx
          .update(orders)
          .set({
            status: "failed",
            cancelReason: verification.errorMessage || "پرداخت ناموفق در درگاه",
          })
          .where(eq(orders.id, row.order.id));

        await tx
          .update(offers)
          .set({
            capacityReserved: sql`GREATEST(0, ${offers.capacityReserved} - ${row.order.quantity})`,
          })
          .where(eq(offers.id, row.offer.id));
      });

      await logAudit({
        actorId: row.order.userId,
        actorRole: "customer",
        action: "PAYMENT_FAILED",
        entityType: "order",
        entityId: row.order.orderNumber,
        details: `پرداخت ناموفق و آزادسازی ${row.order.quantity} ظرفیت رزروشده`,
      });

      return NextResponse.json({
        ok: false,
        status: "failed",
        orderNumber: row.order.orderNumber,
        error: verification.errorMessage,
      });
    }

    // Verified! Atomically confirm capacity, mark order paid, and mint unique one-time vouchers
    const createdVouchers = await db.transaction(async (tx) => {
      const now = new Date();
      await tx
        .update(payments)
        .set({
          status: "verified",
          gatewayTxId: verification.gatewayTxId,
          cardMasked: verification.cardMasked,
          verifiedAt: now,
        })
        .where(eq(payments.id, row.payment.id));

      await tx
        .update(orders)
        .set({
          status: "paid",
          paidAt: now,
        })
        .where(eq(orders.id, row.order.id));

      await tx
        .update(offers)
        .set({
          capacityReserved: sql`GREATEST(0, ${offers.capacityReserved} - ${row.order.quantity})`,
          capacitySold: sql`${offers.capacitySold} + ${row.order.quantity}`,
        })
        .where(eq(offers.id, row.offer.id));

      const minted = [];
      for (let i = 1; i <= row.order.quantity; i++) {
        const code = generateVoucherCode();
        const [v] = await tx
          .insert(vouchers)
          .values({
            orderId: row.order.id,
            offerId: row.offer.id,
            businessId: row.order.businessId,
            userId: row.order.userId,
            unitIndex: i,
            code,
            status: "active",
            expiresAt: row.offer.voucherExpiresAt,
          })
          .returning();
        minted.push(v);
      }
      return minted;
    });

    await logAudit({
      actorId: row.order.userId,
      actorRole: "customer",
      action: "PAYMENT_VERIFIED",
      entityType: "order",
      entityId: row.order.orderNumber,
      details: `تأیید پرداخت ${row.order.totalAmount} تومان (کد مرجع ${verification.gatewayTxId}) و صدور ${createdVouchers.length} کد تخفیف`,
    });

    return NextResponse.json({
      ok: true,
      status: "paid",
      orderNumber: row.order.orderNumber,
      gatewayTxId: verification.gatewayTxId,
      vouchers: createdVouchers,
    });
  } catch {
    return NextResponse.json({ error: "خطا در تأیید نهایی پرداخت." }, { status: 500 });
  }
}
