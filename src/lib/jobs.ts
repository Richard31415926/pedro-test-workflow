import { prisma } from "@/lib/prisma";

export async function withJobLock<T>(
  jobName: string,
  ttlMs: number,
  work: () => Promise<T>,
): Promise<{ acquired: boolean; result: T | null }> {
  const now = new Date();
  const lockedUntil = new Date(now.getTime() + ttlMs);

  const updated = await prisma.jobRunLock.updateMany({
    where: {
      jobName,
      OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
    },
    data: {
      lockedUntil,
      lastStartedAt: now,
      lastError: null,
    },
  });

  if (updated.count === 0) {
    try {
      await prisma.jobRunLock.create({
        data: {
          jobName,
          lockedUntil,
          lastStartedAt: now,
        },
      });
    } catch {
      return {
        acquired: false,
        result: null,
      };
    }
  }

  try {
    const result = await work();
    await prisma.jobRunLock.update({
      where: { jobName },
      data: {
        lockedUntil: null,
        lastFinishedAt: new Date(),
        lastError: null,
      },
    });
    return {
      acquired: true,
      result,
    };
  } catch (error) {
    await prisma.jobRunLock.update({
      where: { jobName },
      data: {
        lockedUntil: null,
        lastFinishedAt: new Date(),
        lastError: error instanceof Error ? error.message : String(error),
      },
    });
    throw error;
  }
}
