import "./config/load-dotenv.js";
import { loadEnv } from "./config/env.js";
import { buildApp } from "./app.js";
import { createIngestQueue } from "./services/ingestion/queue.js";
import { startAgingCron } from "./services/aging/cron.js";
import { startDeviceAuthCleanup } from "./services/device-auth-cleanup.js";

async function main() {
  const env = loadEnv();
  const ingestQueue = createIngestQueue(env);
  const app = await buildApp(env, ingestQueue);

  startAgingCron(env, { info: (m) => app.log.info(m) });
  startDeviceAuthCleanup({ info: (m) => app.log.info(m) });

  await app.listen({ port: env.PORT, host: "0.0.0.0" });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
