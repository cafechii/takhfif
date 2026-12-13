import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { createSessionCookie } from "@/lib/auth";
import { eq } from "drizzle-orm";

const ROLE_MOBILES: Record<string, string> = {
  customer: "09121112233",
  business_owner: "09123334455",
  admin: "09120000000",
};

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const targetRole = String(body.role || "customer");
    const mobile = ROLE_MOBILES[targetRole] ?? ROLE_MOBILES.customer;

    const [user] = await db.select().from(users).where(eq(users.mobile, mobile)).limit(1);
    if (!user) {
      return NextResponse.json({ error: "حساب آزمایشی یافت نشد." }, { status: 404 });
    }

    await createSessionCookie(user.id);
    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        fullName: user.fullName,
        role: user.role,
        mobile: user.mobile,
      },
    });
  } catch {
    return NextResponse.json({ error: "خطا در تغییر نقش آزمایشی." }, { status: 500 });
  }
}
