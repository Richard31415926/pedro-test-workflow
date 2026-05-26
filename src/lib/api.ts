import { NextRequest, NextResponse } from "next/server";
import { ZodSchema, ZodError } from "zod";

import { getCurrentAdmin } from "@/lib/auth";

export async function requireAdminApi() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return admin;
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
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
}

export function jsonResponse(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}
