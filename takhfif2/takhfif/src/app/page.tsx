import React from "react";
import { db } from "@/db";
import { offers, businesses, cities, categories, reviews } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { eq, and, desc, asc, sql } from "drizzle-orm";
import MarketplaceClient, { OfferItem } from "@/components/MarketplaceClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSeeded();

  const [allCities, allCategories, rows, ratingAgg] = await Promise.all([
    db.select().from(cities).where(eq(cities.isActive, true)),
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db
      .select({
        offer: offers,
        businessName: businesses.name,
        cityName: cities.name,
        citySlug: cities.slug,
        categoryName: categories.name,
        categorySlug: categories.slug,
      })
      .from(offers)
      .innerJoin(businesses, eq(offers.businessId, businesses.id))
      .innerJoin(cities, eq(offers.cityId, cities.id))
      .innerJoin(categories, eq(offers.categoryId, categories.id))
      .where(and(eq(offers.status, "active"), eq(businesses.status, "approved")))
      .orderBy(desc(offers.capacitySold)),
    db
      .select({
        offerId: reviews.offerId,
        avgRating: sql<number>`coalesce(avg(${reviews.rating}), 0)`,
        reviewCount: sql<number>`count(${reviews.id})`,
      })
      .from(reviews)
      .where(eq(reviews.status, "published"))
      .groupBy(reviews.offerId),
  ]);

  const ratingMap = new Map(
    ratingAgg.map((r) => [
      r.offerId,
      { avgRating: Number(Number(r.avgRating).toFixed(1)), reviewCount: Number(r.reviewCount) },
    ])
  );

  const initialOffers: OfferItem[] = rows.map((r) => {
    const remaining = Math.max(
      0,
      r.offer.capacityTotal - r.offer.capacitySold - r.offer.capacityReserved
    );
    const rInfo = ratingMap.get(r.offer.id) ?? { avgRating: 4.9, reviewCount: 0 };
    return {
      id: r.offer.id,
      title: r.offer.title,
      slug: r.offer.slug,
      description: r.offer.description,
      imageUrl: r.offer.imageUrl,
      originalPrice: r.offer.originalPrice,
      discountPercent: r.offer.discountPercent,
      finalPrice: r.offer.finalPrice,
      capacityTotal: r.offer.capacityTotal,
      capacitySold: r.offer.capacitySold,
      remainingCapacity: remaining,
      voucherExpiresAt: r.offer.voucherExpiresAt.toISOString(),
      businessName: r.businessName,
      cityName: r.cityName,
      citySlug: r.citySlug,
      categoryName: r.categoryName,
      categorySlug: r.categorySlug,
      avgRating: rInfo.avgRating || 4.9,
      reviewCount: rInfo.reviewCount,
    };
  });

  return (
    <MarketplaceClient
      initialOffers={initialOffers}
      cities={allCities}
      categories={allCategories}
    />
  );
}
