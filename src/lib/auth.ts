import { randomBytes, createHash, timingSafeEqual } from "node:crypto";

import { Admin, AdminRole } from "@prisma/client";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { CSRF_COOKIE_NAME, CSRF_FIELD_NAME, CSRF_HEADER_NAME, SESSION_COOKIE_NAME } from "@/lib/constants";
import { hashPassword as hashPasswordValue, verifyPassword as verifyPasswordValue } from "@/lib/passwords";
import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/utils";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12;
const SESSION_TOUCH_INTERVAL_MS = 1000 * 60 * 5;
const LOGIN_THROTTLE_WINDOW_MS = 1000 * 60 * 15;
const LOGIN_THROTTLE_MAX_FAILURES = 5;
const LOGIN_THROTTLE_LOCK_MS = 1000 * 60 * 15;
const PASSWORD_RESET_MAX_AGE_MS = 1000 * 60 * 60;

function hashToken(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function generateSecurityToken() {
  return randomBytes(48).toString("base64url");
}

function buildThrottleKey(email: string, ipAddress: string | null) {
  return `${normalizeEmail(email)}|${ipAddress ?? "unknown"}`;
}

export function getClientIpAddress(headers: Headers) {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || null;
  }

  const realIp = headers.get("x-real-ip");
  return realIp?.trim() || null;
}

export function getRequestUserAgent(headers: Headers) {
  return headers.get("user-agent")?.trim() || null;
}

export async function hashPassword(password: string) {
  return hashPasswordValue(password);
}

export async function verifyPassword(password: string, hash: string) {
  return verifyPasswordValue(password, hash);
}

export async function authenticateAdmin(email: string, password: string) {
  const normalizedEmail = normalizeEmail(email);
  const admin = await prisma.admin.findUnique({
    where: { email: normalizedEmail },
  });

  if (!admin || !admin.isActive) {
    throw new Error("Invalid email or password.");
  }

  const valid = await verifyPassword(password, admin.passwordHash);

  if (!valid) {
    throw new Error("Invalid email or password.");
  }

  return admin;
}

export async function assertAdminLoginAllowed(email: string, ipAddress: string | null) {
  const throttleKey = buildThrottleKey(email, ipAddress);
  const record = await prisma.adminLoginThrottle.findUnique({
    where: { key: throttleKey },
  });

  if (record?.lockedUntil && record.lockedUntil > new Date()) {
    throw new Error("Too many failed login attempts. Please try again later.");
  }
}

export async function registerFailedAdminLogin(email: string, ipAddress: string | null) {
  const throttleKey = buildThrottleKey(email, ipAddress);
  const now = new Date();
  const record = await prisma.adminLoginThrottle.findUnique({
    where: { key: throttleKey },
  });

  if (!record) {
    await prisma.adminLoginThrottle.create({
      data: {
        key: throttleKey,
        failedCount: 1,
        windowStartedAt: now,
        lastAttemptAt: now,
      },
    });
    return;
  }

  const sameWindow = now.getTime() - record.windowStartedAt.getTime() <= LOGIN_THROTTLE_WINDOW_MS;
  const failedCount = sameWindow ? record.failedCount + 1 : 1;
  const shouldLock = failedCount >= LOGIN_THROTTLE_MAX_FAILURES;

  await prisma.adminLoginThrottle.update({
    where: { key: throttleKey },
    data: {
      failedCount,
      windowStartedAt: sameWindow ? record.windowStartedAt : now,
      lastAttemptAt: now,
      lockedUntil: shouldLock ? new Date(now.getTime() + LOGIN_THROTTLE_LOCK_MS) : null,
    },
  });
}

export async function clearAdminLoginThrottle(email: string, ipAddress: string | null) {
  const throttleKey = buildThrottleKey(email, ipAddress);
  await prisma.adminLoginThrottle.deleteMany({
    where: { key: throttleKey },
  });
}

