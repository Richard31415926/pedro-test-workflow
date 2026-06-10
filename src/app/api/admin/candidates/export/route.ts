import { handleApiError, requireAdminApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { buildCandidateCsvBatchFilename, buildCandidateCsvFile } from "@/lib/candidate-export";

function parseIds(request: Request) {
  const { searchParams } = new URL(request.url);
  const repeated = searchParams.getAll("ids");
  const ids = repeated.flatMap((value) =>
    value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  );

  return Array.from(new Set(ids));
}

export async function GET(request: Request) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const ids = parseIds(request);
    if (ids.length === 0) {
      return new Response("Select at least one candidate to export.", { status: 400 });
    }

    const candidates = await prisma.candidate.findMany({
      where: {
        id: { in: ids },
      },
      include: {
        profile: true,
        _count: {
          select: {
            attempts: true,
          },
        },
        emails: {
          orderBy: [{ createdAt: "desc" }],
          take: 1,
        },
        attempts: {
          orderBy: [{ createdAt: "desc" }],
          take: 1,
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    });

    if (candidates.length === 0) {
      return new Response("No matching candidates were found.", { status: 404 });
    }

    const csv = buildCandidateCsvFile(
      candidates.map((candidate) => ({
        id: candidate.id,
        fullName: candidate.fullName,
        email: candidate.email,
        preferredLanguage: candidate.preferredLanguage,
        country: candidate.country,
        organisation: candidate.profile?.organisation ?? null,
        roleTitle: candidate.profile?.roleTitle ?? null,
        selfReportedFreeTraining: candidate.profile?.selfReportedFreeTraining ?? null,
        attemptCount: candidate._count.attempts,
        registrationSubmittedAt: candidate.profile?.submittedAt ?? null,
        latestAttemptStatus: candidate.attempts[0]?.status ?? null,
        latestResultBand: candidate.attempts[0]?.resultBand ?? null,
        latestEmailStatus: candidate.emails[0]?.status ?? null,
        latestAttemptSubmittedAt: candidate.attempts[0]?.submittedAt ?? null,
      })),
    );

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${buildCandidateCsvBatchFilename()}"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
