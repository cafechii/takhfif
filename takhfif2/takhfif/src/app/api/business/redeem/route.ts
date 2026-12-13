import { NextResponse } from "next/server";
import { db } from "@/db";
import { vouchers, orders, users, businesses } from "@/db/schema";
import { getCurrentUser, logAudit } from "@/lib/auth";
import { maskMobile } from "@/lib/format";
import { eq, and, gt, asc } from "drizzle-orm";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "business_owner" && user.role !== "admin")) {
      return NextResponse.json(
        { error: "فقط کسب‌وکار تأییدشده مجاز به بررسی و ابطال کد است." },
        { status: 403 }
      );
    }

    const [biz] =
      user.role === "admin"
        ? await db.select().from(businesses).orderBy(asc(businesses.id)).limit(1)
        : await db.select().from(businesses).where(eq(businesses.ownerId, user.id)).limit(1);

    if (!biz || biz.status !== "approved") {
      return NextResponse.json(
        { error: "حساب کسب‌وکار شما هنوز تأیید نشده یا معلق است." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const rawCode = String(body.code || "")
      .trim()
      .toUpperCase();
    const mode = body.mode === "redeem" ? "redeem" : "lookup";

    if (rawCode.length < 6) {
      return NextResponse.json({ error: "کد تخفیف واردشده نامعتبر است." }, { status: 400 });
    }

    const rows = await db
      .select({
        voucher: vouchers,
        order: orders,
        customerName: users.fullName,
        customerMobile: users.mobile,
      })
      .from(vouchers)
      .innerJoin(orders, eq(vouchers.orderId, orders.id))
      .innerJoin(users, eq(vouchers.userId, users.id))
      .where(eq(vouchers.code, rawCode))
      .limit(1);

    const found = rows[0];
    if (!found) {
      return NextResponse.json(
        { error: "کد تخفیف نامعتبر است و در سامانه وجود ندارد." },
        { status: 404 }
      );
    }

    // Ownership check: Business A cannot redeem Business B's voucher!
    if (user.role !== "admin" && found.voucher.businessId !== biz.id) {
      return NextResponse.json(
        { error: "این کد متعلق به کسب‌وکار دیگری است و در مجموعه شما قابل پذیرش نیست." },
        { status: 404 }
      );
    }

    const now = new Date();
    const unitGross = found.order.unitPrice;
    const unitComm = Math.floor((unitGross * found.order.commissionPercent) / 100);
    const unitNet = unitGross - unitComm;

    const detailsPayload = {
      id: found.voucher.id,
      code: found.voucher.code,
      status: found.voucher.expiresAt < now && found.voucher.status === "active"
        ? "expired"
        : found.voucher.status,
      offerTitle: found.order.offerTitle,
      businessName: found.order.businessName,
      customerName: found.customerName,
      customerMobileMasked: maskMobile(found.customerMobile),
      unitPrice: unitGross,
      commissionPercent: found.order.commissionPercent,
      businessNetShare: unitNet,
      expiresAt: found.voucher.expiresAt,
      redeemedAt: found.voucher.redeemedAt,
    };

    if (found.voucher.status === "redeemed") {
      return NextResponse.json(
        {
          ok: false,
          codeState: "already_redeemed",
          error: "این کد یک‌بارمصرف قبلاً استفاده و ابطال شده است!",
          voucher: detailsPayload,
        },
        { status: 409 }
      );
    }

    if (found.voucher.status === "cancelled") {
      return NextResponse.json(
        {
          ok: false,
          codeState: "cancelled",
          error: "این کد به دلیل لغو سفارش و بازگشت وجه باطل شده است.",
          voucher: detailsPayload,
        },
        { status: 409 }
      );
    }

    if (found.voucher.status === "expired" || found.voucher.expiresAt < now) {
      return NextResponse.json(
        {
          ok: false,
          codeState: "expired",
          error: "تاریخ اعتبار این کد تخفیف به پایان رسیده است.",
          voucher: detailsPayload,
        },
        { status: 410 }
      );
    }

    if (mode === "lookup") {
      return NextResponse.json({
        ok: true,
        codeState: "active",
        message: "کد معتبر و آماده ارائه خدمت است.",
        voucher: detailsPayload,
      });
    }

    // ATOMIC SINGLE-USE REDEMPTION: Prevent concurrent race condition
    const updatedRows = await db
      .update(vouchers)
      .set({
        status: "redeemed",
        redeemedAt: now,
        redeemedBy: user.id,
      })
      .where(
        and(
          eq(vouchers.id, found.voucher.id),
          eq(vouchers.status, "active"),
          gt(vouchers.expiresAt, now)
        )
      )
      .returning();

    if (updatedRows.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          codeState: "already_redeemed",
          error: "این کد در همین لحظه استفاده شد (جلوگیری از مصرف همزمان).",
          voucher: detailsPayload,
        },
        { status: 409 }
      );
    }

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "VOUCHER_REDEEMED",
      entityType: "voucher",
      entityId: found.voucher.id,
      details: `تأیید کد مشتری (${found.customerName}) برای «${found.order.offerTitle}» — سهم کسب‌وکار: ${unitNet} تومان`,
    });

    return NextResponse.json({
      ok: true,
      codeState: "redeemed_now",
      message: "کد با موفقیت تأیید شد! سهم کسب‌وکار در لیست تسویه‌حساب ثبت گردید.",
      voucher: {
        ...detailsPayload,
        status: "redeemed",
        redeemedAt: now,
      },
    });
  } catch {
    return NextResponse.json({ error: "خطا در بررسی کد تخفیف." }, { status: 500 });
  }
}
