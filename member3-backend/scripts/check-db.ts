import { checkInfluxConnection, getInfluxConfig } from '../src/database/connection';

async function main() {
  const config = getInfluxConfig();
  console.log(`[DB Check] Probing InfluxDB connection at ${config.url} (Org: ${config.org}, Bucket: ${config.bucket})...`);

  const startTime = performance.now();
  const result = await checkInfluxConnection();
  const durationMs = Math.round(performance.now() - startTime);

  if (result.healthy) {
    console.log(`[DB Check] SUCCESS: InfluxDB health check passed! (Response Time: ${durationMs}ms)`);
    if (result.details) {
      console.log(`[DB Check] Details: ${result.details}`);
    }
    process.exit(0);
  } else {
    console.error(`[DB Check] FAILURE: InfluxDB health check failed! (Response Time: ${durationMs}ms)`);
    console.error(`[DB Check] Details: ${result.details}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[DB Check] Unexpected error during database health check script execution:', err);
  process.exit(1);
});
