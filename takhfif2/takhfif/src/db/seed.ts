import { db } from "@/db";
import {
  users,
  cities,
  categories,
  businesses,
  offers,
  orders,
  payments,
  vouchers,
  reviews,
  settlements,
  settlementItems,
  auditLogs,
} from "@/db/schema";
import { count } from "drizzle-orm";

const globalForSeed = globalThis as typeof globalThis & {
  __eyvanSeeded?: boolean;
  __eyvanSeedingPromise?: Promise<void>;
};

export async function ensureSeeded(): Promise<void> {
  if (globalForSeed.__eyvanSeeded) return;
  if (globalForSeed.__eyvanSeedingPromise) {
    return globalForSeed.__eyvanSeedingPromise;
  }

  globalForSeed.__eyvanSeedingPromise = (async () => {
    try {
      const [{ value }] = await db.select({ value: count() }).from(cities);
      if (value > 0) {
        globalForSeed.__eyvanSeeded = true;
        return;
      }

      // 1. Cities
      const insertedCities = await db
        .insert(cities)
        .values([
          { name: "اصفهان", slug: "isfahan", isActive: true },
          { name: "تهران", slug: "tehran", isActive: true },
          { name: "شیراز", slug: "shiraz", isActive: true },
          { name: "مشهد", slug: "mashhad", isActive: true },
          { name: "تبریز", slug: "tabriz", isActive: true },
        ])
        .returning();

      const cityMap = Object.fromEntries(insertedCities.map((c) => [c.slug, c.id]));

      // 2. Categories
      const insertedCategories = await db
        .insert(categories)
        .values([
          { name: "استخر و حمام سنتی", slug: "pool-spa", iconName: "waves", sortOrder: 1 },
          { name: "سالن ماساژ و ریلکسیشن", slug: "massage", iconName: "sparkles", sortOrder: 2 },
          { name: "آرایشگاه و زیبایی", slug: "beauty", iconName: "scissors", sortOrder: 3 },
          { name: "رستوران و شربت‌خانه", slug: "restaurant", iconName: "utensils", sortOrder: 4 },
          { name: "کافه‌گالری و فروشگاه", slug: "cafe-shop", iconName: "coffee", sortOrder: 5 },
          { name: "ورزش و تندرستی", slug: "fitness", iconName: "dumbbell", sortOrder: 6 },
        ])
        .returning();

      const catMap = Object.fromEntries(insertedCategories.map((c) => [c.slug, c.id]));

      // 3. Users
      const [customerUser, bizUser1, bizUser2, bizUserPending, adminUser] = await db
        .insert(users)
        .values([
          {
            mobile: "09121112233",
            fullName: "سارا محمدی",
            email: "sara@example.ir",
            role: "customer",
            status: "active",
          },
          {
            mobile: "09123334455",
            fullName: "امیرحسین کاظمی",
            email: "kazemi@firoozeh-spa.ir",
            role: "business_owner",
            status: "active",
          },
          {
            mobile: "09125556677",
            fullName: "مریم رضایی",
            email: "rezaei@narenjestan.ir",
            role: "business_owner",
            status: "active",
          },
          {
            mobile: "09127778899",
            fullName: "کیارش نادری",
            email: "naderi@mehregan-fit.ir",
            role: "business_owner",
            status: "active",
          },
          {
            mobile: "09120000000",
            fullName: "مدیر ارشد ایوان",
            email: "admin@eyvan-takhfif.ir",
            role: "admin",
            status: "active",
          },
        ])
        .returning();

      const now = new Date();
      const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      const in45Days = new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000);

      // 4. Businesses
      const [bizSpa, bizRest, bizBeauty, bizPending] = await db
        .insert(businesses)
        .values([
          {
            ownerId: bizUser1.id,
            cityId: cityMap["isfahan"],
            categoryId: catMap["pool-spa"],
            name: "حمام سنتی و اسپا فیروزه",
            slug: "firoozeh-royal-spa",
            description:
              "مجموعه آبی، سونای بخار گیاهی، حوضچه آب گرم و اتاق ماساژ با معماری اصیل کاشی‌کاری ایرانی در قلب اصفهان.",
            address: "اصفهان، خیابان چهارباغ عباسی، کوچه باغ فیروزه، پلاک ۱۲",
            phone: "03132248890",
            iban: "IR820560084180001234567890",
            licenseCode: "SENF-1402-88412",
            status: "approved",
            commissionPercent: 15,
            approvedAt: now,
          },
          {
            ownerId: bizUser2.id,
            cityId: cityMap["shiraz"],
            categoryId: catMap["restaurant"],
            name: "رستوران و شربت‌خانه باغ نارنج",
            slug: "bagh-narenj-restaurant",
            description:
              "سرو غذاهای اصیل ایرانی، ته‌چین زعفرانی و عرقیات گیاهی در حیاط پاییزی با حوض فیروزه‌ای.",
            address: "شیراز، خیابان لطفعلی‌خان زند، جنب عمارت نارنج، پلاک ۴",
            phone: "07132229100",
            iban: "IR410120020000009876543210",
            licenseCode: "SENF-1401-55219",
            status: "approved",
            commissionPercent: 12,
            approvedAt: now,
          },
          {
            ownerId: bizUser2.id,
            cityId: cityMap["tehran"],
            categoryId: catMap["beauty"],
            name: "سالن زیبایی و مراقبت پوست زرین",
            slug: "zarin-beauty-lounge",
            description:
              "خدمات تخصصی فیشیال، هیرکات ژورنالی، احیای مو و مراقبت پوست با محصولات ارگانیک.",
            address: "تهران، زعفرانیه، خیابان مقدس اردبیلی، پلاک ۵۸، طبقه ۳",
            phone: "02122667740",
            iban: "IR190620000000203456789123",
            licenseCode: "SENF-1403-30941",
            status: "approved",
            commissionPercent: 15,
            approvedAt: now,
          },
          {
            ownerId: bizUserPending.id,
            cityId: cityMap["tehran"],
            categoryId: catMap["fitness"],
            name: "استودیو پیلاتس و یوگا مهرگان",
            slug: "mehregan-pilates-studio",
            description:
              "کلاس‌های نیمه‌خصوصی پیلاتس دستگاه (ریفورمر) و یوگای آرامش‌بخش با مربیان رسمی فدراسیون.",
            address: "تهران، شهرک غرب، بلوار دادمان، خیابان فخارمقدم، پلاک ۱۹",
            phone: "02188094411",
            iban: "IR550540105580004433221100",
            licenseCode: "SENF-1404-77103",
            status: "pending_review",
            commissionPercent: 15,
          },
        ])
        .returning();

      void bizPending;

      // 5. Offers (6 rich offers)
      const [offerPool, offerMassage, offerRest, offerBeauty, offerCafe, offerFitness] =
        await db
          .insert(offers)
          .values([
            {
              businessId: bizSpa.id,
              categoryId: catMap["pool-spa"],
              cityId: cityMap["isfahan"],
              title: "پکیج VIP استخر، سونای گیاهی و حمام سنتی فیروزه",
              slug: "firoozeh-vip-pool-hammam",
              description:
                "ورودی ۳ ساعته استخر آب گرم، سونای بخار با عصاره بهارنارنج، جکوزی سنگ مرمر و پذیرایی دمنوش زعفران در محیطی آرام و دل‌نشین.",
              terms:
                "قابل استفاده در تمامی روزهای هفته با هماهنگی تلفنی ۲ ساعت قبل • همراه داشتن مایو و کلاه شنا الزامی است • هر کد مخصوص یک نفر و یک‌بار مصرف می‌باشد.",
              imageUrl: "/images/offer-pool.jpg",
              originalPrice: 950000,
              discountPercent: 40,
              finalPrice: 570000,
              capacityTotal: 45,
              capacitySold: 14,
              capacityReserved: 0,
              maxPerOrder: 4,
              voucherExpiresAt: in30Days,
              status: "active",
            },
            {
              businessId: bizSpa.id,
              categoryId: catMap["massage"],
              cityId: cityMap["isfahan"],
              title: "۶۰ دقیقه ماساژ آروماتراپی با روغن بادام شیرین و گل محمدی",
              slug: "firoozeh-aromatherapy-massage",
              description:
                "رفع خستگی عضلانی و آرامش عمیق ذهن با ماساژ سوئدی-ایرانی در اتاق اختصاصی شمع‌آرایی‌شده به همراه دوش آب گرم و چای سفید.",
              terms:
                "ویژه بانوان و آقایان در سانس‌های مجزا • پذیرش فقط با ارائه کد تخفیف ایوان • حضور ۱۵ دقیقه پیش از نوبت الزامی است.",
              imageUrl: "/images/offer-massage.jpg",
              originalPrice: 1400000,
              discountPercent: 35,
              finalPrice: 910000,
              capacityTotal: 30,
              capacitySold: 9,
              capacityReserved: 0,
              maxPerOrder: 3,
              voucherExpiresAt: in45Days,
              status: "active",
            },
            {
              businessId: bizRest.id,
              categoryId: catMap["restaurant"],
              cityId: cityMap["shiraz"],
              title: "سینی دونفره ضیافت ایرانی + شربت بیدمشک و زعفران در باغ نارنج",
              slug: "bagh-narenj-persian-feast",
              description:
                "شامل کباب برگ مخصوص، جوجه زعفرانی، ته‌چین قالبی انار، ماست و موسیر محلی و دو لیوان شربت سنتی کنار حوض کاشی‌کاری.",
              terms:
                "قابل استفاده در وعده ناهار و شام (۱۲ تا ۲۳) • حق سرویس و مالیات بر ارزش افزوده رایگان است • هر کد برای یک سینی کامل دو نفره معتبر است.",
              imageUrl: "/images/offer-restaurant.jpg",
              originalPrice: 1200000,
              discountPercent: 30,
              finalPrice: 840000,
              capacityTotal: 60,
              capacitySold: 22,
              capacityReserved: 0,
              maxPerOrder: 4,
              voucherExpiresAt: in30Days,
              status: "active",
            },
            {
              businessId: bizBeauty.id,
              categoryId: catMap["beauty"],
              cityId: cityMap["tehran"],
              title: "پکیج کامل فیشیال تخصصی، آبرسانی عمیق و ویتامینه پوست صورت",
              slug: "zarin-luxury-facial-care",
              description:
                "پاکسازی ۷ مرحله‌ای با دستگاه هیدرودرمی، ماسک طلای کلاژن‌ساز و سرم هیالورونیک اسید زیر نظر اسکین‌کر تراپیست مجرب.",
              terms:
                "هماهنگی وقت قبلی از طریق شماره تماس مجموعه پس از خرید کد الزامی است • بدون هیچ هزینه جانبی در محل کسب‌وکار.",
              imageUrl: "/images/offer-beauty.jpg",
              originalPrice: 1600000,
              discountPercent: 45,
              finalPrice: 880000,
              capacityTotal: 25,
              capacitySold: 11,
              capacityReserved: 0,
              maxPerOrder: 2,
              voucherExpiresAt: in45Days,
              status: "active",
            },
            {
              businessId: bizRest.id,
              categoryId: catMap["cafe-shop"],
              cityId: cityMap["isfahan"],
              title: "عصرانه ویژه کافه‌گالری اُرسی: لاته زعفران و کیک پسته تازه (۲ نفره)",
              slug: "orosi-cafe-saffron-set",
              description:
                "تجربه یک عصر پاییزی زیر نور پنجره‌های اُرسی رنگی با دو فنجان نوشیدنی گرم تخصصی و دو برش کیک خانگی پسته و هل.",
              terms:
                "همه‌روزه از ساعت ۱۶ الی ۲۲ • امکان استفاده در فضای حیاط و سالن گالری صنایع دستی.",
              imageUrl: "/images/offer-cafe.jpg",
              originalPrice: 480000,
              discountPercent: 35,
              finalPrice: 312000,
              capacityTotal: 80,
              capacitySold: 31,
              capacityReserved: 0,
              maxPerOrder: 5,
              voucherExpiresAt: in30Days,
              status: "active",
            },
            {
              businessId: bizBeauty.id,
              categoryId: catMap["fitness"],
              cityId: cityMap["mashhad"],
              title: "پکیج ۴ جلسه پیلاتس اصلاحی و ریلکسیشن تنفسی با مربی خصوصی",
              slug: "wellness-reformer-pilates-pack",
              description:
                "چهار جلسه ۵۵ دقیقه‌ای تمرینات استاندارد پیلاتس و کشش اصلاحی در محیطی آرام و نورگیر به همراه آنالیز اولیه قامت.",
              terms:
                "مهلت شروع دوره تا ۳۰ روز پس از خرید • مناسب تمامی سطوح از مبتدی تا پیشرفته.",
              imageUrl: "/images/offer-fitness.jpg",
              originalPrice: 2200000,
              discountPercent: 50,
              finalPrice: 1100000,
              capacityTotal: 20,
              capacitySold: 6,
              capacityReserved: 0,
              maxPerOrder: 2,
              voucherExpiresAt: in45Days,
              status: "active",
            },
          ])
          .returning();

      void offerCafe;
      void offerFitness;

      // 6. Seed 3 realistic Orders for Sara so every state is immediately testable:
      // Order A: Active unused voucher at bizSpa (ready to be verified/redeemed in Business Panel!)
      // Order B: Already redeemed voucher at bizSpa (ready to be settled in Admin Panel & already has a review!)
      // Order C: Redeemed & settled voucher at bizRest (shows completed settlement history!)

      const [orderActive, orderRedeemedUnsettled, orderSettled] = await db
        .insert(orders)
        .values([
          {
            orderNumber: "ORD-842190-A1F4",
            userId: customerUser.id,
            offerId: offerPool.id,
            businessId: bizSpa.id,
            quantity: 1,
            unitOriginalPrice: 950000,
            discountPercent: 40,
            unitPrice: 570000,
            totalAmount: 570000,
            commissionPercent: 15,
            commissionAmount: 85500,
            businessAmount: 484500,
            offerTitle: offerPool.title,
            businessName: bizSpa.name,
            status: "paid",
            paidAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
          },
          {
            orderNumber: "ORD-731045-B9C2",
            userId: customerUser.id,
            offerId: offerMassage.id,
            businessId: bizSpa.id,
            quantity: 1,
            unitOriginalPrice: 1400000,
            discountPercent: 35,
            unitPrice: 910000,
            totalAmount: 910000,
            commissionPercent: 15,
            commissionAmount: 136500,
            businessAmount: 773500,
            offerTitle: offerMassage.title,
            businessName: bizSpa.name,
            status: "paid",
            paidAt: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
          },
          {
            orderNumber: "ORD-619820-D4E8",
            userId: customerUser.id,
            offerId: offerRest.id,
            businessId: bizRest.id,
            quantity: 1,
            unitOriginalPrice: 1200000,
            discountPercent: 30,
            unitPrice: 840000,
            totalAmount: 840000,
            commissionPercent: 12,
            commissionAmount: 100800,
            businessAmount: 739200,
            offerTitle: offerRest.title,
            businessName: bizRest.name,
            status: "paid",
            paidAt: new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000),
          },
        ])
        .returning();

      await db.insert(payments).values([
        {
          orderId: orderActive.id,
          gateway: "sandbox_shetab",
          idempotencyKey: "seed-idem-1",
          gatewayRef: "SHTB-SEED0001",
          gatewayTxId: "RRN-99201841",
          amount: 570000,
          status: "verified",
          cardMasked: "۶۰۳۷-۹۹**-****-۴۸۲۱",
          verifiedAt: orderActive.paidAt,
        },
        {
          orderId: orderRedeemedUnsettled.id,
          gateway: "sandbox_shetab",
          idempotencyKey: "seed-idem-2",
          gatewayRef: "SHTB-SEED0002",
          gatewayTxId: "RRN-88140299",
          amount: 910000,
          status: "verified",
          cardMasked: "۶۲۱۹-۸۶**-****-۱۰۳۴",
          verifiedAt: orderRedeemedUnsettled.paidAt,
        },
        {
          orderId: orderSettled.id,
          gateway: "sandbox_shetab",
          idempotencyKey: "seed-idem-3",
          gatewayRef: "SHTB-SEED0003",
          gatewayTxId: "RRN-77412055",
          amount: 840000,
          status: "verified",
          cardMasked: "۶۰۳۷-۹۹**-****-۴۸۲۱",
          verifiedAt: orderSettled.paidAt,
        },
      ]);

      const [voucherActive, voucherRedeemed, voucherSettled] = await db
        .insert(vouchers)
        .values([
          {
            orderId: orderActive.id,
            offerId: offerPool.id,
            businessId: bizSpa.id,
            userId: customerUser.id,
            unitIndex: 1,
            code: "EYV-7F4K-9M2P",
            status: "active",
            expiresAt: in30Days,
          },
          {
            orderId: orderRedeemedUnsettled.id,
            offerId: offerMassage.id,
            businessId: bizSpa.id,
            userId: customerUser.id,
            unitIndex: 1,
            code: "EYV-3H8R-5W9Q",
            status: "redeemed",
            expiresAt: in45Days,
            redeemedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
            redeemedBy: bizUser1.id,
          },
          {
            orderId: orderSettled.id,
            offerId: offerRest.id,
            businessId: bizRest.id,
            userId: customerUser.id,
            unitIndex: 1,
            code: "EYV-6N2X-4B8T",
            status: "redeemed",
            expiresAt: in30Days,
            redeemedAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
            redeemedBy: bizUser2.id,
          },
        ])
        .returning();

      void voucherActive;
      void offerBeauty;

      // Reviews on redeemed vouchers
      await db.insert(reviews).values([
        {
          voucherId: voucherSettled.id,
          userId: customerUser.id,
          businessId: bizRest.id,
          offerId: offerRest.id,
          rating: 5,
          comment:
            "فضای حیاط و حوض کاشی‌کاری فوق‌العاده دلنشین بود و بدون هیچ بحث مالی، کد تخفیف بلافاصله پذیرفته شد. کیفیت کباب و ته‌چین عالی بود!",
          businessReply:
            "سپاس از حضور گرم شما سرکار خانم محمدی؛ مفتخریم میزبان لحظات خوش شما در باغ نارنج بودیم.",
          status: "published",
        },
      ]);

      // Note: voucherRedeemed (EYV-3H8R-5W9Q) intentionally has NO review yet so customer can test submitting a review right away, AND is unsettled so Admin can test generating a settlement batch right away!

      // Historical Paid Settlement for bizRest
      const [paidSettlement] = await db
        .insert(settlements)
        .values([
          {
            businessId: bizRest.id,
            grossAmount: 840000,
            commissionAmount: 100800,
            netAmount: 739200,
            vouchersCount: 1,
            status: "paid",
            bankReference: "SHABA-14041208-994021",
            paidAt: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
          },
        ])
        .returning();

      await db.insert(settlementItems).values({
        settlementId: paidSettlement.id,
        voucherId: voucherSettled.id,
        orderId: orderSettled.id,
        grossAmount: 840000,
        commissionAmount: 100800,
        netAmount: 739200,
      });

      await db.insert(auditLogs).values([
        {
          actorId: adminUser.id,
          actorRole: "admin",
          action: "BUSINESS_APPROVED",
          entityType: "business",
          entityId: String(bizSpa.id),
          details: "تأیید مدارک حمام سنتی و اسپا فیروزه با کمیسیون ۱۵٪",
        },
        {
          actorId: customerUser.id,
          actorRole: "customer",
          action: "PAYMENT_VERIFIED",
          entityType: "order",
          entityId: orderActive.orderNumber,
          details: "تأیید پرداخت ۵۷۰,۰۰۰ تومان و صدور کد یکتای EYV-****-9M2P",
        },
        {
          actorId: bizUser1.id,
          actorRole: "business_owner",
          action: "VOUCHER_REDEEMED",
          entityType: "voucher",
          entityId: String(voucherRedeemed.id),
          details: "تأیید و ابطال کد تخفیف ماساژ آروماتراپی در محل کسب‌وکار",
        },
        {
          actorId: adminUser.id,
          actorRole: "admin",
          action: "SETTLEMENT_PAID",
          entityType: "settlement",
          entityId: String(paidSettlement.id),
          details: "واریز شبا به مبلغ ۷۳۹,۲۰۰ تومان با کد پیگیری SHABA-14041208-994021",
        },
      ]);

      globalForSeed.__eyvanSeeded = true;
    } finally {
      globalForSeed.__eyvanSeedingPromise = undefined;
    }
  })();

  return globalForSeed.__eyvanSeedingPromise;
}
