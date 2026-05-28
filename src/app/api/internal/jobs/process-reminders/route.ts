import { NextRequest, NextResponse } from "next/server";

import { enqueueReminderProcessing } from "@/lib/background-jobs";

function isAuthorized(request: NextRequest) {
  const expected = process.env.INTERNAL_JOB_SECRET;
  if (!expected) {
    throw new Error("INTERNAL_JOB_SECRET is required to run background jobs.");
  }

  const actual = request.headers.get("authorization");
  return actual === `Bearer ${expected}`;
}

export async function POST(request: NextRequest) {
  try {
    if (!isAuthorized(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const job = await enqueueReminderProcessing("manual");
    return NextResponse.json({ status: "queued", jobId: job.id });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unexpected background job error" },
      { status: 500 },
    );
  }
}
