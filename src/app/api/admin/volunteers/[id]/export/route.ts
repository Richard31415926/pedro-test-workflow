import { handleApiError, requireAdminApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { buildVolunteerCsv, buildVolunteerCsvFilename } from "@/lib/volunteer-export";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;

    const application = await prisma.volunteerApplication.findUniqueOrThrow({
      where: { id },
    });

    const csv = buildVolunteerCsv({
      firstName: application.firstName,
      lastName: application.lastName,
      email: application.email,
      country: application.country,
      areaPreferences: application.areaPreferences,
      trainingProgramLanguage: application.trainingProgramLanguage,
      hasAdditionalLanguages: application.hasAdditionalLanguages,
      additionalLanguages: application.additionalLanguages,
      articlesPerMonth: application.articlesPerMonth,
    });

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${buildVolunteerCsvFilename({
          firstName: application.firstName,
          lastName: application.lastName,
          id: application.id,
        })}"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
