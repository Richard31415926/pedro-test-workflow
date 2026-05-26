import { notFound } from "next/navigation";

import { VolunteerApplicationForm } from "@/components/volunteer-application-form";
import { buildVolunteerApplicationDefaultsForCandidate, getVolunteerInvitationByToken } from "@/lib/services/volunteer-applications";
import { formatDateTime } from "@/lib/utils";

export default async function VolunteerApplicationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  try {
    const invitation = await getVolunteerInvitationByToken(token);
    const defaults = await buildVolunteerApplicationDefaultsForCandidate(invitation.candidateId);
    const application = invitation.application;

    return (
      <VolunteerApplicationForm
        endpoint={`/api/public/volunteer/${token}`}
        successPath={`/volunteer/${token}/success`}
        optOutPath={`/volunteer/${token}/opt-out`}
        candidateName={invitation.candidate.fullName}
        existingSubmissionNote={
          application
            ? `An existing submission from ${formatDateTime(application.submittedAt)} is loaded below. Submitting again will replace the stored application. Current FileMaker sync status: ${application.fileMakerSyncStatus}.`
            : null
        }
        initialValues={{
          firstName: application?.firstName ?? defaults.firstName,
          lastName: application?.lastName ?? defaults.lastName,
          email: application?.email ?? defaults.email,
          country: application?.country ?? defaults.country,
          positionSelections: Array.isArray(application?.positionSelections)
            ? application.positionSelections.map((value) => String(value))
            : [],
          positionOther: application?.positionOther ?? "",
          discoverySelections: Array.isArray(application?.discoverySelections)
            ? application.discoverySelections.map((value) => String(value))
            : [],
          discoveryOther: application?.discoveryOther ?? "",
          articlesPerMonth: application?.articlesPerMonth ? String(application.articlesPerMonth) : "",
          areaPreferences: Array.isArray(application?.areaPreferences)
            ? application.areaPreferences
                .map((item) =>
                  item && typeof item === "object"
                    ? {
                        area: String((item as { area?: unknown }).area ?? ""),
                        rank: Number((item as { rank?: unknown }).rank ?? 0),
                      }
                    : null,
                )
                .filter((item): item is { area: string; rank: number } => Boolean(item?.area && item.rank))
            : [],
          hasAreaOther: Boolean(application?.areaOther),
          areaOther: application?.areaOther ?? "",
          trainingProgramLanguage: application?.trainingProgramLanguage ?? "",
          hasAdditionalLanguages: application?.hasAdditionalLanguages ?? false,
          additionalLanguages: application?.additionalLanguages ?? "",
        }}
      />
    );
  } catch {
    notFound();
  }
}
