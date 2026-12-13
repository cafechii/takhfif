import crypto from "crypto";
import { cookies } from "next/headers";
import { db } from "@/db";
import { sessions, users, businesses, auditLogs } from "@/db/schema";
import { eq, and, gt } from "drizzle-orm";
import { ensureSeeded } from "@/db/seed";

export const SESSION_COOKIE_NAME = "eyvan_session";

export interface AuthenticatedUser {
  id: number;
  mobile: string;
  fullName: string;
  email: string | null;
  role: "customer" | "business_owner" | "admin";
  status: string;
  businessId?: number;
  businessName?: string;
  businessStatus?: string;
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  await ensureSeeded();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const now = new Date();
  const rows = await db
    .select({
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.token, token), gt(sessions.expiresAt, now)))
    .limit(1);

  if (rows.length === 0) return null;
  const u = rows[0].user;
  if (u.status === "blocked") return null;

  let businessId: number | undefined;
  let businessName: string | undefined;
  let businessStatus: string | undefined;

  if (u.role === "business_owner") {
    const bizRows = await db
      .select()
      .from(businesses)
      .where(eq(businesses.ownerId, u.id))
      .limit(1);
    if (bizRows[0]) {
      businessId = bizRows[0].id;
      businessName = bizRows[0].name;
      businessStatus = bizRows[0].status;
    }
  }

  return {
    id: u.id,
    mobile: u.mobile,
    fullName: u.fullName,
    email: u.email,
    role: u.role as AuthenticatedUser["role"],
    status: u.status,
    businessId,
    businessName,
    businessStatus,
  };
}

export async function createSessionCookie(userId: number): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14 days
  await db.insert(sessions).values({
    token,
    userId,
    expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return token;
}

export async function destroySessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.token, token));
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function logAudit(params: {
  actorId: number | null;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | number;
  details: string;
}) {
  await db.insert(auditLogs).values({
    actorId: params.actorId,
    actorRole: params.actorRole,
    action: params.action,
    entityType: params.entityType,
    entityId: String(params.entityId),
    details: params.details,
  });
}
