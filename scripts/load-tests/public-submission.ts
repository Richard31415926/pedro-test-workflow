export {};

const baseUrl = (process.env.LOADTEST_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const versionId = process.env.LOADTEST_FIRST_TEST_VERSION_ID ?? "cmn7cyff5000ijk8zu1w73m0v";
const totalRequests = Number.parseInt(process.env.LOADTEST_REQUESTS ?? "50", 10);
const concurrency = Number.parseInt(process.env.LOADTEST_CONCURRENCY ?? "10", 10);

type TestVersionResponse = {
  testVersion: {
    papers: Array<{
      paperCode: string;
      items: Array<{ itemNumber: number }>;
    }>;
  };
};

async function fetchAnswersTemplate() {
  const response = await fetch(`${baseUrl}/api/public/submission/version/${versionId}`);
  if (!response.ok) {
    throw new Error(`Unable to fetch test version metadata: ${response.status}`);
  }
  const payload = (await response.json()) as TestVersionResponse;
  return payload.testVersion.papers.flatMap((paper) =>
    paper.items.map((item) => ({
      paperCode: paper.paperCode,
      itemNumber: item.itemNumber,
      submittedAnswer: "YES" as const,
    })),
  );
}

async function submitOne(index: number, answers: Awaited<ReturnType<typeof fetchAnswersTemplate>>) {
  const startedAt = Date.now();
  const body = {
    fullName: `Load Test ${index}`,
    email: `loadtest-${Date.now()}-${index}@example.com`,
    website: "",
    startedAt: startedAt - 5000,
    answers,
  };

  const response = await fetch(`${baseUrl}/api/public/submission/version/${versionId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const payload = await response.text();
    throw new Error(`Submission ${index} failed: ${response.status} ${payload}`);
  }
}

async function main() {
  const answers = await fetchAnswersTemplate();
  const queue = Array.from({ length: totalRequests }, (_value, index) => index + 1);
  const started = performance.now();
  let completed = 0;

  async function worker() {
    while (queue.length > 0) {
      const next = queue.shift();
      if (!next) return;
      await submitOne(next, answers);
      completed += 1;
      if (completed % 10 === 0 || completed === totalRequests) {
        process.stdout.write(`Completed ${completed}/${totalRequests}\n`);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const elapsedMs = performance.now() - started;
  const perSecond = totalRequests / (elapsedMs / 1000);

  console.log(
    JSON.stringify(
      {
        scenario: "public-submission",
        totalRequests,
        concurrency,
        elapsedMs: Math.round(elapsedMs),
        throughputPerSecond: Number(perSecond.toFixed(2)),
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error("Public submission load test failed", error);
  process.exitCode = 1;
});
