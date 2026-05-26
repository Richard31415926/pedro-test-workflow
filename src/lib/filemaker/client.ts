import "server-only";

import { FileMakerConfig } from "@/lib/filemaker/config";

type FileMakerSessionResponse = {
  response?: {
    token?: string;
  };
  messages?: Array<{
    code: string;
    message: string;
  }>;
};

type FileMakerCreateRecordResponse = {
  response?: {
    recordId?: string;
    modId?: string;
  };
  messages?: Array<{
    code: string;
    message: string;
  }>;
};

function buildBasicAuth(username: string, password: string) {
  return `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
}

function buildBaseEndpoint(config: FileMakerConfig) {
  return `${config.baseUrl}/fmi/data/${config.apiVersion}/databases/${encodeURIComponent(config.database)}`;
}

function extractMessage(messages: Array<{ code: string; message: string }> | undefined) {
  if (!messages?.length) {
    return "Unknown FileMaker API error.";
  }

  return messages.map((item) => `${item.code}: ${item.message}`).join(" | ");
}

export async function createFileMakerSession(config: FileMakerConfig) {
  const response = await fetch(`${buildBaseEndpoint(config)}/sessions`, {
    method: "POST",
    headers: {
      Authorization: buildBasicAuth(config.username, config.password),
      "Content-Type": "application/json",
    },
  });

  const payload = (await response.json().catch(() => null)) as FileMakerSessionResponse | null;

  if (!response.ok || !payload?.response?.token) {
    throw new Error(`Unable to create FileMaker session. ${extractMessage(payload?.messages)}`);
  }

  return payload.response.token;
}

export async function createFileMakerRecord(params: {
  config: FileMakerConfig;
  token: string;
  fieldData: Record<string, string | number | boolean | null>;
}) {
  const response = await fetch(
    `${buildBaseEndpoint(params.config)}/layouts/${encodeURIComponent(params.config.layout)}/records`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fieldData: params.fieldData,
      }),
    },
  );

  const payload = (await response.json().catch(() => null)) as FileMakerCreateRecordResponse | null;

  if (!response.ok || !payload?.response?.recordId) {
    throw new Error(`Unable to create FileMaker record. ${extractMessage(payload?.messages)}`);
  }

  return {
    recordId: payload.response.recordId,
    modId: payload.response.modId ?? null,
    payload,
  };
}

export async function logoutFileMakerSession(config: FileMakerConfig, token: string) {
  try {
    await fetch(`${buildBaseEndpoint(config)}/sessions/${encodeURIComponent(token)}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Best effort cleanup only.
  }
}
