import { NextResponse, type NextRequest } from "next/server";

function getTrustedOrigin() {
  return new URL(process.env.APP_BASE_URL ?? "http://localhost:3002").origin;
}

function isAdminWriteRequest(request: NextRequest) {
  if (!request.nextUrl.pathname.startsWith("/api/admin/")) {
    return false;
  }

  return ["POST", "PUT", "PATCH", "DELETE"].includes(request.method.toUpperCase());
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

export function middleware(request: NextRequest) {
  if (isAdminWriteRequest(request) && !hasTrustedOrigin(request)) {
    return NextResponse.json({ error: "Untrusted request origin." }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/admin/:path*"],
};
