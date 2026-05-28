import { BackgroundJobStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;

    const [pendingJobs, failedJobs] = await Promise.all([
      prisma.backgroundJob.count({
        where: { status: BackgroundJobStatus.PENDING },
      }),
      prisma.backgroundJob.count({
        where: { status: BackgroundJobStatus.FAILED },
      }),
    ]);

    return NextResponse.json({
      status: "ok",
      checks: {
        database: "ok",
        queue: {
          pendingJobs,
          failedJobs,
        },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : "Readiness check failed",
      },
      { status: 503 },
    );
  }
}

