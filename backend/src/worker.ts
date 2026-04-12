import "./config/load-dotenv.js";
import { loadEnv } from "./config/env.js";
import { createIngestWorker } from "./services/ingestion/queue.js";

async function main() {
  const env = loadEnv();
  const worker = createIngestWorker(env);
  worker.on("failed", (job, err) => {
    console.error("Ingest job failed", job?.id, err);
  });
  console.log("CMM ingest worker started");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
