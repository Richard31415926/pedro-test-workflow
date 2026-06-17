type LoadTestOptions = {
  title?: string;
  url: string;
  method?: string;
  connections?: number;
  duration?: number;
  headers?: Record<string, string>;
  body?: string;
};

function percentile(values: number[], rank: number) {
  if (values.length === 0) {
    return 0;
  }

  const index = Math.min(values.length - 1, Math.ceil((rank / 100) * values.length) - 1);
  return values[index];
}

export async function runAutocannon(options: LoadTestOptions) {
  const connections = Math.max(1, options.connections ?? 10);
  const durationSeconds = Math.max(1, options.duration ?? 10);
  const endAt = Date.now() + durationSeconds * 1000;
  const latencies: number[] = [];
  const statusCounts = new Map<number, number>();
  let requests = 0;
  let errors = 0;

  async function worker() {
    while (Date.now() < endAt) {
      const startedAt = performance.now();
      try {
        const response = await fetch(options.url, {
          method: options.method ?? "GET",
          headers: options.headers,
          body: options.body,
          signal: AbortSignal.timeout(30_000),
        });
        await response.arrayBuffer();
        statusCounts.set(response.status, (statusCounts.get(response.status) ?? 0) + 1);
      } catch {
        errors += 1;
      } finally {
        requests += 1;
        latencies.push(Math.round(performance.now() - startedAt));
      }
    }
  }

  await Promise.all(Array.from({ length: connections }, () => worker()));

  latencies.sort((left, right) => left - right);
  const non2xx = Array.from(statusCounts.entries())
    .filter(([status]) => status < 200 || status >= 300)
    .reduce((total, [, count]) => total + count, 0);

  console.log(
    JSON.stringify(
      {
        title: options.title,
        url: options.url,
        method: options.method ?? "GET",
        durationSeconds,
        connections,
        requests,
        errors,
        non2xx,
        requestsPerSecond: Number((requests / durationSeconds).toFixed(2)),
        latencyMs: {
          p50: percentile(latencies, 50),
          p95: percentile(latencies, 95),
          p99: percentile(latencies, 99),
          max: latencies.at(-1) ?? 0,
        },
        statusCounts: Object.fromEntries(statusCounts),
      },
      null,
      2,
    ),
  );
}

export function envNumber(name: string, fallback: number) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}
