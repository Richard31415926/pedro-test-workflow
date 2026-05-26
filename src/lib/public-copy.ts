import { TestAttemptType } from "@prisma/client";

export type PublicCopy = {
  firstTestHeading: string;
  secondTestHeading: string;
  stepRegistrationTitle: string;
  stepIdentityTitle: string;
  registrationIntro: string;
  identityIntro: string;
  reusedRegistrationIntro: string;
  fullNameLabel: string;
  emailLabel: string;
  preferredLanguageLabel: string;
  countryLabel: string;
  organisationLabel: string;
  roleTitleLabel: string;
  freeTrainingCheckboxLabel: string;
  notesLabel: string;
  notesPlaceholder: string;
  saveRegistrationButton: string;
  savingRegistrationButton: string;
  continueToTestButton: string;
  stepTestTitle: string;
  registrationSavedTextTemplate: string;
  identitySavedTextTemplate: string;
  editRegistrationButton: string;
  progressTextTemplate: string;
  itemHeader: string;
  yesLabel: string;
  noLabel: string;
  openReferencePdfLabel: string;
  itemLabelTemplate: string;
  submitAnswersButton: string;
  submittingAnswersButton: string;
  registrationRequiredError: string;
  completeRegistrationError: string;
  completeAllItemsErrorTemplate: string;
  saveRegistrationError: string;
  submitAnswersError: string;
  followUpHeading: string;
  followUpIntro: string;
  followUpResponseLabel: string;
  followUpPlaceholder: string;
  followUpEmptyError: string;
  submitFollowUpButton: string;
  submittingFollowUpButton: string;
  followUpError: string;
  submissionSuccessHeading: string;
  submissionSuccessBody: string;
  secondSubmissionSuccessHeading: string;
  secondSubmissionSuccessBody: string;
  followUpSuccessHeading: string;
  followUpSuccessBody: string;
};

export type EditablePublicCopy = Pick<
  PublicCopy,
  | "firstTestHeading"
  | "secondTestHeading"
  | "stepRegistrationTitle"
  | "stepIdentityTitle"
  | "registrationIntro"
  | "identityIntro"
  | "reusedRegistrationIntro"
  | "fullNameLabel"
  | "emailLabel"
  | "preferredLanguageLabel"
  | "countryLabel"
  | "organisationLabel"
  | "roleTitleLabel"
  | "freeTrainingCheckboxLabel"
  | "notesLabel"
  | "notesPlaceholder"
  | "saveRegistrationButton"
  | "savingRegistrationButton"
  | "continueToTestButton"
  | "stepTestTitle"
  | "registrationSavedTextTemplate"
  | "identitySavedTextTemplate"
  | "editRegistrationButton"
  | "progressTextTemplate"
  | "itemHeader"
  | "yesLabel"
  | "noLabel"
  | "openReferencePdfLabel"
  | "itemLabelTemplate"
  | "submitAnswersButton"
  | "submittingAnswersButton"
  | "registrationRequiredError"
  | "completeRegistrationError"
  | "completeAllItemsErrorTemplate"
  | "saveRegistrationError"
  | "submitAnswersError"
  | "followUpHeading"
  | "followUpIntro"
  | "followUpResponseLabel"
  | "followUpPlaceholder"
  | "followUpEmptyError"
  | "submitFollowUpButton"
  | "submittingFollowUpButton"
  | "followUpError"
  | "submissionSuccessHeading"
  | "submissionSuccessBody"
  | "secondSubmissionSuccessHeading"
  | "secondSubmissionSuccessBody"
  | "followUpSuccessHeading"
  | "followUpSuccessBody"
>;

