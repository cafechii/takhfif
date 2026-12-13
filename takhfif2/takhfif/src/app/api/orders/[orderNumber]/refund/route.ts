import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, vouchers, payments, refunds, offers } from "@/db/schema";
import { getCurrentUser, logAudit } from "@/lib/auth";
import { paymentGateway } from "@/lib/payment-gateway";
import { eq, sql } from "drizzle-orm";

export async function POST(
  req: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "ابتدا وارد حساب کاربری شوید." }, { status: 401 });
    }

    const { orderNumber } = await context.params;
    const body = await req.json().catch(() => ({}));
    const reason = String(body.reason || "انصراف مشتری پیش از استفاده از کد تخفیف").trim();

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    if (!order || (order.userId !== user.id && user.role !== "admin")) {
      return NextResponse.json({ error: "سفارش یافت نشد." }, { status: 404 });
    }

    if (order.status !== "paid") {
      return NextResponse.json(
        { error: "فقط سفارش‌های پرداخت‌شده قابل بازگشت وجه هستند." },
        { status: 422 }
      );
    }

    const orderVouchers = await db
      .select()
      .from(vouchers)
      .where(eq(vouchers.orderId, order.id));

    const anyRedeemed = orderVouchers.some((v) => v.status === "redeemed");
    if (anyRedeemed) {
      return NextResponse.json(
        { error: "کد این سفارش قبلاً در کسب‌وکار استفاده شده و امکان بازگشت وجه وجود ندارد." },
        { status: 422 }
      );
    }

    const anyExpired = orderVouchers.some(
      (v) => v.status === "expired" || v.expiresAt < new Date()
    );
    if (anyExpired && user.role !== "admin") {
      return NextResponse.json(
        { error: "مهلت اعتبار کد به پایان رسیده و طبق سیاست لغو قابل استرداد خودکار نیست." },
        { status: 422 }
      );
    }

    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, order.id))
      .limit(1);

    const refundRes = await paymentGateway.refund({
      gatewayRef: payment?.gatewayRef || "MANUAL",
      amount: order.totalAmount,
    });

    await db.transaction(async (tx) => {
      await tx
        .update(vouchers)
        .set({ status: "cancelled" })
        .where(eq(vouchers.orderId, order.id));

      await tx
        .update(orders)
        .set({
          status: "refunded",
          cancelReason: reason,
        })
        .where(eq(orders.id, order.id));

      await tx
        .update(offers)
        .set({
          capacitySold: sql`GREATEST(0, ${offers.capacitySold} - ${order.quantity})`,
        })
        .where(eq(offers.id, order.offerId));

      await tx.insert(refunds).values({
        orderId: order.id,
        paymentId: payment?.id ?? null,
        amount: order.totalAmount,
        reason,
        status: "succeeded",
        requestedBy: user.role === "admin" ? "admin" : "customer",
        gatewayRefundRef: refundRes.gatewayRefundRef,
        completedAt: new Date(),
      });
    });

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "ORDER_REFUNDED",
      entityType: "order",
      entityId: order.orderNumber,
      details: `ابطال کدها و بازگشت وجه ${order.totalAmount} تومان (مرجع شبا: ${refundRes.gatewayRefundRef})`,
    });

    return NextResponse.json({
      ok: true,
      gatewayRefundRef: refundRes.gatewayRefundRef,
    });
  } catch {
    return NextResponse.json({ error: "خطا در فرآیند بازگشت وجه." }, { status: 500 });
  }
}
