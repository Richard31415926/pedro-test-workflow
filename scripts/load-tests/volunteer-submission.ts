export {};

const baseUrl = (process.env.LOADTEST_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const token = process.env.LOADTEST_VOLUNTEER_TOKEN;
const totalRequests = Number.parseInt(process.env.LOADTEST_REQUESTS ?? "25", 10);
const concurrency = Number.parseInt(process.env.LOADTEST_CONCURRENCY ?? "5", 10);

if (!token) {
  throw new Error("Set LOADTEST_VOLUNTEER_TOKEN before running the volunteer submission load test.");
}

async function submitOne(index: number) {
  const startedAt = Date.now();
  const response = await fetch(`${baseUrl}/api/public/volunteer/${token}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      firstName: "Load",
      lastName: `Tester${index}`,
      email: `volunteer-load-${Date.now()}-${index}@example.com`,
      country: "Australia",
      positionSelections: ["Physiotherapist"],
      positionOther: null,
      discoverySelections: ["PEDro website"],
      discoveryOther: null,
      articlesPerMonth: 3,
      areaPreferences: [
        { area: "Sports", rank: 1 },
        { area: "Musculoskeletal", rank: 2 },
      ],
      hasAreaOther: false,
      areaOther: null,
      trainingProgramLanguage: "English",
      hasAdditionalLanguages: false,
      additionalLanguages: null,
      website: "",
      startedAt: startedAt - 5000,
    }),
  });

  if (!response.ok) {
    const payload = await response.text();
    throw new Error(`Volunteer submission ${index} failed: ${response.status} ${payload}`);
  }
}

async function main() {
  const queue = Array.from({ length: totalRequests }, (_value, index) => index + 1);
  const started = performance.now();
  let completed = 0;

  async function worker() {
    while (queue.length > 0) {
      const next = queue.shift();
      if (!next) return;
      await submitOne(next);
      completed += 1;
      if (completed % 5 === 0 || completed === totalRequests) {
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
        scenario: "volunteer-submission",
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
  console.error("Volunteer submission load test failed", error);
  process.exitCode = 1;
});
