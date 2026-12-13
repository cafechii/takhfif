import { NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/db";
import { otpCodes } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { normalizeMobile } from "@/lib/format";
import { and, eq, gt, count } from "drizzle-orm";

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const mobile = normalizeMobile(String(body.mobile || ""));

    if (!/^09\d{9}$/.test(mobile)) {
      return NextResponse.json(
        { error: "شماره موبایل معتبر ۱۱ رقمی با پیش‌شماره ۰۹ وارد کنید." },
        { status: 400 }
      );
    }

    // Rate limit: max 5 requests in last 10 minutes
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);
    const [{ reqCount }] = await db
      .select({ reqCount: count() })
      .from(otpCodes)
      .where(and(eq(otpCodes.mobile, mobile), gt(otpCodes.createdAt, tenMinAgo)));

    if (reqCount >= 5) {
      return NextResponse.json(
        { error: "تعداد درخواست کد بیش از حد مجاز است. لطفاً چند دقیقه صبر کنید." },
        { status: 429 }
      );
    }

    const code = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 3 * 60 * 1000);

    await db.insert(otpCodes).values({
      mobile,
      code,
      expiresAt,
    });

    return NextResponse.json({
      ok: true,
      mobile,
      sandboxOtp: code,
      message: "کد تأیید پیامک شد (در محیط آزمایشی کد در کادر راهنما نمایش داده شده است).",
    });
  } catch {
    return NextResponse.json({ error: "خطا در ارسال کد تأیید." }, { status: 500 });
  }
}
