import "server-only";

type FileMakerConfig = {
  baseUrl: string;
  apiVersion: string;
  database: string;
  layout: string;
  username: string;
  password: string;
  fieldMap: Record<string, string>;
};

function parseFieldMap(rawValue: string | undefined) {
  if (!rawValue) {
    return null;
  }

  try {
    const parsed = JSON.parse(rawValue) as unknown;

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("FILEMAKER_FIELD_MAP_JSON must be a JSON object.");
    }

    return Object.fromEntries(
      Object.entries(parsed).map(([key, value]) => [key, String(value)]),
    );
  } catch (error) {
    throw new Error(
      error instanceof Error
        ? `Invalid FILEMAKER_FIELD_MAP_JSON: ${error.message}`
        : "Invalid FILEMAKER_FIELD_MAP_JSON.",
    );
  }
}

export function getFileMakerConfig() {
  const baseUrl = process.env.FILEMAKER_BASE_URL?.trim();
  const database = process.env.FILEMAKER_DATABASE?.trim();
  const layout = process.env.FILEMAKER_LAYOUT?.trim();
  const username = process.env.FILEMAKER_USERNAME?.trim();
  const password = process.env.FILEMAKER_PASSWORD?.trim();
  const apiVersion = process.env.FILEMAKER_API_VERSION?.trim() || "vLatest";
  const fieldMap = parseFieldMap(process.env.FILEMAKER_FIELD_MAP_JSON);

  const configuredValues = [baseUrl, database, layout, username, password, fieldMap].filter(Boolean).length;

  if (configuredValues === 0) {
    return null;
  }

  if (!baseUrl || !database || !layout || !username || !password || !fieldMap) {
    throw new Error(
      "FileMaker integration is partially configured. Set FILEMAKER_BASE_URL, FILEMAKER_DATABASE, FILEMAKER_LAYOUT, FILEMAKER_USERNAME, FILEMAKER_PASSWORD, and FILEMAKER_FIELD_MAP_JSON together.",
    );
  }

  return {
    baseUrl: baseUrl.replace(/\/+$/, ""),
    apiVersion,
    database,
    layout,
    username,
    password,
    fieldMap,
  } satisfies FileMakerConfig;
}

export type { FileMakerConfig };
