import { NextRequest } from "next/server";

import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { candidateCreateSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;

  const search = request.nextUrl.searchParams.get("q");
  const candidates = await prisma.candidate.findMany({
    where: search
      ? {
          OR: [
            { fullName: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { preferredLanguage: { contains: search, mode: "insensitive" } },
            { country: { contains: search, mode: "insensitive" } },
            { profile: { is: { organisation: { contains: search, mode: "insensitive" } } } },
            { profile: { is: { roleTitle: { contains: search, mode: "insensitive" } } } },
          ],
        }
      : undefined,
    orderBy: { updatedAt: "desc" },
  });

  return jsonResponse(candidates);
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const body = candidateCreateSchema.parse(await request.json());
    const candidate = await prisma.candidate.create({
      data: {
        fullName: body.fullName,
        email: body.email.toLowerCase(),
        preferredLanguage: body.preferredLanguage ?? null,
        country: body.country ?? null,
        notes: body.notes ?? null,
      },
    });

    return jsonResponse(candidate, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
