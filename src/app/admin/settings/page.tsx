import { AdminShell } from "@/components/admin-shell";
import { SettingsEditor } from "@/components/settings-editor";
import { requireAdminRole } from "@/lib/auth";
import { getAppSettings } from "@/lib/app-settings";
import { PublicCopy, buildPublicCopy } from "@/lib/public-copy";
import { AdminRole } from "@prisma/client";

function toEditableCopy(copy: PublicCopy) {
  return {
    firstTestHeading: copy.firstTestHeading,
    secondTestHeading: copy.secondTestHeading,
    stepRegistrationTitle: copy.stepRegistrationTitle,
    stepIdentityTitle: copy.stepIdentityTitle,
    registrationIntro: copy.registrationIntro,
    identityIntro: copy.identityIntro,
    reusedRegistrationIntro: copy.reusedRegistrationIntro,
    fullNameLabel: copy.fullNameLabel,
    emailLabel: copy.emailLabel,
    preferredLanguageLabel: copy.preferredLanguageLabel,
    countryLabel: copy.countryLabel,
    organisationLabel: copy.organisationLabel,
    roleTitleLabel: copy.roleTitleLabel,
    freeTrainingCheckboxLabel: copy.freeTrainingCheckboxLabel,
    notesLabel: copy.notesLabel,
    notesPlaceholder: copy.notesPlaceholder,
    saveRegistrationButton: copy.saveRegistrationButton,
    savingRegistrationButton: copy.savingRegistrationButton,
    continueToTestButton: copy.continueToTestButton,
    stepTestTitle: copy.stepTestTitle,
    registrationSavedTextTemplate: copy.registrationSavedTextTemplate,
    identitySavedTextTemplate: copy.identitySavedTextTemplate,
    editRegistrationButton: copy.editRegistrationButton,
    progressTextTemplate: copy.progressTextTemplate,
    itemHeader: copy.itemHeader,
    yesLabel: copy.yesLabel,
    noLabel: copy.noLabel,
    openReferencePdfLabel: copy.openReferencePdfLabel,
    itemLabelTemplate: copy.itemLabelTemplate,
    submitAnswersButton: copy.submitAnswersButton,
    submittingAnswersButton: copy.submittingAnswersButton,
    registrationRequiredError: copy.registrationRequiredError,
    completeRegistrationError: copy.completeRegistrationError,
    completeAllItemsErrorTemplate: copy.completeAllItemsErrorTemplate,
    saveRegistrationError: copy.saveRegistrationError,
    submitAnswersError: copy.submitAnswersError,
    followUpHeading: copy.followUpHeading,
    followUpIntro: copy.followUpIntro,
    followUpResponseLabel: copy.followUpResponseLabel,
    followUpPlaceholder: copy.followUpPlaceholder,
    followUpEmptyError: copy.followUpEmptyError,
    submitFollowUpButton: copy.submitFollowUpButton,
    submittingFollowUpButton: copy.submittingFollowUpButton,
    followUpError: copy.followUpError,
    submissionSuccessHeading: copy.submissionSuccessHeading,
    submissionSuccessBody: copy.submissionSuccessBody,
    secondSubmissionSuccessHeading: copy.secondSubmissionSuccessHeading,
    secondSubmissionSuccessBody: copy.secondSubmissionSuccessBody,
    followUpSuccessHeading: copy.followUpSuccessHeading,
    followUpSuccessBody: copy.followUpSuccessBody,
  };
}

export default async function AdminSettingsPage() {
  const admin = await requireAdminRole(AdminRole.SUPER_ADMIN);
  const settings = await getAppSettings();
  const englishCopy = buildPublicCopy("English", settings.publicCopy.en);
  const portugueseCopy = buildPublicCopy("Portuguese", settings.publicCopy.pt);

  return (
    <AdminShell admin={admin} currentPath="/admin/settings">
      <div className="page-header">
        <div>
          <h2>Settings</h2>
          <p>Edit public workflow copy, delivery settings, and email signature content.</p>
        </div>
      </div>

      <SettingsEditor
        initialValue={{
          branding: settings.branding,
          publicCopy: {
            en: toEditableCopy(englishCopy),
            pt: toEditableCopy(portugueseCopy),
          },
          email: settings.email,
        }}
      />
    </AdminShell>
  );
}
