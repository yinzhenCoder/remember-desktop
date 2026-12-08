import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Fail before producing a deployable site if the production tracking ID is missing.
const result = spawnSync(
  process.execPath,
  [
    fileURLToPath(
      new URL("../node_modules/vitepress/bin/vitepress.js", import.meta.url),
    ),
    "build",
    "docs",
  ],
  {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    stdio: "inherit",
    env: { ...process.env, DOCS_BASE_PATH: "/", DOCS_REQUIRE_ANALYTICS: "1" },
  },
);
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
