import { envNumber, runAutocannon } from "./_shared";

const baseUrl = (process.env.LOADTEST_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");

async function main() {
  await runAutocannon({
    title: "PEDro readiness endpoint load test",
    url: `${baseUrl}/api/health/ready`,
    method: "GET",
    connections: envNumber("LOADTEST_CONNECTIONS", 50),
    duration: envNumber("LOADTEST_DURATION", 20),
    headers: {
      accept: "application/json",
    },
  });
}

main().catch((error) => {
  console.error("Readiness load test failed", error);
  process.exitCode = 1;
});

