import { NextResponse, type NextRequest } from "next/server";

import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "@/lib/constants";

function getTrustedOrigin() {
  return new URL(process.env.APP_BASE_URL ?? "http://localhost:3002").origin;
}

function isAdminWriteRequest(request: NextRequest) {
  if (!request.nextUrl.pathname.startsWith("/api/admin/")) {
    return false;
  }

  return ["POST", "PUT", "PATCH", "DELETE"].includes(request.method.toUpperCase());
}

function isAdminPageRequest(request: NextRequest) {
  return request.method.toUpperCase() === "GET" && request.nextUrl.pathname.startsWith("/admin");
}

function isCsrfExemptWrite(request: NextRequest) {
  return ["/api/admin/auth/login", "/api/admin/auth/logout"].includes(request.nextUrl.pathname);
}

function hasTrustedOrigin(request: NextRequest) {
  const trustedOrigin = getTrustedOrigin();
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");

  if (origin) {
    return origin === trustedOrigin;
  }

  if (referer) {
    try {
      return new URL(referer).origin === trustedOrigin;
    } catch {
      return false;
    }
  }

  return false;
}

function hasValidCsrfToken(request: NextRequest) {
  const cookieToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;
  const headerToken = request.headers.get(CSRF_HEADER_NAME);

  return Boolean(cookieToken && headerToken && cookieToken === headerToken);
}

function setCsrfCookie(response: NextResponse, token: string) {
  response.cookies.set(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export function middleware(request: NextRequest) {
  if (isAdminWriteRequest(request)) {
    if (!hasTrustedOrigin(request)) {
      return NextResponse.json({ error: "Untrusted request origin." }, { status: 403 });
    }

    if (!isCsrfExemptWrite(request) && !hasValidCsrfToken(request)) {
      return NextResponse.json({ error: "Invalid CSRF token." }, { status: 403 });
    }
  }

  const requestHeaders = new Headers(request.headers);
  const existingCsrfToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;
  const generatedCsrfToken =
    isAdminPageRequest(request) && !existingCsrfToken
      ? crypto.randomUUID().replace(/-/g, "")
      : null;
  const csrfToken = existingCsrfToken ?? generatedCsrfToken;

  if (csrfToken) {
    requestHeaders.set(CSRF_HEADER_NAME, csrfToken);
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  if (generatedCsrfToken) {
    setCsrfCookie(response, generatedCsrfToken);
  }

  return response;
}

export const config = {
  matcher: ["/api/admin/:path*", "/admin/:path*"],
};