const englishBase: PublicCopy = {
  firstTestHeading: "PEDro first accuracy test",
  secondTestHeading: "PEDro second accuracy test",
  stepRegistrationTitle: "Step 1. Registration",
  stepIdentityTitle: "Step 1. Confirm identity",
  registrationIntro:
    "Complete the pre-test registration details first, then finish the Yes/No accuracy test below. Post-pass rater-network information is collected separately after a candidate passes.",
  identityIntro:
    "Confirm your name and email before continuing. Your original PEDro registration details will be reused for the second test.",
  reusedRegistrationIntro:
    "Your original PEDro registration details are being reused for this second test attempt.",
  fullNameLabel: "Full name",
  emailLabel: "Email",
  preferredLanguageLabel: "Preferred language",
  countryLabel: "Country",
  organisationLabel: "Organisation / institution",
  roleTitleLabel: "Role / profession",
  freeTrainingCheckboxLabel: "I participated in PEDro training free of charge.",
  notesLabel: "Additional notes",
  notesPlaceholder: "Optional context for PEDro staff",
  saveRegistrationButton: "Save registration and continue",
  savingRegistrationButton: "Saving registration...",
  continueToTestButton: "Continue to the test",
  stepTestTitle: "Step 2. Accuracy test",
  registrationSavedTextTemplate: "Registration saved for {fullName} ({email}).",
  identitySavedTextTemplate: "Identity confirmed for {fullName} ({email}).",
  editRegistrationButton: "Edit registration",
  progressTextTemplate: "Progress: {completed} / {total} answers completed",
  itemHeader: "Item",
  yesLabel: "Yes",
  noLabel: "No",
  openReferencePdfLabel: "Open article PDF",
  itemLabelTemplate: "Item {itemNumber}",
  submitAnswersButton: "Submit answers",
  submittingAnswersButton: "Submitting...",
  registrationRequiredError: "Full name and email are required before continuing to the test.",
  completeRegistrationError: "Complete the registration step before submitting the test.",
  completeAllItemsErrorTemplate: "Please answer all {total} items before submitting.",
  saveRegistrationError: "Unable to save your registration details.",
  submitAnswersError: "Unable to submit answers.",
  followUpHeading: "Review your justifications",
  followUpIntro:
    "Please respond to each incorrect item below. PEDro staff will review your item-by-item feedback before deciding whether to approve your result.",
  followUpResponseLabel: "Your response for this item",
  followUpPlaceholder:
    "Explain your feedback or acknowledge how you will apply this justification.",
  followUpEmptyError: "Please provide a response for each incorrect item before submitting.",
  submitFollowUpButton: "Submit follow-up",
  submittingFollowUpButton: "Submitting...",
  followUpError: "Unable to submit follow-up.",
  submissionSuccessHeading: "Submission received",
  submissionSuccessBody:
    "Your answers have been recorded. The PEDro team will be in contact with your results.",
  secondSubmissionSuccessHeading: "Second test submitted",
  secondSubmissionSuccessBody:
    "Your answers have been recorded. The PEDro team will be in contact with your results.",
  followUpSuccessHeading: "Follow-up received",
  followUpSuccessBody:
    "Your acknowledgements and comments have been submitted. PEDro staff can now review the follow-up and decide the next workflow step.",
};

