import { NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/db";
import { offers, businesses, orders, payments, vouchers, reviews, refunds } from "@/db/schema";
import { getCurrentUser, logAudit } from "@/lib/auth";
import { generateOrderNumber } from "@/lib/format";
import { paymentGateway } from "@/lib/payment-gateway";
import { eq, desc, and, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "برای مشاهده سفارش‌ها ابتدا وارد شوید." }, { status: 401 });
  }

  const userOrders = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, user.id))
    .orderBy(desc(orders.createdAt));

  const userVouchers = await db
    .select()
    .from(vouchers)
    .where(eq(vouchers.userId, user.id))
    .orderBy(desc(vouchers.createdAt));

  const userReviews = await db
    .select()
    .from(reviews)
    .where(eq(reviews.userId, user.id));

  const userRefunds = await db
    .select()
    .from(refunds)
    .innerJoin(orders, eq(refunds.orderId, orders.id))
    .where(eq(orders.userId, user.id));

  const reviewByVoucher = new Map(userReviews.map((r) => [r.voucherId, r]));
  const refundByOrder = new Map(userRefunds.map((r) => [r.refunds.orderId, r.refunds]));

  const enrichedOrders = userOrders.map((ord) => ({
    ...ord,
    vouchers: userVouchers
      .filter((v) => v.orderId === ord.id)
      .map((v) => ({
        ...v,
        review: reviewByVoucher.get(v.id) ?? null,
      })),
    refund: refundByOrder.get(ord.id) ?? null,
  }));

  return NextResponse.json({ orders: enrichedOrders });
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای ثبت سفارش و پرداخت آنلاین ابتدا وارد حساب خود شوید." },
        { status: 401 }
      );
    }

    const body = await req.json();
    // SECURITY: Never read price or discount from client body! Only offerId & quantity.
    const offerId = Number(body.offerId);
    const quantity = Math.floor(Number(body.quantity || 1));

    if (!offerId || quantity < 1 || quantity > 10) {
      return NextResponse.json({ error: "تعداد یا شناسه خدمت نامعتبر است." }, { status: 400 });
    }

    const [offerRow] = await db
      .select({
        offer: offers,
        business: businesses,
      })
      .from(offers)
      .innerJoin(businesses, eq(offers.businessId, businesses.id))
      .where(eq(offers.id, offerId))
      .limit(1);

    if (!offerRow) {
      return NextResponse.json({ error: "آفر مورد نظر یافت نشد." }, { status: 404 });
    }

    const { offer, business } = offerRow;

    if (offer.status !== "active" || business.status !== "approved") {
      return NextResponse.json({ error: "این آفر در حال حاضر غیرفعال است." }, { status: 422 });
    }

    if (quantity > offer.maxPerOrder) {
      return NextResponse.json(
        { error: `حداکثر تعداد مجاز در هر سفارش ${offer.maxPerOrder} عدد است.` },
        { status: 422 }
      );
    }

    if (offer.voucherExpiresAt < new Date()) {
      return NextResponse.json({ error: "مهلت فروش این آفر به پایان رسیده است." }, { status: 410 });
    }

    // Atomic capacity reservation + Order Snapshot + Payment creation inside a DB transaction
    const result = await db.transaction(async (tx) => {
      const reservedRows = await tx
        .update(offers)
        .set({
          capacityReserved: sql`${offers.capacityReserved} + ${quantity}`,
        })
        .where(
          and(
            eq(offers.id, offer.id),
            eq(offers.status, "active"),
            sql`${offers.capacityTotal} - ${offers.capacitySold} - ${offers.capacityReserved} >= ${quantity}`
          )
        )
        .returning();

      if (reservedRows.length === 0) {
        throw new Error("CAPACITY_FULL");
      }

      // Compute immutable snapshot on server
      const unitOriginalPrice = offer.originalPrice;
      const discountPercent = offer.discountPercent;
      const unitPrice = offer.finalPrice;
      const totalAmount = unitPrice * quantity;
      const commissionPercent = business.commissionPercent;
      const commissionAmount = Math.floor((totalAmount * commissionPercent) / 100);
      const businessAmount = totalAmount - commissionAmount;
      const orderNumber = generateOrderNumber();

      const [newOrder] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: user.id,
          offerId: offer.id,
          businessId: business.id,
          quantity,
          unitOriginalPrice,
          discountPercent,
          unitPrice,
          totalAmount,
          commissionPercent,
          commissionAmount,
          businessAmount,
          offerTitle: offer.title,
          businessName: business.name,
          status: "pending_payment",
        })
        .returning();

      const idempotencyKey = `ord-${newOrder.id}-${crypto.randomBytes(4).toString("hex")}`;
      const gwInit = await paymentGateway.initiate({
        orderNumber,
        amount: totalAmount,
        idempotencyKey,
      });

      const [newPayment] = await tx
        .insert(payments)
        .values({
          orderId: newOrder.id,
          gateway: gwInit.gatewayName,
          idempotencyKey,
          gatewayRef: gwInit.gatewayRef,
          amount: totalAmount,
          status: "initiated",
        })
        .returning();

      return {
        order: newOrder,
        payment: newPayment,
        signature: gwInit.signature,
      };
    });

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "ORDER_CREATED",
      entityType: "order",
      entityId: result.order.orderNumber,
      details: `رزرو ${quantity} عدد از «${offer.title}» به مبلغ ${result.order.totalAmount} تومان`,
    });

    return NextResponse.json({
      ok: true,
      orderNumber: result.order.orderNumber,
      paymentId: result.payment.id,
      gatewayUrl: `/payment/gateway/${result.payment.id}?sig=${result.signature}`,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "CAPACITY_FULL") {
      return NextResponse.json(
        { error: "متأسفانه ظرفیت این آفر تکمیل شده است." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "خطا در ثبت سفارش." }, { status: 500 });
  }
}
