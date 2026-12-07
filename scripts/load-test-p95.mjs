#!/usr/bin/env node

/**
 * JobLens P95 Load & Latency Benchmark
 *
 * Ramps concurrent virtual users across stages and reports P50 / P95 / P99 / Max
 * latency, throughput (RPS), and HTTP status breakdown (including 429 & 5xx).
 *
 * Usage:
 *   node scripts/load-test-p95.mjs --url https://joblens.neuraldev.in
 *   node scripts/load-test-p95.mjs --url http://localhost:3000 --stages 5,15,30 --duration 8
 *   node scripts/load-test-p95.mjs --url https://joblens.neuraldev.in --cookie "authjs.session-token=..."
 */

function parseArgs(argv) {
  const opts = {
    url: "https://joblens.neuraldev.in",
    stages: [5, 15, 30, 50],
    durationSec: 8,
    maxP95Ms: 2000,
    cookie: "",
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--url" && argv[i + 1]) {
      opts.url = argv[++i].replace(/\/+$/, "");
    } else if (arg === "--stages" && argv[i + 1]) {
      opts.stages = argv[++i]
        .split(",")
        .map((n) => parseInt(n.trim(), 10))
        .filter((n) => Number.isFinite(n) && n > 0);
    } else if (arg === "--duration" && argv[i + 1]) {
      const d = parseInt(argv[++i], 10);
      if (Number.isFinite(d) && d > 0) opts.durationSec = d;
    } else if (arg === "--max-p95" && argv[i + 1]) {
      const m = parseInt(argv[++i], 10);
      if (Number.isFinite(m) && m > 0) opts.maxP95Ms = m;
    } else if (arg === "--cookie" && argv[i + 1]) {
      opts.cookie = argv[++i];
    }
  }
  return opts;
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
  );
  return sorted[idx];
}

function formatMs(ms) {
  return `${ms.toFixed(1)}ms`;
}

async function runStage(baseUrl, concurrency, durationSec, endpoints, cookie) {
  const latencies = [];
  const statusCounts = {};
  let networkErrors = 0;

  const endTime = Date.now() + durationSec * 1000;

  async function worker(workerId) {
    let idx = workerId;
    while (Date.now() < endTime) {
      const ep = endpoints[idx % endpoints.length];
      idx++;
      const start = performance.now();
      try {
        const headers = {
          "User-Agent": "JobLens-P95-LoadTest/1.0",
        };
        if (cookie) headers.Cookie = cookie;

        const res = await fetch(`${baseUrl}${ep.path}`, {
          method: "GET",
          headers,
          redirect: "manual",
        });
        await res.arrayBuffer();
        const elapsed = performance.now() - start;
        latencies.push(elapsed);
        const key = String(res.status);
        statusCounts[key] = (statusCounts[key] || 0) + 1;
      } catch {
        const elapsed = performance.now() - start;
        latencies.push(elapsed);
        networkErrors++;
      }
    }
  }

  const stageStart = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, (_, i) => worker(i))
  );
  const actualSec = (performance.now() - stageStart) / 1000;

  const sorted = [...latencies].sort((a, b) => a - b);
  const total = latencies.length;
  const avg =
    total > 0 ? latencies.reduce((sum, v) => sum + v, 0) / total : 0;
  const p50 = percentile(sorted, 50);
  const p95 = percentile(sorted, 95);
  const p99 = percentile(sorted, 99);
  const max = sorted[sorted.length - 1] ?? 0;
  const rps = actualSec > 0 ? total / actualSec : 0;

  const serverErrors = Object.entries(statusCounts)
    .filter(([code]) => Number(code) >= 500)
    .reduce((acc, [, count]) => acc + count, 0);

  return {
    concurrency,
    total,
    rps,
    avg,
    p50,
    p95,
    p99,
    max,
    statusCounts,
    networkErrors,
    serverErrors,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  const endpoints = [
    { name: "Health (DB+Redis)", path: "/api/health" },
    { name: "Landing SSR", path: "/" },
    { name: "Extension Session", path: "/api/extension/session" },
  ];

  if (opts.cookie) {
    endpoints.push(
      { name: "Analyzed Jobs (DB)", path: "/api/jobs/analyze" },
      { name: "Account Profile (DB)", path: "/api/account" }
    );
  }

  console.log(`\nJobLens P95 Load Test`);
  console.log(`Target:   ${opts.url}`);
  console.log(`Stages:   ${opts.stages.join(" -> ")} concurrent users (${opts.durationSec}s each)`);
  console.log(`Auth:     ${opts.cookie ? "Authenticated (cookie provided)" : "Public + Auth Gate mix"}`);
  console.log(`Routes:   ${endpoints.map((e) => e.path).join(", ")}`);
  console.log(`Max P95:  ${opts.maxP95Ms}ms\n`);

  // Quick preflight check
  try {
    const health = await fetch(`${opts.url}/api/health`);
    if (!health.ok) {
      console.error(`Preflight failed: ${opts.url}/api/health returned HTTP ${health.status}`);
      process.exit(1);
    }
  } catch (err) {
    console.error(
      `Preflight failed: could not reach ${opts.url}/api/health (${err instanceof Error ? err.message : err})`
    );
    process.exit(1);
  }

  const results = [];
  for (const concurrency of opts.stages) {
    process.stdout.write(`Running stage: ${concurrency} concurrent users... `);
    const res = await runStage(
      opts.url,
      concurrency,
      opts.durationSec,
      endpoints,
      opts.cookie
    );
    results.push(res);
    console.log(
      `done (${res.total} reqs, ${res.rps.toFixed(1)} req/s, P95=${formatMs(res.p95)})`
    );
  }

  console.log("\n=== Stage Results ===");
  console.table(
    results.map((r) => ({
      Concurrency: r.concurrency,
      Requests: r.total,
      "RPS": r.rps.toFixed(1),
      "Avg": formatMs(r.avg),
      "P50": formatMs(r.p50),
      "P95": formatMs(r.p95),
      "P99": formatMs(r.p99),
      "Max": formatMs(r.max),
      "5xx/NetErr": r.serverErrors + r.networkErrors,
      "Statuses": Object.entries(r.statusCounts)
        .map(([k, v]) => `${k}:${v}`)
        .join(" "),
    }))
  );

  const worstP95 = Math.max(...results.map((r) => r.p95));
  const totalFailures = results.reduce(
    (sum, r) => sum + r.serverErrors + r.networkErrors,
    0
  );

  if (totalFailures > 0 || worstP95 > opts.maxP95Ms) {
    console.error(
      `\nFAIL: worst P95=${formatMs(worstP95)} (threshold ${opts.maxP95Ms}ms), 5xx/network errors=${totalFailures}`
    );
    process.exit(1);
  }

  console.log(
    `\nPASS: worst P95=${formatMs(worstP95)} <= ${opts.maxP95Ms}ms with 0 server/network errors.`
  );
}

main();
