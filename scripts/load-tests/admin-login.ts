import { envNumber, runAutocannon } from "./_shared";

const baseUrl = (process.env.LOADTEST_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const email = process.env.LOADTEST_ADMIN_EMAIL ?? "admin@example.com";
const password = process.env.LOADTEST_ADMIN_PASSWORD ?? "ChangeMe123!";

async function main() {
  await runAutocannon({
    title: "PEDro admin login load test",
    url: `${baseUrl}/api/admin/auth/login`,
    method: "POST",
    connections: envNumber("LOADTEST_CONNECTIONS", 10),
    duration: envNumber("LOADTEST_DURATION", 20),
    headers: {
      "content-type": "application/json",
      origin: baseUrl,
    },
    body: JSON.stringify({ email, password }),
  });
}

main().catch((error) => {
  console.error("Admin login load test failed", error);
  process.exitCode = 1;
});