export async function issueAdminSession(params: {
  admin: Pick<Admin, "id" | "email" | "role">;
  ipAddress: string | null;
  userAgent: string | null;
}) {
  const sessionToken = generateSecurityToken();
  const tokenHash = hashToken(sessionToken);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.adminSession.updateMany({
      where: {
        adminId: params.admin.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: {
        revokedAt: new Date(),
      },
    });

    await tx.adminSession.create({
      data: {
        adminId: params.admin.id,
        tokenHash,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        expiresAt,
      },
    });
  });

  await setSessionCookie(sessionToken);
  await setCsrfCookie(generateSecurityToken());
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(CSRF_COOKIE_NAME);
}

export async function revokeSessionToken(token: string | null | undefined) {
  if (!token) {
    return;
  }

  await prisma.adminSession.updateMany({
    where: {
      tokenHash: hashToken(token),
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

export async function revokeAdminSessions(adminId: string) {
  await prisma.adminSession.updateMany({
    where: {
      adminId,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

export async function createAdminPasswordResetToken(adminId: string) {
  const token = generateSecurityToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_MAX_AGE_MS);

  await prisma.$transaction(async (tx) => {
    await tx.adminPasswordResetToken.updateMany({
      where: {
        adminId,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: {
        usedAt: new Date(),
      },
    });

    await tx.adminPasswordResetToken.create({
      data: {
        adminId,
        tokenHash,
        expiresAt,
      },
    });
  });

  return { token, expiresAt };
}

export async function setCsrfCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

function safeTokenEquals(left: string | null | undefined, right: string | null | undefined) {
  if (!left || !right) {
    return false;
  }

  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export function assertCsrfTokenPair(cookieToken: string | null | undefined, submittedToken: string | null | undefined) {
  if (!safeTokenEquals(cookieToken, submittedToken)) {
    throw new Error("Invalid CSRF token.");
  }
}

export async function getCurrentCsrfToken() {
  const cookieStore = await cookies();
  const headerStore = await headers();
  return cookieStore.get(CSRF_COOKIE_NAME)?.value ?? headerStore.get(CSRF_HEADER_NAME) ?? "";
}

export async function assertServerActionCsrfToken(formData: FormData) {
  const cookieStore = await cookies();
  const headerStore = await headers();
  assertCsrfTokenPair(
    cookieStore.get(CSRF_COOKIE_NAME)?.value ?? headerStore.get(CSRF_HEADER_NAME),
    String(formData.get(CSRF_FIELD_NAME) ?? ""),
  );
}

export function getSubmittedCsrfToken(request: Request) {
  return request.headers.get(CSRF_HEADER_NAME);
}

export async function getAdminPasswordResetTokenRecord(token: string) {
  return prisma.adminPasswordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { admin: true },
  });
}

export async function consumeAdminPasswordResetToken(token: string, password: string) {
  const record = await getAdminPasswordResetTokenRecord(token);

  if (!record || record.usedAt || record.expiresAt <= new Date() || !record.admin.isActive) {
    throw new Error("This password reset link is invalid or has expired.");
  }

  const passwordHash = await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    await tx.admin.update({
      where: { id: record.adminId },
      data: { passwordHash },
    });

    await tx.adminPasswordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
  });

  await revokeAdminSessions(record.adminId);
  return record.admin;
}

export async function getCurrentAdminSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const session = await prisma.adminSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      admin: true,
    },
  });

  if (!session || session.revokedAt || session.expiresAt <= new Date() || !session.admin.isActive) {
    return null;
  }

  if (Date.now() - session.lastSeenAt.getTime() > SESSION_TOUCH_INTERVAL_MS) {
    await prisma.adminSession.update({
      where: { id: session.id },
      data: {
        lastSeenAt: new Date(),
      },
    });
  }

  return session;
}

export async function getCurrentAdmin() {
  const session = await getCurrentAdminSession();
  return session?.admin ?? null;
}

export async function requireAdmin() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return admin;
}

export async function requireAdminRole(role: AdminRole) {
  const admin = await requireAdmin();

  if (admin.role !== role) {
    redirect("/admin");
  }

  return admin;
}
