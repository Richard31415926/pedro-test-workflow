import "server-only";

import { prisma } from "@/lib/prisma";
import { logWorkflowEvent } from "@/lib/services/workflow";
import { normalizeEmail } from "@/lib/utils";

export async function registerCandidateProfile(input: {
  fullName: string;
  email: string;
  preferredLanguage?: string | null;
  country?: string | null;
  organisation?: string | null;
  roleTitle?: string | null;
  selfReportedFreeTraining?: boolean;
  wantsToVolunteer?: boolean;
  consentToContact?: boolean;
  notes?: string | null;
}) {
  const email = normalizeEmail(input.email);

  const candidate = await prisma.candidate.upsert({
    where: { email },
    update: {
      fullName: input.fullName.trim(),
      preferredLanguage: input.preferredLanguage?.trim() || null,
      country: input.country?.trim() || null,
      notes: input.notes?.trim() || null,
    },
    create: {
      fullName: input.fullName.trim(),
      email,
      preferredLanguage: input.preferredLanguage?.trim() || null,
      country: input.country?.trim() || null,
      notes: input.notes?.trim() || null,
    },
  });

  const profile = await prisma.candidateProfile.upsert({
    where: { candidateId: candidate.id },
    update: {
      organisation: input.organisation?.trim() || null,
      roleTitle: input.roleTitle?.trim() || null,
      selfReportedFreeTraining: input.selfReportedFreeTraining ?? false,
      wantsToVolunteer: input.wantsToVolunteer ?? false,
      consentToContact: input.consentToContact ?? false,
      submittedAt: new Date(),
      status: "REGISTERED",
    },
    create: {
      candidateId: candidate.id,
      organisation: input.organisation?.trim() || null,
      roleTitle: input.roleTitle?.trim() || null,
      selfReportedFreeTraining: input.selfReportedFreeTraining ?? false,
      wantsToVolunteer: input.wantsToVolunteer ?? false,
      consentToContact: input.consentToContact ?? false,
      status: "REGISTERED",
    },
  });

  await logWorkflowEvent({
    candidateId: candidate.id,
    eventType: "candidate.profile_registered",
    actorType: "CANDIDATE",
    eventPayload: {
      candidateProfileId: profile.id,
      wantsToVolunteer: profile.wantsToVolunteer,
      selfReportedFreeTraining: profile.selfReportedFreeTraining,
    },
  });

  return {
    candidate,
    profile,
  };
}
