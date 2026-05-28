import crypto from "node:crypto";

import { claimNextBackgroundJob, markBackgroundJobCompleted, markBackgroundJobFailed } from "@/lib/background-jobs";
import { prisma } from "@/lib/prisma";
import { runBackgroundJob } from "@/lib/background-job-handlers";

const workerId = process.env.WORKER_ID?.trim() || `worker-${crypto.randomUUID()}`;
const idleDelayMs = Number.parseInt(process.env.WORKER_IDLE_DELAY_MS ?? "3000", 10);
const loopLeaseMs = Number.parseInt(process.env.WORKER_LEASE_MS ?? `${10 * 60 * 1000}`, 10);
const concurrency = Math.max(1, Number.parseInt(process.env.WORKER_CONCURRENCY ?? "1", 10));

let shuttingDown = false;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runWorkerLoop(slot: number) {
  while (!shuttingDown) {
    const job = await claimNextBackgroundJob(`${workerId}:${slot}`, loopLeaseMs);

    if (!job) {
      await sleep(idleDelayMs);
      continue;
    }

    try {
      await runBackgroundJob(job);
      await markBackgroundJobCompleted(job.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[worker] job failed", {
        workerId,
        slot,
        jobId: job.id,
        type: job.type,
        error: message,
      });
      await markBackgroundJobFailed(job, message);
    }
  }
}

function installSignalHandlers() {
  const shutdown = async () => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    setTimeout(() => {
      process.exit(0);
    }, 2_000).unref();
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

async function main() {
  installSignalHandlers();
  console.log("[worker] starting", {
    workerId,
    concurrency,
    idleDelayMs,
    loopLeaseMs,
  });

  await Promise.all(Array.from({ length: concurrency }, (_value, index) => runWorkerLoop(index + 1)));
}

main()
  .catch((error) => {
    console.error("[worker] fatal error", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

