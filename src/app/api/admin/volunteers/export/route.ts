import { handleApiError, requireAdminApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { buildVolunteerCsvBatchFilename, buildVolunteerCsvFile } from "@/lib/volunteer-export";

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
      return new Response("Select at least one rater application to export.", { status: 400 });
    }

    const applications = await prisma.volunteerApplication.findMany({
      where: {
        id: { in: ids },
      },
      orderBy: [{ submittedAt: "desc" }, { lastName: "asc" }, { firstName: "asc" }],
    });

    if (applications.length === 0) {
      return new Response("No matching rater applications were found.", { status: 404 });
    }

    const csv = buildVolunteerCsvFile(
      applications.map((application) => ({
        id: application.id,
        firstName: application.firstName,
        lastName: application.lastName,
        email: application.email,
        country: application.country,
        areaPreferences: application.areaPreferences,
        trainingProgramLanguage: application.trainingProgramLanguage,
        hasAdditionalLanguages: application.hasAdditionalLanguages,
        additionalLanguages: application.additionalLanguages,
        articlesPerMonth: application.articlesPerMonth,
      })),
    );

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${buildVolunteerCsvBatchFilename()}"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
