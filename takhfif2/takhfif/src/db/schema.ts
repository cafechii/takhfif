import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    mobile: text("mobile").notNull(),
    fullName: text("full_name").notNull(),
    email: text("email"),
    role: text("role").notNull().default("customer"), // customer | business_owner | admin
    status: text("status").notNull().default("active"), // active | blocked
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("users_mobile_idx").on(t.mobile)]
);

export const cities = pgTable(
  "cities",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [uniqueIndex("cities_slug_idx").on(t.slug)]
);

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    iconName: text("icon_name").notNull().default("sparkles"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [uniqueIndex("categories_slug_idx").on(t.slug)]
);

export const businesses = pgTable(
  "businesses",
  {
    id: serial("id").primaryKey(),
    ownerId: integer("owner_id")
      .notNull()
      .references(() => users.id),
    cityId: integer("city_id")
      .notNull()
      .references(() => cities.id),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull(),
    address: text("address").notNull(),
    phone: text("phone").notNull(),
    iban: text("iban").notNull(),
    licenseCode: text("license_code").notNull(),
    status: text("status").notNull().default("pending_review"), // pending_review | approved | rejected | suspended
    rejectReason: text("reject_reason"),
    commissionPercent: integer("commission_percent").notNull().default(15),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("businesses_slug_idx").on(t.slug),
    index("businesses_status_idx").on(t.status),
    index("businesses_owner_idx").on(t.ownerId),
  ]
);

export const offers = pgTable(
  "offers",
  {
    id: serial("id").primaryKey(),
    businessId: integer("business_id")
      .notNull()
      .references(() => businesses.id),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
    cityId: integer("city_id")
      .notNull()
      .references(() => cities.id),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull(),
    terms: text("terms").notNull(),
    imageUrl: text("image_url").notNull(),
    originalPrice: integer("original_price").notNull(), // Toman integer
    discountPercent: integer("discount_percent").notNull(), // 1..95
    finalPrice: integer("final_price").notNull(), // Toman integer
    capacityTotal: integer("capacity_total").notNull(),
    capacitySold: integer("capacity_sold").notNull().default(0),
    capacityReserved: integer("capacity_reserved").notNull().default(0),
    maxPerOrder: integer("max_per_order").notNull().default(4),
    voucherExpiresAt: timestamp("voucher_expires_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("active"), // active | paused | ended
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("offers_slug_idx").on(t.slug),
    index("offers_search_idx").on(t.status, t.cityId, t.categoryId),
    index("offers_business_idx").on(t.businessId),
  ]
);

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    orderNumber: text("order_number").notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    offerId: integer("offer_id")
      .notNull()
      .references(() => offers.id),
    businessId: integer("business_id")
      .notNull()
      .references(() => businesses.id),
    quantity: integer("quantity").notNull(),
    // Immutable Snapshot at purchase time
    unitOriginalPrice: integer("unit_original_price").notNull(),
    discountPercent: integer("discount_percent").notNull(),
    unitPrice: integer("unit_price").notNull(),
    totalAmount: integer("total_amount").notNull(),
    commissionPercent: integer("commission_percent").notNull(),
    commissionAmount: integer("commission_amount").notNull(),
    businessAmount: integer("business_amount").notNull(),
    offerTitle: text("offer_title").notNull(),
    businessName: text("business_name").notNull(),
    status: text("status").notNull().default("pending_payment"), // pending_payment | paid | failed | cancelled | refunded
    cancelReason: text("cancel_reason"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("orders_order_number_idx").on(t.orderNumber),
    index("orders_user_idx").on(t.userId),
    index("orders_business_idx").on(t.businessId),
  ]
);

