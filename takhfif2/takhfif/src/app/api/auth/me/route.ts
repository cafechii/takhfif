import { NextResponse } from "next/server";
import { getCurrentUser, destroySessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function DELETE() {
  await destroySessionCookie();
  return NextResponse.json({ ok: true });
}
