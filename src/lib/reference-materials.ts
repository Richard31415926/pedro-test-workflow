import { TestAttemptType } from "@prisma/client";

import { isPortugueseLanguage } from "@/lib/public-copy";

function normalizePaperName(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}+/gu, "")
    .replace(/[^a-z0-9]+/g, "");
}

const PORTUGUESE_TEST_1_FILES: Record<string, string> = {
  bonini: "/reference-materials/portuguese/test-1/Bonini_2014.pdf",
  oliveira: "/reference-materials/portuguese/test-1/Oliveira_2010.pdf",
  tanajura: "/reference-materials/portuguese/test-1/Tanajura_2004.pdf",
  vankeulen: "/reference-materials/portuguese/test-1/van-Keulen_2016.pdf",
  vianna: "/reference-materials/portuguese/test-1/Vianna_2011.pdf",
};

const PORTUGUESE_TEST_2_FILES: Record<string, string> = {
  bastos: "/reference-materials/portuguese/test-2/Bastos_2005.pdf",
  castro: "/reference-materials/portuguese/test-2/Castro_2009.pdf",
  feijo: "/reference-materials/portuguese/test-2/Feijo_2012.pdf",
  fernandesfilho: "/reference-materials/portuguese/test-2/Fernandes-Filho_2006.pdf",
  ferreira: "/reference-materials/portuguese/test-2/Ferreira_2006.pdf",
};

const ENGLISH_TEST_1_FILES: Record<string, string> = {
  cengiz: "/reference-materials/english/test-1/Cengiz_2016.pdf",
  kang: "/reference-materials/english/test-1/Kang_2016.pdf",
  li: "/reference-materials/english/test-1/Li_2016.pdf",
  sonne: "/reference-materials/english/test-1/Sonne_2016.pdf",
  yang: "/reference-materials/english/test-1/Yang_2016.pdf",
};

const ENGLISH_TEST_2_FILES: Record<string, string> = {
  amanollahi: "/reference-materials/english/test-2/Amanollahi_2016.pdf",
  bandey: "/reference-materials/english/test-2/Bandey_2016.pdf",
  tang: "/reference-materials/english/test-2/Tang_2016.pdf",
  wang: "/reference-materials/english/test-2/Wang_2016.pdf",
  watanabe: "/reference-materials/english/test-2/Watanabe_2016.pdf",
};

export function getPaperReferenceUrl(params: {
  language?: string | null;
  attemptType: TestAttemptType;
  displayName: string;
}) {
  const normalizedName = normalizePaperName(params.displayName);
  const fileMap = isPortugueseLanguage(params.language)
    ? params.attemptType === TestAttemptType.SECOND_TEST
      ? PORTUGUESE_TEST_2_FILES
      : PORTUGUESE_TEST_1_FILES
    : params.attemptType === TestAttemptType.SECOND_TEST
      ? ENGLISH_TEST_2_FILES
      : ENGLISH_TEST_1_FILES;

  return fileMap[normalizedName] ?? null;
}
