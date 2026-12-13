import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  businesses,
  users,
  cities,
  categories,
  orders,
  vouchers,
  settlements,
  settlementItems,
  auditLogs,
  offers,
} from "@/db/schema";
import { getCurrentUser, logAudit } from "@/lib/auth";
import { eq, desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { error: "فقط ادمین پلتفرم به این بخش دسترسی دارد." },
      { status: 403 }
    );
  }

  const [
    allBusinesses,
    allOrders,
    allSettlements,
    settledItems,
    redeemedVouchers,
    recentLogs,
    allOffers,
  ] = await Promise.all([
    db
      .select({
        business: businesses,
        ownerName: users.fullName,
        ownerMobile: users.mobile,
        cityName: cities.name,
        categoryName: categories.name,
      })
      .from(businesses)
      .innerJoin(users, eq(businesses.ownerId, users.id))
      .innerJoin(cities, eq(businesses.cityId, cities.id))
      .innerJoin(categories, eq(businesses.categoryId, categories.id))
      .orderBy(desc(businesses.createdAt)),
    db
      .select({
        order: orders,
        customerName: users.fullName,
        customerMobile: users.mobile,
      })
      .from(orders)
      .innerJoin(users, eq(orders.userId, users.id))
      .orderBy(desc(orders.createdAt)),
    db
      .select({
        settlement: settlements,
        businessName: businesses.name,
        iban: businesses.iban,
      })
      .from(settlements)
      .innerJoin(businesses, eq(settlements.businessId, businesses.id))
      .orderBy(desc(settlements.createdAt)),
    db.select().from(settlementItems),
    db
      .select({
        voucher: vouchers,
        order: orders,
        businessName: businesses.name,
      })
      .from(vouchers)
      .innerJoin(orders, eq(vouchers.orderId, orders.id))
      .innerJoin(businesses, eq(vouchers.businessId, businesses.id))
      .where(eq(vouchers.status, "redeemed")),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(40),
    db.select().from(offers),
  ]);

  const settledVoucherIds = new Set(settledItems.map((i) => i.voucherId));
  const unsettledRedeemed = redeemedVouchers.filter(
    (rv) => !settledVoucherIds.has(rv.voucher.id)
  );

  // Calculate KPIs from paid orders
  let totalGmv = 0;
  let totalCommission = 0;
  for (const row of allOrders) {
    if (row.order.status === "paid") {
      totalGmv += row.order.totalAmount;
      totalCommission += row.order.commissionAmount;
    }
  }

  // Group unsettled redeemed vouchers per business
  const unsettledByBizMap = new Map<
    number,
    { businessId: number; businessName: string; count: number; gross: number; commission: number; net: number }
  >();

  for (const rv of unsettledRedeemed) {
    const unitGross = rv.order.unitPrice;
    const unitComm = Math.floor((unitGross * rv.order.commissionPercent) / 100);
    const unitNet = unitGross - unitComm;
    const prev = unsettledByBizMap.get(rv.voucher.businessId) ?? {
      businessId: rv.voucher.businessId,
      businessName: rv.businessName,
      count: 0,
      gross: 0,
      commission: 0,
      net: 0,
    };
    prev.count += 1;
    prev.gross += unitGross;
    prev.commission += unitComm;
    prev.net += unitNet;
    unsettledByBizMap.set(rv.voucher.businessId, prev);
  }

  return NextResponse.json({
    kpis: {
      totalGmv,
      totalCommission,
      activeOffersCount: allOffers.filter((o) => o.status === "active").length,
      pendingBusinessesCount: allBusinesses.filter(
        (b) => b.business.status === "pending_review"
      ).length,
      unsettledVouchersCount: unsettledRedeemed.length,
    },
    businesses: allBusinesses.map((b) => ({
      ...b.business,
      ownerName: b.ownerName,
      ownerMobile: b.ownerMobile,
      cityName: b.cityName,
      categoryName: b.categoryName,
    })),
    orders: allOrders.map((o) => ({
      ...o.order,
      customerName: o.customerName,
      customerMobile: o.customerMobile,
    })),
    settlements: allSettlements.map((s) => ({
      ...s.settlement,
      businessName: s.businessName,
      iban: s.iban,
    })),
    unsettledPool: Array.from(unsettledByBizMap.values()),
    auditLogs: recentLogs,
  });
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "فقط ادمین مجاز است." }, { status: 403 });
    }

    const body = await req.json();
    const action = String(body.action || "");

    if (
      action === "approve_business" ||
      action === "reject_business" ||
      action === "suspend_business" ||
      action === "update_commission"
    ) {
      const businessId = Number(body.businessId);
      const commissionPercent = body.commissionPercent
        ? Math.min(50, Math.max(1, Math.round(Number(body.commissionPercent))))
        : undefined;
      const rejectReason = String(body.rejectReason || "").trim();

      if (action === "approve_business") {
        await db
          .update(businesses)
          .set({
            status: "approved",
            approvedAt: new Date(),
            rejectReason: null,
            ...(commissionPercent !== undefined ? { commissionPercent } : {}),
          })
          .where(eq(businesses.id, businessId));

        await logAudit({
          actorId: user.id,
          actorRole: "admin",
          action: "BUSINESS_APPROVED",
          entityType: "business",
          entityId: businessId,
          details: `تأیید کسب‌وکار #${businessId} با کمیسیون ${commissionPercent ?? 15}٪`,
        });
      } else if (action === "reject_business") {
        await db
          .update(businesses)
          .set({
            status: "rejected",
            rejectReason: rejectReason || "نقص مدارک ارسالی",
          })
          .where(eq(businesses.id, businessId));

        await logAudit({
          actorId: user.id,
          actorRole: "admin",
          action: "BUSINESS_REJECTED",
          entityType: "business",
          entityId: businessId,
          details: `رد کسب‌وکار #${businessId}: ${rejectReason || "نقص مدارک"}`,
        });
      } else if (action === "suspend_business") {
        await db
          .update(businesses)
          .set({ status: "suspended" })
          .where(eq(businesses.id, businessId));

        await logAudit({
          actorId: user.id,
          actorRole: "admin",
          action: "BUSINESS_SUSPENDED",
          entityType: "business",
          entityId: businessId,
          details: `تعلیق کسب‌وکار #${businessId}`,
        });
      } else if (action === "update_commission" && commissionPercent !== undefined) {
        await db
          .update(businesses)
          .set({ commissionPercent })
          .where(eq(businesses.id, businessId));

        await logAudit({
          actorId: user.id,
          actorRole: "admin",
          action: "COMMISSION_UPDATED",
          entityType: "business",
          entityId: businessId,
          details: `تغییر کمیسیون کسب‌وکار #${businessId} به ${commissionPercent}٪ (فقط برای خریدهای آینده)`,
        });
      }

      return NextResponse.json({ ok: true });
    }

    if (action === "generate_settlements") {
      // Find all redeemed vouchers not yet in settlement_items
      const [allRedeemed, existingItems] = await Promise.all([
        db
          .select({ voucher: vouchers, order: orders })
          .from(vouchers)
          .innerJoin(orders, eq(vouchers.orderId, orders.id))
          .where(eq(vouchers.status, "redeemed")),
        db.select().from(settlementItems),
      ]);

      const settledSet = new Set(existingItems.map((i) => i.voucherId));
      const eligible = allRedeemed.filter((r) => !settledSet.has(r.voucher.id));

      if (eligible.length === 0) {
        return NextResponse.json(
          { error: "هیچ کد تأییدشده تسویه‌نشده‌ای وجود ندارد." },
          { status: 422 }
        );
      }

      // Group by businessId
      const grouped = new Map<number, typeof eligible>();
      for (const item of eligible) {
        const list = grouped.get(item.voucher.businessId) ?? [];
        list.push(item);
        grouped.set(item.voucher.businessId, list);
      }

      let createdCount = 0;
      await db.transaction(async (tx) => {
        for (const [businessId, items] of grouped.entries()) {
          let gross = 0;
          let comm = 0;
          let net = 0;

          const itemPayloads = items.map((it) => {
            const ug = it.order.unitPrice;
            const uc = Math.floor((ug * it.order.commissionPercent) / 100);
            const un = ug - uc;
            gross += ug;
            comm += uc;
            net += un;
            return {
              voucherId: it.voucher.id,
              orderId: it.order.id,
              grossAmount: ug,
              commissionAmount: uc,
              netAmount: un,
            };
          });

          const [newSettlement] = await tx
            .insert(settlements)
            .values({
              businessId,
              grossAmount: gross,
              commissionAmount: comm,
              netAmount: net,
              vouchersCount: items.length,
              status: "pending",
            })
            .returning();

          for (const p of itemPayloads) {
            await tx.insert(settlementItems).values({
              settlementId: newSettlement.id,
              ...p,
            });
          }
          createdCount++;
        }
      });

      await logAudit({
        actorId: user.id,
        actorRole: "admin",
        action: "SETTLEMENTS_GENERATED",
        entityType: "settlement",
        entityId: "batch",
        details: `ایجاد ${createdCount} سند تسویه‌حساب از ${eligible.length} کد مصرف‌شده`,
      });

      return NextResponse.json({ ok: true, createdCount });
    }

    if (action === "mark_settlement_paid") {
      const settlementId = Number(body.settlementId);
      const bankReference = String(body.bankReference || "").trim();

      if (!settlementId || bankReference.length < 4) {
        return NextResponse.json(
          { error: "شماره پیگیری بانکی / شبا را وارد کنید." },
          { status: 400 }
        );
      }

      await db
        .update(settlements)
        .set({
          status: "paid",
          bankReference,
          paidAt: new Date(),
        })
        .where(eq(settlements.id, settlementId));

      await logAudit({
        actorId: user.id,
        actorRole: "admin",
        action: "SETTLEMENT_PAID",
        entityType: "settlement",
        entityId: settlementId,
        details: `ثبت واریز بانکی تسویه #${settlementId} با کد پیگیری ${bankReference}`,
      });

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "عملیات نامعتبر است." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "خطا در اجرای عملیات ادمین." }, { status: 500 });
  }
}
