import { NextResponse } from "next/server";
import { db } from "@/db";
import { otpCodes, users } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { normalizeMobile } from "@/lib/format";
import { createSessionCookie, logAudit } from "@/lib/auth";
import { and, eq, desc } from "drizzle-orm";

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const mobile = normalizeMobile(String(body.mobile || ""));
    const rawCode = String(body.code || "")
      .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
      .trim();
    const fullName = String(body.fullName || "").trim();

    if (!/^09\d{9}$/.test(mobile) || !/^\d{6}$/.test(rawCode)) {
      return NextResponse.json(
        { error: "شماره موبایل یا کد ۶ رقمی نامعتبر است." },
        { status: 400 }
      );
    }

    const latestRows = await db
      .select()
      .from(otpCodes)
      .where(and(eq(otpCodes.mobile, mobile), eq(otpCodes.used, false)))
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    const otp = latestRows[0];
    if (!otp || otp.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "کد تأیید منقضی شده یا یافت نشد. دوباره درخواست دهید." },
        { status: 400 }
      );
    }

    if (otp.attempts >= 5) {
      return NextResponse.json(
        { error: "تعداد تلاش‌های اشتباه بیش از حد مجاز بود. کد جدید دریافت کنید." },
        { status: 429 }
      );
    }

    if (otp.code !== rawCode) {
      await db
        .update(otpCodes)
        .set({ attempts: otp.attempts + 1 })
        .where(eq(otpCodes.id, otp.id));
      return NextResponse.json({ error: "کد واردشده نادرست است." }, { status: 400 });
    }

    await db.update(otpCodes).set({ used: true }).where(eq(otpCodes.id, otp.id));

    let existingUsers = await db
      .select()
      .from(users)
      .where(eq(users.mobile, mobile))
      .limit(1);

    let user = existingUsers[0];
    if (!user) {
      const [created] = await db
        .insert(users)
        .values({
          mobile,
          fullName: fullName || `کاربر ${mobile.slice(-4)}`,
          role: "customer",
          status: "active",
        })
        .returning();
      user = created;
      existingUsers = [created];
    }

    if (user.status === "blocked") {
      return NextResponse.json({ error: "این حساب کاربری مسدود شده است." }, { status: 403 });
    }

    await createSessionCookie(user.id);
    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "USER_LOGIN_OTP",
      entityType: "user",
      entityId: user.id,
      details: `ورود موفق با OTP برای شماره ${mobile}`,
    });

    return NextResponse.json({ ok: true, role: user.role, fullName: user.fullName });
  } catch {
    return NextResponse.json({ error: "خطا در تأیید کد ورود." }, { status: 500 });
  }
}
