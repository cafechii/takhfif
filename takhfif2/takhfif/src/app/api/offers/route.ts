import { NextResponse } from "next/server";
import { db } from "@/db";
import { offers, businesses, cities, categories, reviews } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { eq, and, ilike, or, desc, asc, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await ensureSeeded();
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const citySlug = searchParams.get("city") || "";
  const categorySlug = searchParams.get("category") || "";
  const sort = searchParams.get("sort") || "popular";

  const [allCities, allCategories] = await Promise.all([
    db.select().from(cities).where(eq(cities.isActive, true)),
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
  ]);

  const conditions = [
    eq(offers.status, "active"),
    eq(businesses.status, "approved"),
  ];

  if (citySlug && citySlug !== "all") {
    const foundCity = allCities.find((c) => c.slug === citySlug);
    if (foundCity) conditions.push(eq(offers.cityId, foundCity.id));
  }

  if (categorySlug && categorySlug !== "all") {
    const foundCat = allCategories.find((c) => c.slug === categorySlug);
    if (foundCat) conditions.push(eq(offers.categoryId, foundCat.id));
  }

  if (q) {
    conditions.push(
      or(
        ilike(offers.title, `%${q}%`),
        ilike(offers.description, `%${q}%`),
        ilike(businesses.name, `%${q}%`)
      )!
    );
  }

  const orderByClause =
    sort === "discount_desc"
      ? desc(offers.discountPercent)
      : sort === "price_asc"
      ? asc(offers.finalPrice)
      : sort === "price_desc"
      ? desc(offers.finalPrice)
      : desc(offers.capacitySold);

  const rows = await db
    .select({
      offer: offers,
      businessName: businesses.name,
      businessSlug: businesses.slug,
      businessAddress: businesses.address,
      cityName: cities.name,
      citySlug: cities.slug,
      categoryName: categories.name,
      categorySlug: categories.slug,
    })
    .from(offers)
    .innerJoin(businesses, eq(offers.businessId, businesses.id))
    .innerJoin(cities, eq(offers.cityId, cities.id))
    .innerJoin(categories, eq(offers.categoryId, categories.id))
    .where(and(...conditions))
    .orderBy(orderByClause);

  // Aggregate average ratings
  const ratingAgg = await db
    .select({
      offerId: reviews.offerId,
      avgRating: sql<number>`coalesce(avg(${reviews.rating}), 0)`,
      reviewCount: sql<number>`count(${reviews.id})`,
    })
    .from(reviews)
    .where(eq(reviews.status, "published"))
    .groupBy(reviews.offerId);

  const ratingMap = new Map(
    ratingAgg.map((r) => [
      r.offerId,
      { avgRating: Number(Number(r.avgRating).toFixed(1)), reviewCount: Number(r.reviewCount) },
    ])
  );

  const items = rows.map((r) => {
    const remaining = Math.max(
      0,
      r.offer.capacityTotal - r.offer.capacitySold - r.offer.capacityReserved
    );
    const rInfo = ratingMap.get(r.offer.id) ?? { avgRating: 4.8, reviewCount: 0 };
    return {
      ...r.offer,
      remainingCapacity: remaining,
      businessName: r.businessName,
      businessSlug: r.businessSlug,
      businessAddress: r.businessAddress,
      cityName: r.cityName,
      citySlug: r.citySlug,
      categoryName: r.categoryName,
      categorySlug: r.categorySlug,
      avgRating: rInfo.avgRating,
      reviewCount: rInfo.reviewCount,
    };
  });

  return NextResponse.json({
    offers: items,
    cities: allCities,
    categories: allCategories,
  });
}
