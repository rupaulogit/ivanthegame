#!/usr/bin/env node
/**
 * GitHub Pages build.
 *
 * Nitro's github-pages preset prerenders index.html, then Vite 8 throws
 * because the leftover SSR input is that HTML file. The page is already on
 * disk, so a non-empty index.html is success. `dist/` is what
 * actions/upload-pages-artifact archives by default.
 */
import { spawn } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const env = { ...process.env };
if (!env.NITRO_PRESET) env.NITRO_PRESET = "github_pages";

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, env, stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

const code = await run("node", ["scripts/with-app-env.mjs", "vite", "build"]);
const index = join(root, ".output/public/index.html");
const htmlOk = existsSync(index) && statSync(index).size > 500;
if (!htmlOk) {
  console.error("[build-pages] .output/public/index.html is missing");
  process.exit(typeof code === "number" && code !== 0 ? code : 1);
}
if (code !== 0) {
  console.warn(
    `[build-pages] vite exited ${code} after writing index.html; staging dist anyway`,
  );
}
process.exit(await run("python3", ["scripts/patch_github_pages.py", "--stage-dist"]));
