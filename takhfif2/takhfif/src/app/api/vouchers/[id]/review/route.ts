import { NextResponse } from "next/server";
import { db } from "@/db";
import { vouchers, reviews } from "@/db/schema";
import { getCurrentUser, logAudit } from "@/lib/auth";
import { eq } from "drizzle-orm";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "ابتدا وارد شوید." }, { status: 401 });
    }

    const { id } = await context.params;
    const voucherId = Number(id);
    const body = await req.json();
    const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating || 5))));
    const comment = String(body.comment || "").trim();

    if (comment.length < 5) {
      return NextResponse.json(
        { error: "لطفاً متن نظر خود را حداقل در ۵ کاراکتر بنویسید." },
        { status: 400 }
      );
    }

    const [voucher] = await db
      .select()
      .from(vouchers)
      .where(eq(vouchers.id, voucherId))
      .limit(1);

    if (!voucher || voucher.userId !== user.id) {
      return NextResponse.json({ error: "کد تخفیف یافت نشد." }, { status: 404 });
    }

    if (voucher.status !== "redeemed") {
      return NextResponse.json(
        { error: "ثبت نظر فقط پس از مراجعه به کسب‌وکار و استفاده از خدمت امکان‌پذیر است." },
        { status: 422 }
      );
    }

    const existing = await db
      .select()
      .from(reviews)
      .where(eq(reviews.voucherId, voucherId))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "قبلاً برای این خرید نظر ثبت کرده‌اید." },
        { status: 409 }
      );
    }

    const [created] = await db
      .insert(reviews)
      .values({
        voucherId: voucher.id,
        userId: user.id,
        businessId: voucher.businessId,
        offerId: voucher.offerId,
        rating,
        comment,
        status: "published",
      })
      .returning();

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "REVIEW_CREATED",
      entityType: "review",
      entityId: created.id,
      details: `ثبت امتیاز ${rating} از ۵ برای کد تخفیف #${voucher.id}`,
    });

    return NextResponse.json({ ok: true, review: created });
  } catch {
    return NextResponse.json({ error: "خطا در ثبت نظر." }, { status: 500 });
  }
}
