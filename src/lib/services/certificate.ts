import fs from "node:fs/promises";
import path from "node:path";

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

import { DEFAULT_CERTIFICATE_REASON } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { logWorkflowEvent } from "@/lib/services/workflow";
import { slugify } from "@/lib/utils";

type FieldLayout = {
  centerX: number;
  baselineY: number;
  font: "regular" | "bold";
  fontSize: number;
  clearWidth: number;
  clearHeight: number;
};

type CertificateLayout = {
  pageWidth: number;
  pageHeight: number;
  fields: {
    name: FieldLayout;
    reason: FieldLayout;
    dateLine: FieldLayout;
  };
};

const CERTIFICATE_TEMPLATE_NAME = "PEDro training certificate template final";
const CERTIFICATE_ASSET_DIR = path.join(process.cwd(), "assets", "certificates");
const CERTIFICATE_BASE_PDF_PATH = path.join(
  CERTIFICATE_ASSET_DIR,
  "pedro-certificate-base.pdf",
);
const CERTIFICATE_LAYOUT_PATH = path.join(
  CERTIFICATE_ASSET_DIR,
  "pedro-certificate-layout.json",
);
function formatCertificateDateParts(issueDate: Date) {
  return {
    day: String(issueDate.getDate()),
    month: new Intl.DateTimeFormat("en-AU", { month: "long" }).format(issueDate),
    year: String(issueDate.getFullYear()),
  };
}

function buildCertificateDateLine(issueDate: Date) {
  const parts = formatCertificateDateParts(issueDate);
  return `on ${parts.day} ${parts.month} ${parts.year}`;
}

async function ensureCertificateDir() {
  const directory = path.join(process.cwd(), "storage", "certificates");
  await fs.mkdir(directory, { recursive: true });
  return directory;
}

async function loadCertificateLayout() {
  const [layoutJson, basePdf] = await Promise.all([
    fs.readFile(CERTIFICATE_LAYOUT_PATH, "utf8"),
    fs.readFile(CERTIFICATE_BASE_PDF_PATH),
  ]);

  return {
    layout: JSON.parse(layoutJson) as CertificateLayout,
    basePdf,
  };
}

function fitFontSize(params: {
  text: string;
  font: { widthOfTextAtSize(text: string, size: number): number };
  targetSize: number;
  maxWidth: number;
  minSize?: number;
}) {
  let size = params.targetSize;
  const minSize = params.minSize ?? 10;

  while (size > minSize && params.font.widthOfTextAtSize(params.text, size) > params.maxWidth) {
    size -= 0.5;
  }

  return size;
}

function drawCenteredField(params: {
  page: import("pdf-lib").PDFPage;
  layout: FieldLayout;
  text: string;
  font: import("pdf-lib").PDFFont;
}) {
  const lines = params.text.split("\n").map((line) => line.trim()).filter(Boolean);
  const textToMeasure = lines.length > 0 ? lines : [params.text];
  const widestLine = textToMeasure.reduce((widest, line) => {
    return params.font.widthOfTextAtSize(line, params.layout.fontSize) >
      params.font.widthOfTextAtSize(widest, params.layout.fontSize)
      ? line
      : widest;
  }, textToMeasure[0]);
  const fontSize = fitFontSize({
    text: widestLine,
    font: params.font,
    targetSize: params.layout.fontSize,
    maxWidth: params.layout.clearWidth - 8,
  });
  const lineHeight = fontSize * 1.15;
  const blockHeight = Math.max(params.layout.clearHeight, lineHeight * textToMeasure.length + 12);
  const rectX = params.layout.centerX - params.layout.clearWidth / 2;
  const rectY = params.layout.baselineY - 6 - (blockHeight - params.layout.clearHeight) / 2;

  params.page.drawRectangle({
    x: rectX,
    y: rectY,
    width: params.layout.clearWidth,
    height: blockHeight,
    color: rgb(1, 1, 1),
    borderWidth: 0,
  });

  if (textToMeasure.length === 1) {
    const textWidth = params.font.widthOfTextAtSize(textToMeasure[0], fontSize);
    const x = params.layout.centerX - textWidth / 2;

    params.page.drawText(textToMeasure[0], {
      x,
      y: params.layout.baselineY,
      size: fontSize,
      font: params.font,
      color: rgb(0, 0, 0),
    });

    return;
  }

  textToMeasure.forEach((line, index) => {
    const textWidth = params.font.widthOfTextAtSize(line, fontSize);
    const x = params.layout.centerX - textWidth / 2;
    const y = params.layout.baselineY - lineHeight * index;

    params.page.drawText(line, {
      x,
      y,
      size: fontSize,
      font: params.font,
      color: rgb(0, 0, 0),
    });
  });
}