export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id),
    gateway: text("gateway").notNull().default("sandbox_shetab"),
    idempotencyKey: text("idempotency_key").notNull(),
    gatewayRef: text("gateway_ref").notNull(),
    gatewayTxId: text("gateway_tx_id"),
    amount: integer("amount").notNull(),
    status: text("status").notNull().default("initiated"), // initiated | verified | failed
    cardMasked: text("card_masked"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("payments_idempotency_idx").on(t.idempotencyKey),
    uniqueIndex("payments_gateway_ref_idx").on(t.gatewayRef),
    index("payments_order_idx").on(t.orderId),
  ]
);

export const vouchers = pgTable(
  "vouchers",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id),
    offerId: integer("offer_id")
      .notNull()
      .references(() => offers.id),
    businessId: integer("business_id")
      .notNull()
      .references(() => businesses.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    unitIndex: integer("unit_index").notNull(),
    code: text("code").notNull(),
    status: text("status").notNull().default("active"), // active | redeemed | expired | cancelled
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    redeemedAt: timestamp("redeemed_at", { withTimezone: true }),
    redeemedBy: integer("redeemed_by").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("vouchers_code_idx").on(t.code),
    uniqueIndex("vouchers_order_unit_idx").on(t.orderId, t.unitIndex),
    index("vouchers_user_idx").on(t.userId),
    index("vouchers_business_idx").on(t.businessId, t.status),
  ]
);

export const refunds = pgTable(
  "refunds",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id),
    paymentId: integer("payment_id").references(() => payments.id),
    amount: integer("amount").notNull(),
    reason: text("reason").notNull(),
    status: text("status").notNull().default("succeeded"), // requested | succeeded | rejected
    requestedBy: text("requested_by").notNull().default("customer"), // customer | admin
    gatewayRefundRef: text("gateway_refund_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("refunds_order_idx").on(t.orderId)]
);

export const reviews = pgTable(
  "reviews",
  {
    id: serial("id").primaryKey(),
    voucherId: integer("voucher_id")
      .notNull()
      .references(() => vouchers.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    businessId: integer("business_id")
      .notNull()
      .references(() => businesses.id),
    offerId: integer("offer_id")
      .notNull()
      .references(() => offers.id),
    rating: integer("rating").notNull(), // 1..5
    comment: text("comment").notNull(),
    businessReply: text("business_reply"),
    status: text("status").notNull().default("published"), // published | hidden
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("reviews_voucher_idx").on(t.voucherId),
    index("reviews_offer_idx").on(t.offerId),
    index("reviews_business_idx").on(t.businessId),
  ]
);

export const settlements = pgTable(
  "settlements",
  {
    id: serial("id").primaryKey(),
    businessId: integer("business_id")
      .notNull()
      .references(() => businesses.id),
    grossAmount: integer("gross_amount").notNull(),
    commissionAmount: integer("commission_amount").notNull(),
    netAmount: integer("net_amount").notNull(),
    vouchersCount: integer("vouchers_count").notNull().default(0),
    status: text("status").notNull().default("pending"), // pending | paid
    bankReference: text("bank_reference"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("settlements_business_idx").on(t.businessId, t.status)]
);

export const settlementItems = pgTable(
  "settlement_items",
  {
    id: serial("id").primaryKey(),
    settlementId: integer("settlement_id")
      .notNull()
      .references(() => settlements.id),
    voucherId: integer("voucher_id")
      .notNull()
      .references(() => vouchers.id),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id),
    grossAmount: integer("gross_amount").notNull(),
    commissionAmount: integer("commission_amount").notNull(),
    netAmount: integer("net_amount").notNull(),
  },
  (t) => [uniqueIndex("settlement_items_voucher_idx").on(t.voucherId)]
);

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: serial("id").primaryKey(),
    mobile: text("mobile").notNull(),
    code: text("code").notNull(),
    attempts: integer("attempts").notNull().default(0),
    used: boolean("used").notNull().default(false),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("otp_mobile_idx").on(t.mobile)]
);

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    token: text("token").notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("sessions_token_idx").on(t.token)]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    actorId: integer("actor_id").references(() => users.id),
    actorRole: text("actor_role").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    details: text("details").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)]
);
