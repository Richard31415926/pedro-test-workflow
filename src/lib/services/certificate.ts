import "server-only";

import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { execFile as execFileCallback } from "node:child_process";

import JSZip from "jszip";

import { DEFAULT_CERTIFICATE_REASON } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { logWorkflowEvent } from "@/lib/services/workflow";
import { slugify } from "@/lib/utils";

const execFile = promisify(execFileCallback);

const CERTIFICATE_TEMPLATE_PATH = path.join(
  process.cwd(),
  "PEDro training certificate template final.docx",
);

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

async function ensureCertificateDir() {
  const directory = path.join(process.cwd(), "storage", "certificates");
  await fs.mkdir(directory, { recursive: true });
  return directory;
}

function formatCertificateDateParts(issueDate: Date) {
  return {
    day: String(issueDate.getDate()),
    month: new Intl.DateTimeFormat("en-AU", { month: "long" }).format(issueDate),
    year: String(issueDate.getFullYear()),
  };
}

function replaceMergeField(xml: string, fieldName: string, rawValue: string) {
  const safeValue = escapeXml(rawValue);
  const token = `«${fieldName}»`;
  const result = xml.replaceAll(token, safeValue);

  if (result === xml) {
    throw new Error(`Certificate template field "${fieldName}" was not found.`);
  }

  return result;
}

async function buildRenderedCertificateDocx(params: {
  candidateName: string;
  issuedDate: Date;
  reason: string;
  outputDocxPath: string;
}) {
  const templateBytes = await fs.readFile(CERTIFICATE_TEMPLATE_PATH);
  const zip = await JSZip.loadAsync(templateBytes);
  const documentXmlFile = zip.file("word/document.xml");
  const settingsXmlFile = zip.file("word/settings.xml");

  if (!documentXmlFile || !settingsXmlFile) {
    throw new Error("Certificate template is missing required Word parts.");
  }

  const dateParts = formatCertificateDateParts(params.issuedDate);
  let documentXml = await documentXmlFile.async("string");
  documentXml = replaceMergeField(documentXml, "name", params.candidateName);
  documentXml = replaceMergeField(documentXml, "reason", params.reason);
  documentXml = replaceMergeField(documentXml, "day", dateParts.day);
  documentXml = replaceMergeField(documentXml, "month", dateParts.month);
  documentXml = replaceMergeField(documentXml, "year", dateParts.year);
  zip.file("word/document.xml", documentXml);

  const settingsXml = await settingsXmlFile.async("string");
  zip.file(
    "word/settings.xml",
    settingsXml.replace(/<w:mailMerge>.*?<\/w:mailMerge>/s, ""),
  );

  const renderedBytes = await zip.generateAsync({ type: "nodebuffer" });
  await fs.writeFile(params.outputDocxPath, renderedBytes);
}

async function assertWordAutomationAvailable() {
  try {
    await execFile("osascript", ["-e", 'tell application "Microsoft Word" to get version'], {
      timeout: 15_000,
    });
  } catch (error) {
    throw new Error(
      `Microsoft Word automation is not available on this machine: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

async function exportPdfWithWord(inputDocxPath: string, outputPdfPath: string) {
  const script = [
    `set inputAlias to POSIX file "${inputDocxPath}" as alias`,
    `set outputPath to POSIX file "${outputPdfPath}" as text`,
    'tell application "Microsoft Word"',
    "  activate",
    "  open inputAlias",
    "  delay 1",
    "  save as document 1 file name outputPath file format format PDF",
    "  close document 1 saving no",
    "end tell",
  ].join("\n");

  try {
    await execFile("osascript", ["-e", script], {
      timeout: 120_000,
      maxBuffer: 1024 * 1024 * 10,
    });
  } catch (error) {
    throw new Error(
      `Word failed to export the certificate PDF: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  await fs.access(outputPdfPath);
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

  await assertWordAutomationAvailable();

  const issuedDate = new Date();
  const certificateNumber = `PEDRO-${issuedDate.getUTCFullYear()}-${attempt.attemptNumber}-${attempt.id
    .slice(-6)
    .toUpperCase()}`;
  const directory = await ensureCertificateDir();
  const baseName = `${slugify(attempt.candidate.fullName)}-${certificateNumber}`;
  const docxPath = path.join(directory, `${baseName}.docx`);
  const pdfPath = path.join(directory, `${baseName}.pdf`);

  await buildRenderedCertificateDocx({
    candidateName: attempt.candidate.fullName,
    issuedDate,
    reason,
    outputDocxPath: docxPath,
  });
  await exportPdfWithWord(docxPath, pdfPath);

  const certificate = await prisma.$transaction(async (tx) => {
    const created = await tx.certificate.create({
      data: {
        candidateId: attempt.candidateId,
        testAttemptId: attempt.id,
        templateName: "PEDro training certificate template final",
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
      renderedDocxPath: docxPath,
      templatePath: CERTIFICATE_TEMPLATE_PATH,
      renderer: "microsoft-word-automation",
    },
  });

  return certificate;
}
