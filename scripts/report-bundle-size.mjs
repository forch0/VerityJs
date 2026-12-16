/**
 * Prints uncompressed and gzip sizes for each built package bundle.
 * Run after `pnpm build`. This is a reporting tool, not a hard gate; CI
 * surfaces the numbers so bundle growth is visible in reviews.
 */
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const packagesDir = join(root, "packages");

const rows = [];
for (const dir of readdirSync(packagesDir)) {
  const distDir = join(packagesDir, dir, "dist");
  if (!existsSync(distDir)) continue;
  for (const file of readdirSync(distDir)) {
    if (!file.endsWith(".js") && !file.endsWith(".mjs") && !file.endsWith(".cjs")) continue;
    const path = join(distDir, file);
    const bytes = statSync(path).size;
    const gz = gzipSync(readFileSync(path)).length;
    rows.push({ pkg: `@verityjs/${dir}`, file, bytes, gzip: gz });
  }
}

if (rows.length === 0) {
  console.log("No built bundles found. Run `pnpm build` first.");
  process.exit(0);
}

console.log(
  `${"package".padEnd(22)} ${"file".padEnd(24)} ${"raw".padStart(10)} ${"gzip".padStart(10)}`,
);
for (const r of rows) {
  console.log(
    `${r.pkg.padEnd(22)} ${r.file.padEnd(24)} ${`${(r.bytes / 1024).toFixed(1)} kB`.padStart(10)} ${`${(r.gzip / 1024).toFixed(1)} kB`.padStart(10)}`,
  );
}