const portugueseBase: PublicCopy = {
  firstTestHeading: "Primeiro teste de acurácia PEDro",
  secondTestHeading: "Segundo teste de acurácia PEDro",
  stepRegistrationTitle: "Etapa 1. Cadastro",
  stepIdentityTitle: "Etapa 1. Confirmar identidade",
  registrationIntro:
    "Primeiro preencha os seus dados de cadastro antes do teste. Depois complete o teste de acurácia abaixo. As informações para a rede de avaliadores PEDro são coletadas separadamente após a aprovação.",
  identityIntro:
    "Confirme seu nome e e-mail antes de continuar. Os dados do primeiro cadastro PEDro serão reutilizados para o segundo teste.",
  reusedRegistrationIntro:
    "Os dados do seu cadastro original PEDro estão sendo reutilizados para esta segunda tentativa de teste.",
  fullNameLabel: "Nome completo",
  emailLabel: "E-mail",
  preferredLanguageLabel: "Idioma preferido",
  countryLabel: "País",
  organisationLabel: "Organização / instituição",
  roleTitleLabel: "Função / profissão",
  freeTrainingCheckboxLabel: "Participei gratuitamente do treinamento PEDro.",
  notesLabel: "Observações adicionais",
  notesPlaceholder: "Informações opcionais para a equipe PEDro",
  saveRegistrationButton: "Salvar cadastro e continuar",
  savingRegistrationButton: "Salvando cadastro...",
  continueToTestButton: "Continuar para o teste",
  stepTestTitle: "Etapa 2. Teste de acurácia",
  registrationSavedTextTemplate: "Cadastro salvo para {fullName} ({email}).",
  identitySavedTextTemplate: "Identidade confirmada para {fullName} ({email}).",
  editRegistrationButton: "Editar cadastro",
  progressTextTemplate: "Progresso: {completed} / {total} respostas preenchidas",
  itemHeader: "Item",
  yesLabel: "Sim",
  noLabel: "Não",
  openReferencePdfLabel: "Abrir artigo em PDF",
  itemLabelTemplate: "Item {itemNumber}",
  submitAnswersButton: "Enviar respostas",
  submittingAnswersButton: "Enviando...",
  registrationRequiredError: "Nome completo e e-mail são obrigatórios antes de continuar para o teste.",
  completeRegistrationError: "Conclua a etapa de cadastro antes de enviar o teste.",
  completeAllItemsErrorTemplate: "Responda todos os {total} itens antes de enviar.",
  saveRegistrationError: "Não foi possível salvar os seus dados de cadastro.",
  submitAnswersError: "Não foi possível enviar as respostas.",
  followUpHeading: "Revise as justificativas",
  followUpIntro:
    "Responda a cada item incorreto abaixo. A equipe PEDro irá revisar sua resposta item por item antes de decidir se aprova o seu resultado.",
  followUpResponseLabel: "Sua resposta para este item",
  followUpPlaceholder:
    "Explique sua resposta ou registre como pretende aplicar esta justificativa.",
  followUpEmptyError: "Forneça uma resposta para cada item incorreto antes de enviar.",
  submitFollowUpButton: "Enviar resposta complementar",
  submittingFollowUpButton: "Enviando...",
  followUpError: "Não foi possível enviar a resposta complementar.",
  submissionSuccessHeading: "Envio recebido",
  submissionSuccessBody:
    "Suas respostas foram registradas. A equipe PEDro entrará em contato com seus resultados.",
  secondSubmissionSuccessHeading: "Segundo teste enviado",
  secondSubmissionSuccessBody:
    "Suas respostas foram registradas. A equipe PEDro entrará em contato com seus resultados.",
  followUpSuccessHeading: "Resposta complementar recebida",
  followUpSuccessBody:
    "Suas justificativas e comentários foram enviados. A equipe PEDro agora pode revisar esta etapa e decidir o próximo passo do fluxo.",
};

export const PUBLIC_COPY_DEFAULTS = {
  en: englishBase,
  pt: portugueseBase,
} satisfies Record<"en" | "pt", PublicCopy>;

export function buildPublicCopy(
  language?: string | null,
  overrides?: Partial<EditablePublicCopy>,
) {
  const base = isPortugueseLanguage(language) ? portugueseBase : englishBase;
  return {
    ...base,
    ...(overrides ?? {}),
  };
}

function normalizeLanguage(value?: string | null) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}+/gu, "");
}

export function isPortugueseLanguage(language?: string | null) {
  return normalizeLanguage(language).includes("portugu");
}

export function getPublicCopy(language?: string | null) {
  return buildPublicCopy(language);
}

export function getTestHeading(language: string | null | undefined, attemptType: TestAttemptType) {
  const copy = buildPublicCopy(language);
  return attemptType === TestAttemptType.SECOND_TEST ? copy.secondTestHeading : copy.firstTestHeading;
}

function interpolate(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_match, key) => String(values[key] ?? ""));
}

export function formatRegistrationSavedText(copy: PublicCopy, fullName: string, email: string) {
  return interpolate(copy.registrationSavedTextTemplate, { fullName, email });
}

export function formatIdentitySavedText(copy: PublicCopy, fullName: string, email: string) {
  return interpolate(copy.identitySavedTextTemplate, { fullName, email });
}

export function formatProgressText(copy: PublicCopy, completed: number, total: number) {
  return interpolate(copy.progressTextTemplate, { completed, total });
}

export function formatItemLabel(copy: PublicCopy, itemNumber: number) {
  return interpolate(copy.itemLabelTemplate, { itemNumber });
}

export function formatCompleteAllItemsError(copy: PublicCopy, total: number) {
  return interpolate(copy.completeAllItemsErrorTemplate, { total });
}