async function renderCertificatePdf(params: {
  candidateName: string;
  issuedDate: Date;
  reason: string;
  outputPdfPath: string;
}) {
  const { layout, basePdf } = await loadCertificateLayout();
  const pdf = await PDFDocument.load(basePdf);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.getPage(0);

  if (
    Math.round(page.getWidth()) !== Math.round(layout.pageWidth) ||
    Math.round(page.getHeight()) !== Math.round(layout.pageHeight)
  ) {
    throw new Error("Certificate layout metadata does not match the background PDF dimensions.");
  }

  drawCenteredField({
    page,
    layout: layout.fields.name,
    text: params.candidateName,
    font: bold,
  });

  drawCenteredField({
    page,
    layout: layout.fields.reason,
    text: params.reason,
    font: bold,
  });

  drawCenteredField({
    page,
    layout: layout.fields.dateLine,
    text: buildCertificateDateLine(params.issuedDate),
    font: regular,
  });

  const bytes = await pdf.save();
  await fs.writeFile(params.outputPdfPath, bytes);
}

export async function generateCertificateForAttempt(
  attemptId: string,
  actorId?: string,
  reason = DEFAULT_CERTIFICATE_REASON,
) {
  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: attemptId },
    include: {
      candidate: true,
      issuedCertificate: true,
    },
  });

  if (attempt.issuedCertificate) {
    return attempt.issuedCertificate;
  }

  const issuedDate = new Date();
  const certificateNumber = `PEDRO-${issuedDate.getUTCFullYear()}-${attempt.attemptNumber}-${attempt.id
    .slice(-6)
    .toUpperCase()}`;
  const directory = await ensureCertificateDir();
  const baseName = `${slugify(attempt.candidate.fullName)}-${certificateNumber}`;
  const pdfPath = path.join(directory, `${baseName}.pdf`);

  await renderCertificatePdf({
    candidateName: attempt.candidate.fullName,
    issuedDate,
    reason,
    outputPdfPath: pdfPath,
  });

  const certificate = await prisma.$transaction(async (tx) => {
    const created = await tx.certificate.create({
      data: {
        candidateId: attempt.candidateId,
        testAttemptId: attempt.id,
        templateName: CERTIFICATE_TEMPLATE_NAME,
        certificateNumber,
        issuedName: attempt.candidate.fullName,
        issuedDate,
        filePath: pdfPath,
        storageProvider: "local",
      },
    });

    await tx.testAttempt.update({
      where: { id: attempt.id },
      data: {
        certificateIssued: true,
        certificateId: created.id,
        status: "PASSED",
      },
    });

    return created;
  });

  await logWorkflowEvent({
    candidateId: attempt.candidateId,
    testAttemptId: attempt.id,
    eventType: "certificate.generated",
    actorType: actorId ? "ADMIN" : "SYSTEM",
    actorId: actorId ?? null,
    eventPayload: {
      certificateId: certificate.id,
      filePath: pdfPath,
      renderer: "background-pdf-overlay",
      assets: {
        backgroundPdf: CERTIFICATE_BASE_PDF_PATH,
        layout: CERTIFICATE_LAYOUT_PATH,
      },
    },
  });

  return certificate;
}
