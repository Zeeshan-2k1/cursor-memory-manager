import { config } from "dotenv";
import { resolve } from "node:path";

/**
 * Load `backend/.env` into `process.env`. Node does not read `.env` by default.
 * Import this module first in entrypoints: `import "./config/load-dotenv.js";`
 */
config({ path: resolve(process.cwd(), ".env") });
config({ path: resolve(process.cwd(), ".env.local") });
