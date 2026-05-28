import { NextResponse } from "next/server";
import { AdminRole } from "@prisma/client";

import { requireAdminRole } from "@/lib/auth";
import { getAppSettings, updateAppSettings } from "@/lib/app-settings";
import { requireAdminRoleWriteApi } from "@/lib/api";
import { appSettingsUpdateSchema } from "@/lib/validation";

export async function GET() {
  await requireAdminRole(AdminRole.SUPER_ADMIN);
  const settings = await getAppSettings();
  return NextResponse.json(settings);
}

export async function PUT(request: Request) {
  const admin = await requireAdminRoleWriteApi(request, AdminRole.SUPER_ADMIN);
  if (admin instanceof Response) return admin;
  const payload = await request.json().catch(() => null);
  const parsed = appSettingsUpdateSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid settings payload." },
      { status: 400 },
    );
  }

  const settings = await updateAppSettings(parsed.data, admin.id);
  return NextResponse.json(settings);
}
