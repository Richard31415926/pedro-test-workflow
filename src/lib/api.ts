import { NextRequest, NextResponse } from "next/server";
import { ZodSchema, ZodError } from "zod";

import { getCurrentAdmin } from "@/lib/auth";

function getTrustedOrigin() {
  return new URL(process.env.APP_BASE_URL ?? "http://localhost:3002").origin;
}

export function assertTrustedOrigin(request: NextRequest | Request) {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const trustedOrigin = getTrustedOrigin();

  if (origin && origin !== trustedOrigin) {
    throw new Error("Untrusted request origin.");
  }

  if (!origin && referer) {
    const refererOrigin = new URL(referer).origin;
    if (refererOrigin !== trustedOrigin) {
      throw new Error("Untrusted request origin.");
    }
  }
}

export async function requireAdminApi() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return admin;
}

export async function requireAdminWriteApi(request: NextRequest | Request) {
  assertTrustedOrigin(request);
  return requireAdminApi();
}

export async function parseJson<T>(request: NextRequest, schema: ZodSchema<T>) {
  const body = await request.json();
  return schema.parse(body);
}

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: error.issues.map((issue) => issue.message).join("; "),
      },
      { status: 400 },
    );
  }

  if (error instanceof Error) {
    const status =
      error.message === "Unauthorized"
        ? 401
        : error.message === "Invalid email or password."
          ? 401
        : error.message === "Untrusted request origin."
          ? 403
          : error.message === "Too many failed login attempts. Please try again later."
            ? 429
            : 400;

    return NextResponse.json({ error: error.message }, { status });
  }

  return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
}

export function jsonResponse(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}
