import { NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/db";
import {
  businesses,
  offers,
  orders,
  vouchers,
  settlements,
  settlementItems,
  reviews,
  users,
  cities,
  categories,
} from "@/db/schema";
import { getCurrentUser, logAudit } from "@/lib/auth";
import { eq, desc, asc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  const [allCities, allCategories] = await Promise.all([
    db.select().from(cities).where(eq(cities.isActive, true)),
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
  ]);

  if (!user || (user.role !== "business_owner" && user.role !== "admin")) {
    return NextResponse.json(
      {
        authenticated: Boolean(user),
        role: user?.role ?? null,
        cities: allCities,
        categories: allCategories,
        error: "برای دسترسی به پنل کسب‌وکار با حساب کسب‌وکار وارد شوید.",
      },
      { status: 403 }
    );
  }

  // If admin visits business panel, inspect first approved business for convenience
  const bizRows =
    user.role === "admin"
      ? await db.select().from(businesses).orderBy(asc(businesses.id)).limit(1)
      : await db.select().from(businesses).where(eq(businesses.ownerId, user.id)).limit(1);

  const business = bizRows[0] ?? null;
  if (!business) {
    return NextResponse.json({
      business: null,
      cities: allCities,
      categories: allCategories,
    });
  }

  const [bizOffers, bizVouchers, bizSettlements, bizReviews, settledVoucherRows] =
    await Promise.all([
      db
        .select()
        .from(offers)
        .where(eq(offers.businessId, business.id))
        .orderBy(desc(offers.createdAt)),
      db
        .select({
          voucher: vouchers,
          order: orders,
          customerName: users.fullName,
          customerMobile: users.mobile,
        })
        .from(vouchers)
        .innerJoin(orders, eq(vouchers.orderId, orders.id))
        .innerJoin(users, eq(vouchers.userId, users.id))
        .where(eq(vouchers.businessId, business.id))
        .orderBy(desc(vouchers.createdAt)),
      db
        .select()
        .from(settlements)
        .where(eq(settlements.businessId, business.id))
        .orderBy(desc(settlements.createdAt)),
      db
        .select({
          review: reviews,
          customerName: users.fullName,
          offerTitle: offers.title,
        })
        .from(reviews)
        .innerJoin(users, eq(reviews.userId, users.id))
        .innerJoin(offers, eq(reviews.offerId, offers.id))
        .where(eq(reviews.businessId, business.id))
        .orderBy(desc(reviews.createdAt)),
      db.select({ voucherId: settlementItems.voucherId }).from(settlementItems),
    ]);

  const settledSet = new Set(settledVoucherRows.map((s) => s.voucherId));

  let activeCount = 0;
  let redeemedCount = 0;
  let unsettledNetAmount = 0;
  let totalNetEarned = 0;

  const formattedVouchers = bizVouchers.map((row) => {
    const unitGross = row.order.unitPrice;
    const unitComm = Math.floor((unitGross * row.order.commissionPercent) / 100);
    const unitNet = unitGross - unitComm;
    const isSettled = settledSet.has(row.voucher.id);

    if (row.voucher.status === "active") activeCount++;
    if (row.voucher.status === "redeemed") {
      redeemedCount++;
      totalNetEarned += unitNet;
      if (!isSettled) unsettledNetAmount += unitNet;
    }

    return {
      id: row.voucher.id,
      code: row.voucher.status === "active" ? row.voucher.code : row.voucher.code,
      status: row.voucher.status,
      expiresAt: row.voucher.expiresAt,
      redeemedAt: row.voucher.redeemedAt,
      offerTitle: row.order.offerTitle,
      orderNumber: row.order.orderNumber,
      customerName: row.customerName,
      unitGross,
      commissionPercent: row.order.commissionPercent,
      unitComm,
      unitNet,
      isSettled,
    };
  });

  return NextResponse.json({
    business,
    stats: {
      offersCount: bizOffers.length,
      activeVouchersCount: activeCount,
      redeemedVouchersCount: redeemedCount,
      unsettledNetAmount,
      totalNetEarned,
    },
    offers: bizOffers,
    vouchers: formattedVouchers,
    settlements: bizSettlements,
    reviews: bizReviews.map((r) => ({
      ...r.review,
      customerName: r.customerName,
      offerTitle: r.offerTitle,
    })),
    cities: allCities,
    categories: allCategories,
  });
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "ابتدا وارد حساب خود شوید." }, { status: 401 });
    }

    const body = await req.json();
    const action = String(body.action || "create_offer");

    if (action === "register_business") {
      const name = String(body.name || "").trim();
      const cityId = Number(body.cityId);
      const categoryId = Number(body.categoryId);
      const address = String(body.address || "").trim();
      const phone = String(body.phone || "").trim();
      const iban = String(body.iban || "").trim().toUpperCase();
      const licenseCode = String(body.licenseCode || "").trim();
      const description = String(body.description || "").trim();

      if (!name || !cityId || !categoryId || !address || iban.length < 10) {
        return NextResponse.json(
          { error: "لطفاً نام کسب‌وکار، شهر، دسته، آدرس و شماره شبا را کامل وارد کنید." },
          { status: 400 }
        );
      }

      const slug = `biz-${crypto.randomBytes(4).toString("hex")}`;
      const [createdBiz] = await db
        .insert(businesses)
        .values({
          ownerId: user.id,
          cityId,
          categoryId,
          name,
          slug,
          description: description || "ارائه‌دهنده خدمات محلی با تخفیف ویژه در ایوان.",
          address,
          phone: phone || user.mobile,
          iban,
          licenseCode: licenseCode || "SENF-PENDING",
          status: "pending_review",
          commissionPercent: 15,
        })
        .returning();

      if (user.role === "customer") {
        await db.update(users).set({ role: "business_owner" }).where(eq(users.id, user.id));
      }

      await logAudit({
        actorId: user.id,
        actorRole: "business_owner",
        action: "BUSINESS_REGISTERED",
        entityType: "business",
        entityId: createdBiz.id,
        details: `ثبت‌نام کسب‌وکار جدید «${name}» در انتظار تأیید ادمین`,
      });

      return NextResponse.json({ ok: true, business: createdBiz });
    }

    // Create Offer
    const [biz] =
      user.role === "admin"
        ? await db.select().from(businesses).orderBy(asc(businesses.id)).limit(1)
        : await db.select().from(businesses).where(eq(businesses.ownerId, user.id)).limit(1);

    if (!biz || biz.status !== "approved") {
      return NextResponse.json(
        { error: "فقط کسب‌وکارهای تأییدشده مجاز به انتشار آفر هستند." },
        { status: 403 }
      );
    }

    const title = String(body.title || "").trim();
    const categoryId = Number(body.categoryId || biz.categoryId);
    const originalPrice = Math.round(Number(body.originalPrice || 0));
    const discountPercent = Math.min(90, Math.max(5, Math.round(Number(body.discountPercent || 30))));
    const capacityTotal = Math.max(1, Math.round(Number(body.capacityTotal || 20)));
    const daysValid = Math.max(3, Math.round(Number(body.daysValid || 30)));
    const description = String(body.description || "").trim();
    const terms = String(body.terms || "").trim();
    const imageUrl = String(body.imageUrl || "/images/offer-pool.jpg");

    if (!title || originalPrice < 50000) {
      return NextResponse.json(
        { error: "عنوان آفر و قیمت اصلی (حداقل ۵۰,۰۰۰ تومان) الزامی است." },
        { status: 400 }
      );
    }

    const finalPrice = Math.round((originalPrice * (100 - discountPercent)) / 100);
    const slug = `offer-${crypto.randomBytes(4).toString("hex")}`;
    const voucherExpiresAt = new Date(Date.now() + daysValid * 24 * 60 * 60 * 1000);

    const [createdOffer] = await db
      .insert(offers)
      .values({
        businessId: biz.id,
        categoryId,
        cityId: biz.cityId,
        title,
        slug,
        description: description || "پکیج خدماتی ویژه اعضای ایوان تخفیف.",
        terms: terms || "هماهنگی تلفنی پیش از مراجعه • هر کد مخصوص یک نفر و یک‌بار مصرف.",
        imageUrl,
        originalPrice,
        discountPercent,
        finalPrice,
        capacityTotal,
        capacitySold: 0,
        capacityReserved: 0,
        maxPerOrder: 4,
        voucherExpiresAt,
        status: "active",
      })
      .returning();

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "OFFER_CREATED",
      entityType: "offer",
      entityId: createdOffer.id,
      details: `انتشار آفر جدید «${title}» با ${discountPercent}٪ تخفیف`,
    });

    return NextResponse.json({ ok: true, offer: createdOffer });
  } catch {
    return NextResponse.json({ error: "خطا در ثبت اطلاعات کسب‌وکار." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || (user.role !== "business_owner" && user.role !== "admin")) {
      return NextResponse.json({ error: "عدم دسترسی" }, { status: 403 });
    }

    const body = await req.json();

    if (body.action === "reply_review") {
      const reviewId = Number(body.reviewId);
      const reply = String(body.reply || "").trim();
      if (!reviewId || !reply) {
        return NextResponse.json({ error: "متن پاسخ خالی است." }, { status: 400 });
      }
      await db.update(reviews).set({ businessReply: reply }).where(eq(reviews.id, reviewId));
      return NextResponse.json({ ok: true });
    }

    // Toggle status or update price/discount of an offer
    const offerId = Number(body.offerId);
    const [existingOffer] = await db
      .select()
      .from(offers)
      .where(eq(offers.id, offerId))
      .limit(1);

    if (!existingOffer) {
      return NextResponse.json({ error: "آفر یافت نشد." }, { status: 404 });
    }

    if (user.role !== "admin" && existingOffer.businessId !== user.businessId) {
      return NextResponse.json({ error: "آفر یافت نشد." }, { status: 404 });
    }

    const nextStatus = body.status
      ? String(body.status)
      : existingOffer.status;
    const nextOriginalPrice = body.originalPrice
      ? Math.max(50000, Math.round(Number(body.originalPrice)))
      : existingOffer.originalPrice;
    const nextDiscount = body.discountPercent
      ? Math.min(90, Math.max(5, Math.round(Number(body.discountPercent))))
      : existingOffer.discountPercent;
    const nextFinalPrice = Math.round((nextOriginalPrice * (100 - nextDiscount)) / 100);

    await db
      .update(offers)
      .set({
        status: nextStatus,
        originalPrice: nextOriginalPrice,
        discountPercent: nextDiscount,
        finalPrice: nextFinalPrice,
      })
      .where(eq(offers.id, offerId));

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "OFFER_UPDATED",
      entityType: "offer",
      entityId: offerId,
      details: `ویرایش آفر #${offerId} (قیمت جدید: ${nextFinalPrice} تومان — بدون اثر روی snapshot سفارش‌های قبلی)`,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "خطا در ویرایش آفر." }, { status: 500 });
  }
}
