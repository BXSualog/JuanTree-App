import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.resolve(__dirname, "..");
const monorepoRoot = path.resolve(mobileRoot, "../..");
const easArgs = process.argv.slice(2);

if (easArgs.length === 0) {
  console.error("Usage: node scripts/eas-build.mjs <eas-cli args...>");
  console.error("Example: node scripts/eas-build.mjs build --profile development --platform android");
  process.exit(1);
}

const env = {
  ...process.env,
  EAS_NO_VCS: "1",
  EAS_PROJECT_ROOT: monorepoRoot,
};

const result = spawnSync("npx", ["eas-cli", ...easArgs], {
  cwd: mobileRoot,
  env,
  stdio: "inherit",
  shell: true,
});

process.exit(result.status ?? 1);
