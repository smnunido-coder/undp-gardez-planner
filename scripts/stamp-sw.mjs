import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const raw = process.env.COMMIT_REF || process.env.DEPLOY_ID || "local";
const id = raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "local";
const template = readFileSync(join(root, "scripts/sw-template.js"), "utf8");
if (!template.includes("__BUILD_ID__")) {
  console.error("service worker template is missing __BUILD_ID__");
  process.exit(1);
}
writeFileSync(join(root, "public/sw.js"), template.replaceAll("__BUILD_ID__", id));
console.log(`service worker build ${id}`);
