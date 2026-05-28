import { envNumber, runAutocannon } from "./_shared";

const baseUrl = (process.env.LOADTEST_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const firstTestPath =
  process.env.LOADTEST_FIRST_TEST_PATH ?? "/submission/version/cmn7cyff5000ijk8zu1w73m0v";

async function main() {
  await runAutocannon({
    title: "PEDro public first-test page load test",
    url: `${baseUrl}${firstTestPath}`,
    method: "GET",
    connections: envNumber("LOADTEST_CONNECTIONS", 25),
    duration: envNumber("LOADTEST_DURATION", 30),
    headers: {
      accept: "text/html",
    },
  });
}

main().catch((error) => {
  console.error("Public page load test failed", error);
  process.exitCode = 1;
});

